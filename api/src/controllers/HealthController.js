/**
 * HTTP entry point of the health check (`GET /api/health`), used by deployment checks.
 */
export class HealthController {
  /** @type {import('../services/HealthService.js').HealthService} */
  #healthService;

  /**
   * @param {object} deps
   * @param {import('../services/HealthService.js').HealthService} deps.healthService
   */
  constructor({ healthService }) {
    this.#healthService = healthService;
  }

  /**
   * Answers 200 when every component is up, 503 otherwise, with the detail of each check.
   *
   * @type {import('express').RequestHandler}
   */
  getHealth = async (req, res) => {
    const report = await this.#healthService.check();
    res.status(report.status === 'ok' ? 200 : 503).json({ data: report });
  };
}
