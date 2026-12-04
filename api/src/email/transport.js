import nodemailer from 'nodemailer';

/**
 * Creates the SMTP transport of Nodemailer from the configuration (Mailpit in development).
 *
 * @param {import('../config/index.js').MailConfig} config
 * @returns {import('nodemailer').Transporter}
 */
export function createMailTransport({ host, port, secure, user, password }) {
  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: user ? { user, pass: password } : undefined,
    // Fail fast when the server cannot be reached, instead of keeping the request waiting.
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 10000,
  });
}
