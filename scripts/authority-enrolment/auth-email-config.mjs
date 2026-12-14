import { readFile } from 'node:fs/promises';

// This tool is intentionally incapable of addressing any other project.
const project = 'owvxggviughmpursepof';
const token = process.env.SUPABASE_ACCESS_TOKEN;
const action = process.argv[2];
if (!['verify', 'apply'].includes(action) || !token) {
  console.error('Usage: set SUPABASE_ACCESS_TOKEN, then node scripts/authority-enrolment/auth-email-config.mjs verify|apply');
  process.exit(1);
}
const templates = {};
for (const [key, file, subject] of [
  ['magic_link', 'magic-link.html', 'Your MyLearna verification code'],
  ['invite', 'invite.html', 'Your MyLearna invitation code'],
]) {
  templates[`mailer_templates_${key}_content`] = await readFile(new URL(`../../supabase/templates/${file}`, import.meta.url), 'utf8');
  templates[`mailer_subjects_${key}`] = subject;
}
const endpoint = `https://api.supabase.com/v1/projects/${project}/config/auth`;
async function request(method, body) {
  const response = await fetch(endpoint, {
    method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}), redirect: 'error', signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`Management API ${method} failed (HTTP ${response.status}). Check staging access; no response body is printed.`);
  return response.json();
}
try {
  const before = await request('GET');
  if (typeof before.mailer_otp_length !== 'number' || before.mailer_otp_length < 6 || before.mailer_otp_length > 10) {
    throw new Error('Staging email OTP length is incompatible with the Governance sign-in form. No changes made.');
  }
  if (action === 'apply') await request('PATCH', templates);
  const config = action === 'apply' ? await request('GET') : before;
  const mismatches = Object.keys(templates).filter(key => config[key] !== templates[key]);
  if (mismatches.length) throw new Error(`Staging configuration differs: ${mismatches.join(', ')}`);
  console.log(`Verified ${Object.keys(templates).length} email template settings on staging ${project}.`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
