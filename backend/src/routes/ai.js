const express = require('express');
const { HttpError, wrap } = require('../http');

const router = express.Router();

router.post(
  '/ai-generated',
  wrap(async (req, res) => {
    const body = req.body || {};
    const prompt = typeof body.text === 'string' ? body.text : body.prompt;

    if (typeof prompt !== 'string' || !prompt.trim()) {
      throw new HttpError(400, 'text prompt required');
    }
    if (prompt.length > 10000) {
      throw new HttpError(400, 'text prompt must be 5000 characters or fewer');
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new HttpError(503, 'Gemini is not configured');
    }

    const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);

    let geminiResponse;
    try {
      geminiResponse = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
        }),
        signal: controller.signal,
      });
    } catch (err) {
      if (err.name === 'AbortError') throw new HttpError(504, 'Gemini request timed out');
      throw new HttpError(502, 'could not reach Gemini');
    } finally {
      clearTimeout(timeout);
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

    const text = payload?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text)
      .filter((part) => typeof part === 'string')
      .join('')
      .trim();

    if (!text) {
      throw new HttpError(502, 'Gemini returned no text');
    }

    res.json({ text });
  }),
);

module.exports = router;
