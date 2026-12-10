import { AppError, BusinessRuleError, ValidationError } from '../errors/AppError.js';
import { toFieldErrors } from '../errors/fieldErrors.js';
import { brandCreateSchema, productLineCreateSchema } from '../validation/brands.js';
import { priceRecordCreateSchema } from '../validation/prices.js';
import { productCreateSchema, productUpdateSchema } from '../validation/products.js';
import { REFERENCE_SCHEMAS } from '../validation/references.js';

/** Thrown at the end of a dry run to roll the transaction of the product back. */
class DryRunRollback extends Error {
  constructor(result) {
    super('Dry run: nothing is saved.');
    this.result = result;
  }
}

/**
 * Loads the catalogue data files (`database/catalog/`, issue #96) into MySQL (issue #97).
 *
 * Every write goes through the services of the back office, after the validation of its form: an imported product
 * follows exactly the rules of a product typed in the back office (US-16 to US-21).
 * - Each product is saved in its own transaction, with what it needs (brand, product line, ingredients, additives,
 *   sellers), its parts and its price records: a product in error saves nothing and does not stop the others.
 * - The import can be run again: a product with the same URL-friendly name (slug) is updated, its package sizes are
 *   matched by weight so that they keep their price records, and a price already recorded (same package size,
 *   seller and date) is not recorded twice.
 * - In a dry run, everything is done and checked, then each transaction is rolled back.
 */
export class CatalogImportService {
  #catalog;
  #references;
  #brands;
  #products;
  #prices;

  /**
   * @param {object} deps
   * @param {import('../repositories/CatalogRepository.js').CatalogRepository} deps.catalogRepository
   * @param {import('./ReferenceService.js').ReferenceService} deps.referenceService
   * @param {import('./BrandService.js').BrandService} deps.brandService
   * @param {import('./ProductService.js').ProductService} deps.productService
   * @param {import('./PriceRecordService.js').PriceRecordService} deps.priceRecordService
   */
  constructor({ catalogRepository, referenceService, brandService, productService, priceRecordService }) {
    this.#catalog = catalogRepository;
    this.#references = referenceService;
    this.#brands = brandService;
    this.#products = productService;
    this.#prices = priceRecordService;
  }

  /**
   * Imports the products of one data file, already checked with `catalogFileSchema`.
   *
   * @param {object} file Content of a data file.
   * @param {{ dryRun?: boolean, publish?: boolean }} [options]
   *   `publish`: publishes the products that meet the conditions of RG-10 (they are drafts otherwise).
   * @returns {Promise<ProductResult[]>} One result per product, in the order of the file.
   */
  async importFile(file, { dryRun = false, publish = false } = {}) {
    const results = [];
    for (const product of file.products) {
      results.push(await this.#importProduct(file.brand, product, { dryRun, publish }));
    }
    return results;
  }

  /**
   * @typedef {object} ProductResult
   * @property {string} slug
   * @property {'created' | 'updated' | 'error'} outcome
   * @property {number} [priceRecordsAdded]
   * @property {number} [priceRecordsKept] Already recorded by a previous import.
   * @property {'draft' | 'published' | 'archived'} [status]
   * @property {boolean} [published] Published by this import, with `publish`.
   * @property {string[]} [publicationGaps] Why the product could not be published (RG-10), with `publish`.
   * @property {string[]} [createdReferences] Items created for it: `brand: Royal Canin`, `ingredient: Riz`…
   * @property {string} [error] Reason of the error, with the invalid fields.
   */

  async #importProduct(brand, product, { dryRun, publish }) {
    try {
      return await this.#catalog.inTransaction(async (transaction) => {
        const result = await this.#saveProduct(brand, product, { publish, options: { transaction } });
        if (dryRun) {
          throw new DryRunRollback(result);
        }
        return result;
      });
    } catch (error) {
      if (error instanceof DryRunRollback) {
        return error.result;
      }
      return { slug: product.slug, outcome: 'error', error: describe(error) };
    }
  }

  async #saveProduct(brand, product, { publish, options }) {
    const created = [];
    const brandId = await this.#brandId(brand, created, options);
    const productLineId = await this.#productLineId(brandId, product.productLine, created, options);
    const values = {
      productLineId,
      speciesId: await this.#requiredId('Species', product.species, 'species', options),
      foodTypeId: await this.#requiredId('FoodType', product.foodType, 'foodType', options),
      name: product.name,
      slug: product.slug,
      labelComposition: product.labelComposition,
      grainFree: product.grainFree,
      verificationStatus: product.verificationStatus,
      lifeStageIds: await this.#requiredIds('LifeStage', product.lifeStages, 'lifeStages', options),
      bodySizeIds: await this.#requiredIds('BodySize', product.bodySizes, 'bodySizes', options),
      specificNeedIds: await this.#requiredIds('SpecificNeed', product.specificNeeds, 'specificNeeds', options),
      ingredients: await this.#ingredients(product.ingredients, created, options),
      constituents: await this.#constituents(product.constituents, options),
      additives: await this.#additives(product.additives, created, options),
      packagings: product.packagings,
      sources: product.sources,
    };

    const existingId = await this.#catalog.findProductId(product.slug, options);
    let saved;
    if (existingId) {
      const current = await this.#products.get(existingId, options);
      // A kept package size keeps its id, hence its price records.
      const packagingIds = new Map(current.packagings.map((packaging) => [packaging.netWeightG, packaging.id]));
      values.packagings = values.packagings.map((packaging) => ({
        ...packaging,
        ...(packagingIds.has(packaging.netWeightG) ? { id: packagingIds.get(packaging.netWeightG) } : {}),
      }));
      saved = await this.#products.replace(
        existingId,
        parse(productUpdateSchema, { ...values, version: current.version }),
        options,
      );
    } else {
      saved = await this.#products.create(parse(productCreateSchema, values), options);
    }

    const { added, kept } = await this.#priceRecords(saved, product.priceRecords, created, options);
    const result = {
      slug: product.slug,
      outcome: existingId ? 'updated' : 'created',
      priceRecordsAdded: added,
      priceRecordsKept: kept,
      status: saved.status,
      createdReferences: created,
    };
    if (publish && saved.status === 'draft') {
      Object.assign(result, await this.#publish(saved.id, options));
    }
    return result;
  }

  /** Publishes the product if it meets RG-10; otherwise it stays a draft and the result says why. */
  async #publish(productId, options) {
    try {
      const published = await this.#products.changeStatus(productId, 'published', options);
      return { status: published.status, published: true };
    } catch (error) {
      if (error instanceof BusinessRuleError) {
        return { publicationGaps: (error.errors ?? []).map((gap) => gap.message ?? gap.field ?? String(gap)) };
      }
      throw error;
    }
  }

  async #brandId(brand, created, options) {
    const id = await this.#catalog.findIdByName('Brand', brand.name, options);
    if (id) {
      return id;
    }
    created.push(`brand: ${brand.name}`);
    return (await this.#brands.createBrand(parse(brandCreateSchema, brand), options)).id;
  }

  async #productLineId(brandId, name, created, options) {
    const id = await this.#catalog.findProductLineId(brandId, name, options);
    if (id) {
      return id;
    }
    created.push(`product line: ${name}`);
    return (await this.#brands.createProductLine(parse(productLineCreateSchema, { name, brandId }), options)).id;
  }

  /** Items of the fixed reference lists (02-reference-data.sql): they must exist, they are never created here. */
  async #requiredId(model, name, field, options) {
    const id = await this.#catalog.findIdByName(model, name, options);
    if (!id) {
      throw new ValidationError('Some fields are invalid.', [{ field, message: `Unknown value: ${name}.` }]);
    }
    return id;
  }

  async #requiredIds(model, names, field, options) {
    const ids = [];
    for (const [index, name] of names.entries()) {
      ids.push(await this.#requiredId(model, name, `${field}.${index}`, options));
    }
    return ids;
  }

  async #ingredients(items, created, options) {
    const result = [];
    for (const { name, percentage, labelWording } of items) {
      let ingredientId = await this.#catalog.findIdByName('Ingredient', name, options);
      if (!ingredientId) {
        created.push(`ingredient: ${name}`);
        const values = parse(REFERENCE_SCHEMAS.ingredients.createSchema, { name });
        ingredientId = (await this.#references.create('ingredients', values, options)).id;
      }
      result.push({ ingredientId, percentage, labelWording });
    }
    return result;
  }

  async #constituents(items, options) {
    const result = [];
    for (const [index, { code, amount }] of items.entries()) {
      const constituentId = await this.#catalog.findConstituentId(code, options);
      if (!constituentId) {
        throw new ValidationError('Some fields are invalid.', [
          { field: `constituents.${index}.code`, message: `Unknown constituent: ${code}.` },
        ]);
      }
      result.push({ constituentId, amount });
    }
    return result;
  }

  async #additives(items, created, options) {
    const result = [];
    for (const { name, euCode, category, functionalGroup, quantity, unit } of items) {
      let additiveId = await this.#catalog.findAdditiveId({ name, euCode }, options);
      if (!additiveId) {
        created.push(`additive: ${name}${euCode ? ` (${euCode})` : ''}`);
        const values = parse(REFERENCE_SCHEMAS.additives.createSchema, { name, euCode, category, functionalGroup });
        additiveId = (await this.#references.create('additives', values, options)).id;
      }
      result.push({ additiveId, quantity, unit });
    }
    return result;
  }

  async #sellerId(name, created, options) {
    const id = await this.#catalog.findIdByName('Seller', name, options);
    if (id) {
      return id;
    }
    created.push(`seller: ${name}`);
    return (await this.#references.create('sellers', parse(REFERENCE_SCHEMAS.sellers.createSchema, { name }), options))
      .id;
  }

  /** Records the prices that are not recorded yet, on the package sizes of the saved product. */
  async #priceRecords(product, records, created, options) {
    const packagingIds = new Map(product.packagings.map((packaging) => [packaging.netWeightG, packaging.id]));
    let added = 0;
    let kept = 0;
    for (const [index, record] of records.entries()) {
      const packagingId = packagingIds.get(record.netWeightG);
      if (!packagingId) {
        throw new ValidationError('Some fields are invalid.', [
          { field: `priceRecords.${index}.netWeightG`, message: 'Must be the net weight of one of the package sizes.' },
        ]);
      }
      const sellerId = await this.#sellerId(record.seller, created, options);
      if (await this.#catalog.priceRecordExists({ packagingId, sellerId, recordedOn: record.recordedOn }, options)) {
        kept += 1;
        continue;
      }
      const values = parse(priceRecordCreateSchema, {
        packagingId,
        sellerId,
        price: record.price,
        priceType: record.priceType,
        recordedOn: record.recordedOn,
        url: record.url,
      });
      await this.#prices.create(values, options);
      added += 1;
    }
    return { added, kept };
  }
}

/**
 * Validates values with the schema of the back-office form, as the API does for a request.
 *
 * @throws {ValidationError} With every invalid field.
 */
function parse(schema, values) {
  const result = schema.safeParse(values);
  if (!result.success) {
    throw new ValidationError('Some fields are invalid.', toFieldErrors(result.error.issues));
  }
  return result.data;
}

/** Reason of an error, for the summary of the import: the message and the invalid fields. */
function describe(error) {
  if (error instanceof AppError) {
    const fields = (error.errors ?? []).map((item) =>
      item.field ? `${item.field}: ${item.message}` : (item.message ?? String(item)),
    );
    return [error.detail ?? error.title, ...fields].join(' ');
  }
  return error instanceof Error ? error.message : String(error);
}
