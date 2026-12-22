const express = require('express');
const { HttpError, wrap, isIsoDate } = require('../http');
const { requireAuth } = require('../auth');
const { fetchLogs, logWorkoutHistory, withTransaction } = require('../logs-service');
const { canonicalExerciseName, searchExerciseNames } = require('../exercise-catalog');
//Using gemini API for AI-generated content, essentially logging workouts by using language.
const router = express.Router();

function getIsoDateInTimeZone(timeZone) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

router.post(
  '/ai-generated',
  requireAuth,
  wrap(async (req, res) => {
    const body = req.body || {};
    const prompt = typeof body.text === 'string' ? body.text : body.prompt;

    if (typeof prompt !== 'string' || !prompt.trim()) {
      throw new HttpError(400, 'text prompt required');
    }
    if (prompt.length > 500) {
      throw new HttpError(400, 'text prompt must be 500 characters or fewer');
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new HttpError(503, 'Gemini is not configured');

    const response = await withTransaction(async (client) => {
      await client.query('SELECT pg_advisory_xact_lock($1, $2)', [15, req.userId]);
      await client.query(
        "DELETE FROM ai_success_events WHERE user_id = $1 AND created_at <= clock_timestamp() - interval '1 hour'",
        [req.userId],
      );
      const { rows } = await client.query(
        `SELECT count(*)::int AS count,
                GREATEST(1, CEIL(EXTRACT(EPOCH FROM (MIN(created_at) + interval '1 hour' - clock_timestamp()))))::int AS retry_after
         FROM ai_success_events WHERE user_id = $1`,
        [req.userId],
      );
      if (rows[0].count >= 3) {
        res.set('Retry-After', String(rows[0].retry_after));
        throw new HttpError(429, 'AI request limit reached; try again later');
      }

      const result = await generateResponse(req, prompt, apiKey, client);
      await client.query('INSERT INTO ai_success_events (user_id) VALUES ($1)', [req.userId]);
      return result;
    });
    res.json(response);
  }),
);

async function generateResponse(req, prompt, apiKey, client) {
  const body = req.body || {};
  const today = getIsoDateInTimeZone(body.timeZone);
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  try {
    const aiTools = [{
      functionDeclarations: [
        {
          name: 'get_workout_history',
          description: "Retrieve the user's workout history",
          parameters: {
            type: 'OBJECT',
            properties: {
              exercise: { type: 'STRING', description: 'Exercise name from the allowed catalog' },
              date: { type: 'STRING', description: 'Date in exactly YYYY-MM-DD format' },
            },
          },
        },
        {
          name: 'search_exercises',
          description: 'Search the allowed exercise catalog. Use this before logging an exercise.',
          parameters: {
            type: 'OBJECT',
            properties: {
              query: { type: 'STRING', description: 'Exercise name or partial name to search for' },
              limit: { type: 'INTEGER', description: 'Maximum matches to return, up to 25' },
            },
            required: ['query'],
          },
        },
        {
          name: 'log_workout_history',
          description: 'Log a workout session containing one or more catalog exercises and sets',
          parameters: {
            type: 'OBJECT',
            properties: {
              date: { type: 'STRING', description: `Workout date in exactly YYYY-MM-DD format. Use today's date (${today}) if no date is specified.` },
              exercises: {
                type: 'ARRAY',
                description: 'Exercises performed in this workout',
                items: {
                  type: 'OBJECT',
                  properties: {
                    exercise: { type: 'STRING', description: 'Exact exercise name returned by search_exercises' },
                    notes: { type: 'STRING', description: 'Optional exercise notes' },
                    sets: {
                      type: 'ARRAY',
                      items: {
                        type: 'OBJECT',
                        properties: {
                          weight: { type: 'NUMBER', description: 'Exercise load from 0 to 2000; use 0 for an unweighted bodyweight exercise' },
                          reps: { type: 'INTEGER', description: 'Repetitions performed' },
                        },
                        required: ['weight', 'reps'],
                      },
                    },
                  },
                  required: ['exercise', 'sets'],
                },
              },
            },
            required: ['exercises'],
          },
        },
      ],
    }];

    const contents = [{ role: 'user', parts: [{ text: prompt }] }];
    let functionCall = null;

    for (let turn = 0; turn < 4; turn++) {
      let geminiResponse;
      try {
        geminiResponse = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{
                text: `Today's date is ${today}. Interpret relative dates against that date. For every workout date, return exactly YYYY-MM-DD. If no date is stated, use ${today}. Before logging an exercise, use search_exercises and only use an exact name returned by that tool. Never invent an exercise name. For an unweighted bodyweight exercise, use 0 as the set weight, not the person's body weight. Log an explicitly stated body weight separately as the Weight exercise, with the measurement as the set weight and 1 rep.`,
              }],
            },
            contents,
            tools: aiTools,
            toolConfig: {
              functionCallingConfig: {
                mode: 'ANY',
                allowedFunctionNames: ['get_workout_history', 'search_exercises', 'log_workout_history'],
              },
            },
          }),
          signal: controller.signal,
        });
      } catch (err) {
        if (err.name === 'AbortError') throw new HttpError(504, 'Gemini request timed out');
        throw new HttpError(502, 'could not reach Gemini');
      }

      let payload;
      try {
        payload = await geminiResponse.json();
      } catch {
        throw new HttpError(502, 'Gemini returned an invalid response');
      }

      if (!geminiResponse.ok) {
        const message = payload?.error?.message;
        throw new HttpError(502, message ? `Gemini request failed: ${message}` : 'Gemini request failed');
      }

      const candidate = payload?.candidates?.[0];
      functionCall = candidate?.content?.parts?.find((part) => part.functionCall)?.functionCall;
      if (!functionCall) {
        const text = candidate?.content?.parts?.find((part) => typeof part.text === 'string')?.text;
        if (text) {
          return { text };
        }
        throw new HttpError(502, 'Gemini did not return a supported response');
      }

      if (functionCall.name !== 'search_exercises') break;

      const matches = searchExerciseNames(functionCall.args?.query, functionCall.args?.limit);
      if (candidate?.content) contents.push(candidate.content);
      contents.push({
        role: 'user',
        parts: [{
          functionResponse: {
            name: 'search_exercises',
            response: { matches },
          },
        }],
      });
    }

    if (!functionCall) throw new HttpError(502, 'Gemini did not return a function call');

    let result;
    switch (functionCall.name) {
      case 'get_workout_history':
        result = await fetchLogs({
          userId: req.userId,
          exercise: canonicalExerciseName(functionCall.args?.exercise),
          date: functionCall.args?.date,
        }, client);
        break;
      case 'log_workout_history': {
        const args = functionCall.args || {};
        args.date = args.date || today;
        if (!isIsoDate(args.date)) throw new HttpError(400, 'Gemini generated an invalid workout date; expected YYYY-MM-DD');
        for (const exercise of args.exercises || []) {
          exercise.exercise = canonicalExerciseName(exercise.exercise);
          if (!exercise.exercise) throw new HttpError(400, 'Gemini generated an exercise outside the allowed catalog');
        }
        const ids = await logWorkoutHistory(client, req.userId, args);
        result = (await Promise.all(ids.map((id) => fetchLogs({ id }, client)))).flat();
        break;
      }
      default:
        throw new HttpError(502, 'Unknown Gemini function');
    }

    return { result };
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = router;
