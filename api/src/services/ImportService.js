import { ConflictError, NotFoundError, ValidationError } from '../errors/AppError.js';
import { importSource, mapImport } from '../mappers/openPetFoodFacts.js';

/**
 * Import of a product from Open Pet Food Facts (US-20, docs/data-import.md, section 5):
 * - a barcode already used by a package size of the catalogue is refused before any call;
 * - the raw response is stored in MongoDB (`pending`), then turned into a proposal for the product form;
 * - the administrator completes the proposal and saves it: the product is created as a draft, `unverified`, with
 *   Open Pet Food Facts as a data source (RG-19), and the import is linked to it (`mapped`);
 * - or the administrator discards it (`rejected`).
 */
export class ImportService {
  /** @type {import('../repositories/ImportRepository.js').ImportRepository} */
  #imports;

  /** @type {Pick<import('../clients/OpenPetFoodFactsClient.js').OpenPetFoodFactsClient, 'fetchProduct'>} */
  #client;

  /** @type {Pick<import('../repositories/ProductRepository.js').ProductRepository, 'findPackagingByBarcode'>} */
  #products;

  /** @type {import('./ProductService.js').ProductService} */
  #productService;

  /** @type {Pick<Console, 'error'>} */
  #logger;

  /**
   * @param {object} deps
   * @param {import('../repositories/ImportRepository.js').ImportRepository} deps.importRepository
   * @param {Pick<import('../clients/OpenPetFoodFactsClient.js').OpenPetFoodFactsClient, 'fetchProduct'>} deps.openPetFoodFactsClient
   * @param {Pick<import('../repositories/ProductRepository.js').ProductRepository, 'findPackagingByBarcode'>} deps.productRepository
   * @param {import('./ProductService.js').ProductService} deps.productService
   * @param {Pick<Console, 'error'>} [deps.logger]
   */
  constructor({ importRepository, openPetFoodFactsClient, productRepository, productService, logger = console }) {
    this.#imports = importRepository;
    this.#client = openPetFoodFactsClient;
    this.#products = productRepository;
    this.#productService = productService;
    this.#logger = logger;
  }

  /**
   * Reads the product from Open Pet Food Facts and stores the raw response.
   *
   * @param {string} barcode Validated barcode.
   * @returns {Promise<object>} The import, with the proposal for the product form.
   * @throws {ConflictError} Barcode already used by a package size (409 `BARCODE_ALREADY_USED`): no call.
   * @throws {import('../errors/AppError.js').BusinessRuleError} Unknown barcode, or not pet food: nothing stored.
   * @throws {import('../errors/AppError.js').ExternalServiceError} Too many calls, or service unavailable.
   */
  async fetch(barcode) {
    const packaging = await this.#products.findPackagingByBarcode(barcode);
    if (packaging) {
      throw new ConflictError(
        `This barcode is already used by the product "${packaging.product.name}".`,
        'BARCODE_ALREADY_USED',
        [{ field: 'barcode', message: 'Already used by a package size.' }],
      );
    }
    const response = await this.#client.fetchProduct(barcode);
    const record = await this.#imports.create({ barcode, ...response });
    return this.#present(record);
  }

  /**
   * An import already stored: the proposal is made again from the stored response, without calling the API.
   *
   * @param {string} id
   * @throws {NotFoundError}
   */
  async get(id) {
    const record = await this.#imports.findById(id);
    if (!record) {
      throw new NotFoundError();
    }
    return this.#present(record);
  }

  /**
   * Creates the product completed by the administrator from a pending import (RG-19).
   *
   * @param {object} values Validated product.
   * @param {string} values.importId Import the product comes from.
   * @returns {Promise<object>} The complete product.
   * @throws {ValidationError} Unknown import.
   * @throws {ConflictError} Import already saved or discarded (409 `IMPORT_NOT_PENDING`).
   */
  async createProduct({ importId, ...values }) {
    const record = await this.#imports.findById(importId);
    if (!record) {
      throw new ValidationError('Some fields are invalid.', [{ field: 'importId', message: 'Unknown import.' }]);
    }
    if (record.status !== 'pending') {
      throw new ConflictError('This import has already been saved or discarded.', 'IMPORT_NOT_PENDING');
    }

    const hasSource = values.sources.some((source) => source.sourceType === 'open_pet_food_facts');
    const product = await this.#productService.create({
      ...values,
      // RG-19: whatever the form sends, an imported product is created unverified, with its attribution.
      verificationStatus: 'unverified',
      sources: hasSource ? values.sources : [...values.sources, importSource(record)],
    });

    // MySQL and MongoDB have no common transaction: the product is saved even if the link fails, and the error is
    // logged. The import then stays pending; its package size keeps the barcode from being imported twice.
    try {
      if (!(await this.#imports.markMapped(record.id, product.id))) {
        this.#logger.error(`Import ${record.id} was no longer pending when product ${product.id} was created.`);
      }
    } catch (error) {
      this.#logger.error(`Import ${record.id} could not be linked to product ${product.id}.`, error);
    }
    return product;
  }

  /**
   * Discards a pending import.
   *
   * @param {string} id
   * @throws {NotFoundError}
   * @throws {ConflictError} Import already saved or discarded (409 `IMPORT_NOT_PENDING`).
   */
  async reject(id) {
    if (await this.#imports.markRejected(id)) {
      return this.get(id);
    }
    if (!(await this.#imports.findById(id))) {
      throw new NotFoundError();
    }
    throw new ConflictError('This import has already been saved or discarded.', 'IMPORT_NOT_PENDING');
  }

  async #present(record) {
    const { id, barcode, apiVersion, fetchedAt, status, productId } = record;
    const choices = await this.#productService.formOptions();
    return {
      id,
      barcode,
      apiVersion,
      fetchedAt: new Date(fetchedAt).toISOString(),
      status,
      productId,
      ...mapImport(record, choices),
    };
  }
}
