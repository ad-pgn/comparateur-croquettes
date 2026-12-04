/**
 * @typedef {object} EmailMessage
 * @property {string} to
 * @property {string} subject
 * @property {string} text Plain text version (always sent, read by every mail client).
 * @property {string} html HTML version, without any external resource.
 */

/**
 * Sends the emails of the application (password reset link, US-25) through an SMTP transport.
 */
export class EmailService {
  /** @type {Pick<import('nodemailer').Transporter, 'sendMail'>} */
  #transport;

  /** @type {string} */
  #from;

  /** @type {Pick<Console, 'error'>} */
  #logger;

  /**
   * @param {object} deps
   * @param {Pick<import('nodemailer').Transporter, 'sendMail'>} deps.transport SMTP transport, or a test double.
   * @param {string} deps.from Sender.
   * @param {Pick<Console, 'error'>} [deps.logger]
   */
  constructor({ transport, from, logger = console }) {
    this.#transport = transport;
    this.#from = from;
    this.#logger = logger;
  }

  /**
   * Sends an email. A failure never reaches the user: it is logged (without the recipient or the content,
   * which may hold a personal address or a secret link) and reported by the return value.
   *
   * @param {EmailMessage} message
   * @returns {Promise<boolean>} `true` if the SMTP server accepted the email.
   */
  async send({ to, subject, text, html }) {
    try {
      await this.#transport.sendMail({ from: this.#from, to, subject, text, html });
      return true;
    } catch (error) {
      this.#logger.error(`Email "${subject}" could not be sent: ${error.code ?? error.message}`);
      return false;
    }
  }
}
