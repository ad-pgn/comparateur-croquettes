import { exportFileName } from '../services/PersonalDataService.js';

/**
 * HTTP entry point of the export of the personal data of the member logged in (`/api/me/export`, US-C5).
 */
export class PersonalDataController {
  /** @type {import('../services/PersonalDataService.js').PersonalDataService} */
  #personalDataService;

  /**
   * @param {object} deps
   * @param {import('../services/PersonalDataService.js').PersonalDataService} deps.personalDataService
   */
  constructor({ personalDataService }) {
    this.#personalDataService = personalDataService;
  }

  /**
   * `GET /api/me/export`: the personal data of the member, as a JSON file to download. The document is the body
   * itself, without the `data` envelope of the other routes: it is a file meant to be kept and reused. Never cached:
   * it holds personal data.
   */
  download = async (req, res) => {
    const document = await this.#personalDataService.export(req.session.user.id);
    res.set('Cache-Control', 'no-store');
    res.attachment(exportFileName(document.exportedAt));
    res.json(document);
  };
}
