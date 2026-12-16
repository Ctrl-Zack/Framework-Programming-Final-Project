// Targets of the email links while APP_URL points at the API (:3000):
// /verify-email?token=... and /reset-password?token=... (B11). No inline scripts (CSP).
'use strict';

const token = new URLSearchParams(location.search).get('token');
const message = () => document.getElementById('message');

async function post(path, body) {
  const res = await fetch('/api' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  // Error messages may be a string or a list of validation messages.
  const text = Array.isArray(data.message) ? data.message.join('; ') : data.message;
  return { ok: res.ok, text };
}

document.addEventListener('DOMContentLoaded', async () => {
  if (!token) {
    message().textContent = 'The link has no token.';
    return;
  }

  if (document.getElementById('verify-page')) {
    const { ok, text } = await post('/auth/verify-email', { token });
    message().textContent = ok ? 'Your email is verified. You can close this page.' : `Could not verify: ${text}`;
    return;
  }

  document.getElementById('reset-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const password = e.target.elements.password.value;
    const { ok, text } = await post('/auth/reset-password', { token, password });
    message().textContent = ok ? 'Your password was changed. Log in with the new password.' : `Could not reset: ${text}`;
  });
});
