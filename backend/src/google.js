const { HttpError } = require('./http');

// Checks a Google ID token (the signed proof of "this person is someone@gmail.com").
// Google signs the token; we verify the signature, that it was issued for OUR app (audience),
// and that it has not expired. We never trust an email address the app merely claims.

let client;

function clientIds() {
  return (process.env.GOOGLE_CLIENT_ID || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
}

async function verifyGoogleToken(idToken) {
  const audience = clientIds();
  if (!audience.length) throw new HttpError(503, 'Google sign-in is not configured');

  // Loaded on first use so the server starts (and tests run) without paying for it.
  client ||= new (require('google-auth-library').OAuth2Client)();

  let payload;
  try {
    const ticket = await client.verifyIdToken({ idToken, audience });
    payload = ticket.getPayload();
  } catch {
    throw new HttpError(401, 'invalid Google token');
  }
  if (!payload || !payload.sub || !payload.email) throw new HttpError(401, 'invalid Google token');
  if (!payload.email_verified) throw new HttpError(401, 'Google email is not verified');

  return {
    sub: payload.sub,
    email: payload.email.trim().toLowerCase(),
    name: payload.name || null,
    picture: payload.picture || null,
  };
}

module.exports = { verifyGoogleToken };
