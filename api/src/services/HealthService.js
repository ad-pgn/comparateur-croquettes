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

  /** @type {number} */
  #timeoutMs;

  /**
   * @param {object} [deps]
   * @param {Record<string, HealthCheck>} [deps.checks] Named checks, e.g. `{ mysql: () => db.ping() }`.
   * @param {number} [deps.timeoutMs] A check taking longer than this is reported as `down`.
   */
  constructor({ checks = {}, timeoutMs = 3000 } = {}) {
    this.#checks = checks;
    this.#timeoutMs = timeoutMs;
  }

  /**
   * Runs every check in parallel. A failing or slow check never throws: it is reported as `down`.
   *
   * @returns {Promise<HealthReport>}
   */
  async check() {
    const names = Object.keys(this.#checks);
    const results = await Promise.allSettled(names.map((name) => this.#run(this.#checks[name])));

    const checks = Object.fromEntries(
      names.map((name, index) => [name, results[index].status === 'fulfilled' ? 'up' : 'down']),
    );
    const status = Object.values(checks).includes('down') ? 'error' : 'ok';

    return { status, checks };
  }

  /**
   * Runs one check, rejected if it does not settle in time (an unreachable database can make
   * a driver wait several seconds).
   *
   * @param {HealthCheck} healthCheck
   * @returns {Promise<void>}
   */
  async #run(healthCheck) {
    let timer;
    const timeout = new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error('Health check timed out')), this.#timeoutMs);
    });

    try {
      await Promise.race([healthCheck(), timeout]);
    } finally {
      clearTimeout(timer);
    }
  }
}
