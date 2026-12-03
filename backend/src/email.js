const { Resend } = require('resend');

const APP_NAME = process.env.APP_NAME || 'MyApp';
const FRONTEND_URL = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
const RESEND_API_KEY = process.env.RESEND_API_KEY || '';
const EMAIL_FROM = process.env.EMAIL_FROM || '';

const resend = RESEND_API_KEY ? new Resend(RESEND_API_KEY) : null;

function canSendEmail() {
  return Boolean(resend && EMAIL_FROM);
}

async function sendEmail({ to, subject, html }) {
  if (!canSendEmail()) {
    console.log(`[email disabled] to=${to} subject=${subject}`);
    return false;
  }
  const { data, error } = await resend.emails.send({ from: EMAIL_FROM, to, subject, html });
  if (error) throw new Error(error.message || 'email send failed');
  if (data && data.id) console.log(`email sent id=${data.id} to=${to}`);
  return true;
}

function passwordResetHtml(resetUrl) {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 28px; color: #0f172a;">
      <p style="margin: 0 0 8px; color: #64748b; font-size: 13px; letter-spacing: 0.06em; text-transform: uppercase;">${APP_NAME}</p>
      <h1 style="margin: 0 0 18px; font-size: 28px;">Reset your password</h1>
      <p style="margin: 0 0 14px;">Hi there,</p>
      <p style="margin: 0 0 22px;">We received a request to reset your password. Click below to choose a new one.</p>
      <a href="${resetUrl}" style="display: inline-block; background: #2563eb; color: #ffffff; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 700;">Reset Password</a>
      <p style="margin: 22px 0 0;">If you did not request this, you can safely ignore this email.</p>
      <p style="margin: 8px 0 0; color: #475569;">This link expires in 15 minutes.</p>
    </div>
  `;
}

function signupConfirmationHtml(confirmUrl) {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 28px; color: #0f172a;">
      <p style="margin: 0 0 8px; color: #64748b; font-size: 13px; letter-spacing: 0.06em; text-transform: uppercase;">${APP_NAME}</p>
      <h1 style="margin: 0 0 18px; font-size: 28px;">Confirm your email</h1>
      <p style="margin: 0 0 22px;">Welcome to ${APP_NAME}. Confirm your email address to secure your account.</p>
      <a href="${confirmUrl}" style="display: inline-block; background: #16a34a; color: #ffffff; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 700;">Confirm Email</a>
      <p style="margin: 22px 0 0; color: #475569;">This link expires in 24 hours.</p>
    </div>
  `;
}

function resetUrl(token) {
  return `${FRONTEND_URL}/reset-password?token=${encodeURIComponent(token)}`;
}

function confirmEmailUrl(token) {
  return `${FRONTEND_URL}/confirm-email?token=${encodeURIComponent(token)}`;
}

async function sendPasswordResetEmail({ to, token }) {
  return sendEmail({
    to,
    subject: 'Reset your password',
    html: passwordResetHtml(resetUrl(token)),
  });
}

async function sendSignupConfirmationEmail({ to, token }) {
  return sendEmail({
    to,
    subject: 'Confirm your email address',
    html: signupConfirmationHtml(confirmEmailUrl(token)),
  });
}

module.exports = {
  sendPasswordResetEmail,
  sendSignupConfirmationEmail,
};
