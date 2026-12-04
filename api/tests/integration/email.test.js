import { afterAll, describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config/index.js';
import { EmailService } from '../../src/email/EmailService.js';
import { appLink, passwordResetEmail } from '../../src/email/templates.js';
import { createMailTransport } from '../../src/email/transport.js';

// Mailpit (docker-compose.yml): SMTP server that captures the emails, with an API to read them.
const MAILPIT_API = process.env.MAILPIT_API_URL ?? 'http://127.0.0.1:8025/api/v1';

const config = loadConfig();
const transport = createMailTransport(config.mail);
const emailService = new EmailService({ transport, from: config.mail.from });
const to = `email-test-${Date.now()}@exemple.test`;
const createdIds = [];

/** Finds the emails received by an address in Mailpit, waiting a little for the delivery. */
async function findMessages(address) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const response = await fetch(`${MAILPIT_API}/search?query=${encodeURIComponent(`to:"${address}"`)}`);
    const { messages } = await response.json();
    if (messages.length > 0) {
      return messages;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return [];
}

afterAll(async () => {
  transport.close();
  if (createdIds.length > 0) {
    await fetch(`${MAILPIT_API}/messages`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ IDs: createdIds }),
    });
  }
});

describe('Email sending through Mailpit', () => {
  it('delivers the password reset email, in plain text and HTML', async () => {
    const link = appLink(config.appOrigin, '/nouveau-mot-de-passe#jeton=test');

    const sent = await emailService.send({ to, ...passwordResetEmail({ link, validityMinutes: 60 }) });
    const [summary] = await findMessages(to);
    createdIds.push(summary.ID);
    const message = await (await fetch(`${MAILPIT_API}/message/${summary.ID}`)).json();

    expect(sent).toBe(true);
    expect(message.Subject).toBe('Réinitialisation de votre mot de passe');
    expect(message.From.Address).toBe('no-reply@comparateur-croquettes.test');
    expect(message.Text).toContain(link);
    expect(message.HTML).toContain(`href="${link}"`);
  });
});
