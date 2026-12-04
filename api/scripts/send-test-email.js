import { loadConfig } from '../src/config/index.js';
import { EmailService } from '../src/email/EmailService.js';
import { appLink, passwordResetEmail } from '../src/email/templates.js';
import { createMailTransport } from '../src/email/transport.js';

/**
 * Sends an example of the password reset email, to check the SMTP settings.
 * Usage, from the api folder: npm run mail:test -- address@example.com
 * In development, the email appears in Mailpit (http://localhost:8025): nothing leaves the machine.
 */
async function main() {
  const to = process.argv[2];
  if (!to) {
    console.error('Usage: npm run mail:test -- address@example.com');
    process.exitCode = 1;
    return;
  }

  const config = loadConfig();
  const transport = createMailTransport(config.mail);
  const emailService = new EmailService({ transport, from: config.mail.from });
  const link = appLink(config.appOrigin, '/nouveau-mot-de-passe#jeton=exemple-de-jeton');

  const sent = await emailService.send({ to, ...passwordResetEmail({ link, validityMinutes: 60 }) });
  transport.close();

  if (!sent) {
    console.error(`Not sent: is the SMTP server running on ${config.mail.host}:${config.mail.port}?`);
    process.exitCode = 1;
    return;
  }
  console.log(`Test email sent to ${to} through ${config.mail.host}:${config.mail.port}.`);
}

await main();
