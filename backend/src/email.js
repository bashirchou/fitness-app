const { Resend } = require('resend');
const fs = require('node:fs');
const path = require('node:path');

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

function escapeHtmlAttribute(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function renderEmailTemplate(templateName, actionUrl) {
  const templatePath = path.join(__dirname, 'templates', templateName);
  const template = fs.readFileSync(templatePath, 'utf8');
  return template.replaceAll('{{ACTION_URL}}', escapeHtmlAttribute(actionUrl));
}

function passwordResetHtml(resetUrl) {
  return renderEmailTemplate('reset-password.html', resetUrl);
}

function signupConfirmationHtml(confirmUrl) {
  return renderEmailTemplate('confirm-email.html', confirmUrl);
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
