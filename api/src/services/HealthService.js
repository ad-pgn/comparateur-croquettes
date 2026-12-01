/**
 * @typedef {() => Promise<void>} HealthCheck
 * A check resolves when the component is available and rejects otherwise.
 */

/**
 * @typedef {object} HealthReport
 * @property {'ok' | 'error'} status `error` as soon as one component is down.
 * @property {Record<string, 'up' | 'down'>} checks State of each component.
 */

/**
 * Reports the state of the service and of the components it depends on (databases).
 */
export class HealthService {
  /** @type {Record<string, HealthCheck>} */
  #checks;

  /**
   * @param {object} [deps]
   * @param {Record<string, HealthCheck>} [deps.checks] Named checks, e.g. `{ mysql: () => db.ping() }`.
   */
  constructor({ checks = {} } = {}) {
    this.#checks = checks;
  }

  /**
   * Runs every check in parallel. A failing check never throws: it is reported as `down`.
   *
   * @returns {Promise<HealthReport>}
   */
  async check() {
    const names = Object.keys(this.#checks);
    const results = await Promise.allSettled(names.map((name) => this.#checks[name]()));

    const checks = Object.fromEntries(
      names.map((name, index) => [name, results[index].status === 'fulfilled' ? 'up' : 'down']),
    );
    const status = Object.values(checks).includes('down') ? 'error' : 'ok';

    return { status, checks };
  }
}
