import { ObjectId } from 'mongodb';

export const IMPORT_COLLECTION = 'opff_imports';

/**
 * @typedef {object} ImportRecord
 * @property {string} id
 * @property {string} barcode
 * @property {string} apiVersion
 * @property {string} requestUrl
 * @property {Date} fetchedAt
 * @property {'pending' | 'mapped' | 'rejected'} status
 * @property {number | null} productId
 * @property {Date | null} mappedAt
 * @property {object} payload Raw Open Pet Food Facts response, stored as received.
 */

/**
 * Data access for Open Pet Food Facts imports (MongoDB, official driver).
 * See docs/data-import.md, section 6.
 */
export class ImportRepository {
  /** @type {import('mongodb').Collection} */
  #collection;

  /**
   * @param {object} deps
   * @param {import('mongodb').Db} deps.db
   */
  constructor({ db }) {
    this.#collection = db.collection(IMPORT_COLLECTION);
  }

  /**
   * Stores a raw API response as a new pending import.
   *
   * @param {object} params
   * @param {string} params.barcode
   * @param {string} params.apiVersion
   * @param {string} params.requestUrl
   * @param {object} params.payload
   * @param {Date} [params.fetchedAt]
   * @returns {Promise<ImportRecord>}
   */
  async create({ barcode, apiVersion, requestUrl, payload, fetchedAt = new Date() }) {
    const document = {
      barcode,
      apiVersion,
      requestUrl,
      fetchedAt,
      status: 'pending',
      productId: null,
      mappedAt: null,
      payload,
    };
    const { insertedId } = await this.#collection.insertOne(document);
    return toRecord({ _id: insertedId, ...document });
  }

  /**
   * @param {string} id
   * @returns {Promise<ImportRecord | null>} `null` if the id is unknown or malformed.
   */
  async findById(id) {
    if (!ObjectId.isValid(id)) {
      return null;
    }
    const document = await this.#collection.findOne({ _id: new ObjectId(id) });
    return document ? toRecord(document) : null;
  }

  /**
   * Latest import of a barcode (index `{ barcode: 1, fetchedAt: -1 }`).
   *
   * @param {string} barcode
   * @returns {Promise<ImportRecord | null>}
   */
  async findLatestByBarcode(barcode) {
    const document = await this.#collection.findOne({ barcode }, { sort: { fetchedAt: -1 } });
    return document ? toRecord(document) : null;
  }
}

/**
 * @param {import('mongodb').WithId<import('mongodb').Document>} document
 * @returns {ImportRecord}
 */
function toRecord({ _id, ...fields }) {
  return { id: _id.toHexString(), ...fields };
}
