import { Op } from 'sequelize';
import { equivalentGtins } from '../../../shared/gtin.js';
import { BusinessRuleError, ConflictError, NotFoundError, ValidationError } from '../errors/AppError.js';
import { findPage } from './pagination.js';
import { escapeLike, isReferencedRowError, translateUniqueError } from './sql.js';

/** Fields of the `product` table written by the back office (the status changes with US-21). */
const PRODUCT_COLUMNS = [
  'productLineId',
  'speciesId',
  'foodTypeId',
  'name',
  'slug',
  'labelComposition',
  'grainFree',
  'verificationStatus',
];

/** MySQL codes of an insertion refused because the referenced row does not exist (any more). */
const MISSING_PARENT_CODES = ['ER_NO_REFERENCED_ROW', 'ER_NO_REFERENCED_ROW_2'];

/** Date of a `DATETIME` read from MySQL, written as ISO 8601. */
const iso = (date) => (date instanceof Date ? date.toISOString() : date);

/**
 * Data access for the complete products of the back office (US-17). A product is saved with all its parts
 * (targets, composition, constituents, additives, package sizes, sources) in one transaction: everything is saved,
 * or nothing.
 */
export class ProductRepository {
  /** @type {Record<string, import('sequelize').ModelStatic<import('sequelize').Model>>} */
  #models;

  /** @type {import('sequelize').Sequelize} */
  #sequelize;

  /**
   * @param {object} deps
   * @param {Record<string, import('sequelize').ModelStatic<import('sequelize').Model>>} deps.models
   */
  constructor({ models }) {
    this.#models = models;
    this.#sequelize = models.Product.sequelize;
  }

  /**
   * Choices of the product form: brands with their product lines, and every reference list.
   */
  async formOptions() {
    const { Brand, ProductLine, Species, FoodType, LifeStage, BodySize, SpecificNeed } = this.#models;
    const { Ingredient, Additive, Constituent } = this.#models;
    const plain = (rows) => rows.map((row) => row.get({ plain: true }));
    const [brands, species, foodTypes, lifeStages, bodySizes, specificNeeds, ingredients, additives, constituents] =
      await Promise.all([
        Brand.findAll({
          attributes: ['id', 'name'],
          include: [{ model: ProductLine, as: 'productLines', attributes: ['id', 'name'] }],
          order: [
            ['name', 'ASC'],
            [{ model: ProductLine, as: 'productLines' }, 'name', 'ASC'],
          ],
        }),
        Species.findAll({ attributes: ['id', 'name'], order: [['id', 'ASC']] }),
        FoodType.findAll({ attributes: ['id', 'name'], order: [['id', 'ASC']] }),
        LifeStage.findAll({ attributes: ['id', 'name'], order: [['id', 'ASC']] }),
        BodySize.findAll({ attributes: ['id', 'name'], order: [['id', 'ASC']] }),
        SpecificNeed.findAll({ attributes: ['id', 'name'], order: [['name', 'ASC']] }),
        Ingredient.findAll({ attributes: ['id', 'name'], order: [['name', 'ASC']] }),
        Additive.findAll({ attributes: ['id', 'name', 'euCode'], order: [['name', 'ASC']] }),
        Constituent.findAll({
          attributes: ['id', 'code', 'name', 'unit', 'isMandatory'],
          order: [['displayOrder', 'ASC']],
        }),
      ]);
    return {
      brands: plain(brands),
      species: plain(species),
      foodTypes: plain(foodTypes),
      lifeStages: plain(lifeStages),
      bodySizes: plain(bodySizes),
      specificNeeds: plain(specificNeeds),
      ingredients: plain(ingredients),
      additives: plain(additives),
      constituents: plain(constituents),
    };
  }

  /**
   * One page of the products, whatever their status.
   *
   * @param {import('../validation/list.js').ListQuery & { q?: string, status?: string, brand?: number }} query
   */
  async list(query) {
    const { Product, ProductLine, Brand } = this.#models;
    const where = {};
    if (query.status) {
      where.status = query.status;
    }
    if (query.brand) {
      where['$productLine.brand_id$'] = query.brand;
    }
    if (query.q) {
      where.name = { [Op.like]: `%${escapeLike(query.q)}%` };
    }
    const page = await findPage(Product, query, {
      sortColumns: { name: 'name', updatedAt: 'updatedAt', id: 'id' },
      where,
      attributes: ['id', 'name', 'slug', 'status', 'verificationStatus', 'updatedAt'],
      include: [
        {
          model: ProductLine,
          as: 'productLine',
          attributes: ['id', 'name'],
          include: [{ model: Brand, as: 'brand', attributes: ['id', 'name'] }],
        },
      ],
    });
    return {
      meta: page.meta,
      items: page.items.map(({ productLine, updatedAt, ...product }) => ({
        ...product,
        brand: productLine.brand,
        productLine: { id: productLine.id, name: productLine.name },
        updatedAt: iso(updatedAt),
      })),
    };
  }

  /**
   * Product line and its brand, to make the slug of a product.
   *
   * @param {number} id
   * @param {{ transaction?: import('sequelize').Transaction }} [options] Transaction of the caller (catalogue import).
   * @returns {Promise<{ id: number, name: string, brand: { id: number, name: string } } | null>}
   */
  async findProductLine(id, { transaction } = {}) {
    const { ProductLine, Brand } = this.#models;
    const line = await ProductLine.findByPk(id, {
      attributes: ['id', 'name'],
      include: [{ model: Brand, as: 'brand', attributes: ['id', 'name'] }],
      transaction,
    });
    return line ? line.get({ plain: true }) : null;
  }

  /**
   * Package size that already uses a barcode, written with or without leading zeros (import, US-20).
   *
   * @param {string} barcode Barcode with a valid check digit.
   * @returns {Promise<{ id: number, ean: string, product: { id: number, name: string } } | null>}
   */
  async findPackagingByBarcode(barcode) {
    const { Packaging, Product } = this.#models;
    const packaging = await Packaging.findOne({
      attributes: ['id', 'ean'],
      where: { ean: { [Op.in]: equivalentGtins(barcode) } },
      include: [{ model: Product, as: 'product', attributes: ['id', 'name'] }],
    });
    return packaging ? packaging.get({ plain: true }) : null;
  }

  /**
   * Checks that every item the product refers to exists: product line, species, food type and reference items.
   *
   * @param {object} values Validated product.
   * @param {{ transaction?: import('sequelize').Transaction }} [options] Transaction of the caller (catalogue import).
   * @returns {Promise<{ field: string, message: string }[]>} One error per missing item, with its path.
   */
  async findMissingReferences(values, { transaction } = {}) {
    const { ProductLine, Species, FoodType, LifeStage, BodySize, SpecificNeed } = this.#models;
    const { Ingredient, Constituent, Additive } = this.#models;
    const checks = [
      { model: ProductLine, entries: [['productLineId', values.productLineId]], message: 'Unknown product line.' },
      { model: Species, entries: [['speciesId', values.speciesId]], message: 'Unknown species.' },
      { model: FoodType, entries: [['foodTypeId', values.foodTypeId]], message: 'Unknown food type.' },
      { model: LifeStage, entries: values.lifeStageIds.map((id, i) => [`lifeStageIds.${i}`, id]) },
      { model: BodySize, entries: values.bodySizeIds.map((id, i) => [`bodySizeIds.${i}`, id]) },
      { model: SpecificNeed, entries: values.specificNeedIds.map((id, i) => [`specificNeedIds.${i}`, id]) },
      {
        model: Ingredient,
        entries: values.ingredients.map((item, i) => [`ingredients.${i}.ingredientId`, item.ingredientId]),
      },
      {
        model: Constituent,
        entries: values.constituents.map((item, i) => [`constituents.${i}.constituentId`, item.constituentId]),
      },
      { model: Additive, entries: values.additives.map((item, i) => [`additives.${i}.additiveId`, item.additiveId]) },
    ];

    const errors = await Promise.all(
      checks.map(async ({ model, entries, message = 'Unknown item.' }) => {
        if (entries.length === 0) {
          return [];
        }
        const ids = entries.map(([, id]) => id);
        const rows = await model.findAll({ attributes: ['id'], where: { id: ids }, transaction });
        const found = new Set(rows.map((row) => row.id));
        return entries.filter(([, id]) => !found.has(id)).map(([field]) => ({ field, message }));
      }),
    );
    return errors.flat();
  }

  /**
   * Complete product, as the form shows it.
   *
   * @param {number} id
   * @param {{ transaction?: import('sequelize').Transaction }} [options]
   * @returns {Promise<object | null>}
   */
  async findById(id, { transaction } = {}) {
    const { Product, ProductLine, Brand, Ingredient, Constituent, Additive, Packaging, DataSource } = this.#models;
    const { ProductLifeStage, ProductBodySize, ProductSpecificNeed } = this.#models;
    const { ProductIngredient, ProductConstituent, ProductAdditive } = this.#models;

    const product = await Product.findByPk(id, {
      include: [
        {
          model: ProductLine,
          as: 'productLine',
          attributes: ['id', 'name'],
          include: [{ model: Brand, as: 'brand', attributes: ['id', 'name'] }],
        },
      ],
      transaction,
    });
    if (!product) {
      return null;
    }

    const byProduct = { where: { productId: id }, transaction };
    const ids = (rows, key) => rows.map((row) => row[key]).sort((a, b) => a - b);
    const [lifeStages, bodySizes, specificNeeds, ingredients, constituents, additives, packagings, sources] =
      await Promise.all([
        ProductLifeStage.findAll(byProduct),
        ProductBodySize.findAll(byProduct),
        ProductSpecificNeed.findAll(byProduct),
        ProductIngredient.findAll({ ...byProduct, order: [['labelOrder', 'ASC']] }),
        ProductConstituent.findAll(byProduct),
        ProductAdditive.findAll(byProduct),
        Packaging.findAll({
          ...byProduct,
          order: [
            ['netWeightG', 'ASC'],
            ['id', 'ASC'],
          ],
        }),
        DataSource.findAll({ ...byProduct, order: [['id', 'ASC']] }),
      ]);

    // Names of the reference items, for the display.
    const names = async (model, rows, key, attributes) => {
      const found = await model.findAll({ attributes, where: { id: rows.map((row) => row[key]) }, transaction });
      return new Map(found.map((row) => [row.id, row.get({ plain: true })]));
    };
    const [ingredientNames, constituentInfo, additiveNames] = await Promise.all([
      names(Ingredient, ingredients, 'ingredientId', ['id', 'name']),
      names(Constituent, constituents, 'constituentId', ['id', 'code', 'name', 'unit', 'displayOrder']),
      names(Additive, additives, 'additiveId', ['id', 'name', 'euCode']),
    ]);

    const missing = await this.findPublicationGaps(id, transaction);
    const { productLine, createdAt, updatedAt, ...fields } = product.get({ plain: true });
    return {
      ...fields,
      createdAt: iso(createdAt),
      updatedAt: iso(updatedAt),
      brand: productLine.brand,
      productLine: { id: productLine.id, name: productLine.name },
      lifeStageIds: ids(lifeStages, 'lifeStageId'),
      bodySizeIds: ids(bodySizes, 'bodySizeId'),
      specificNeedIds: ids(specificNeeds, 'specificNeedId'),
      ingredients: ingredients.map((row) => ({
        ingredientId: row.ingredientId,
        name: ingredientNames.get(row.ingredientId)?.name,
        percentage: row.percentage,
        labelWording: row.labelWording,
      })),
      constituents: constituents
        .map((row) => {
          const { code, name, unit, displayOrder } = constituentInfo.get(row.constituentId);
          return { constituentId: row.constituentId, code, name, unit, displayOrder, amount: row.amount };
        })
        .sort((a, b) => a.displayOrder - b.displayOrder)
        .map(({ displayOrder: _order, ...constituent }) => constituent),
      additives: additives.map((row) => ({
        additiveId: row.additiveId,
        name: additiveNames.get(row.additiveId)?.name,
        euCode: additiveNames.get(row.additiveId)?.euCode ?? null,
        quantity: row.quantity,
        unit: row.unit,
      })),
      packagings: packagings.map(({ id: packagingId, netWeightG, ean }) => ({ id: packagingId, netWeightG, ean })),
      sources: sources.map(({ id: sourceId, sourceType, url, consultedOn, externalId }) => ({
        id: sourceId,
        sourceType,
        url,
        consultedOn,
        externalId,
      })),
      publication: { ready: missing.length === 0, missing },
    };
  }

  /**
   * What prevents the publication of a product (RG-10), read from the database. The brand, the product line and
   * the name are always present (required columns), so they are never missing.
   *
   * @param {number} productId
   * @param {import('sequelize').Transaction} [transaction]
   * @returns {Promise<{ field: string, message: string }[]>} Empty when the product can be published.
   */
  async findPublicationGaps(productId, transaction) {
    const { Product, ProductIngredient, ProductConstituent, Constituent, DataSource, PriceRecord, Packaging } =
      this.#models;
    const byProduct = { where: { productId }, transaction };
    const [product, ingredientCount, declared, mandatory, sourceCount, priceRecordCount] = await Promise.all([
      Product.findByPk(productId, { attributes: ['verificationStatus'], transaction }),
      ProductIngredient.count(byProduct),
      ProductConstituent.findAll({ ...byProduct, attributes: ['constituentId'] }),
      Constituent.findAll({ where: { isMandatory: true }, order: [['displayOrder', 'ASC']], transaction }),
      DataSource.count(byProduct),
      PriceRecord.count({
        include: [{ model: Packaging, as: 'packaging', attributes: [], where: { productId } }],
        transaction,
      }),
    ]);

    const declaredIds = new Set(declared.map((row) => row.constituentId));
    const missing = [];
    if (ingredientCount === 0) {
      missing.push({ field: 'ingredients', message: 'At least one ingredient of the composition is required.' });
    }
    for (const constituent of mandatory.filter((item) => !declaredIds.has(item.id))) {
      missing.push({ field: `constituents.${constituent.code}`, message: `${constituent.name} is required.` });
    }
    if (sourceCount === 0) {
      missing.push({ field: 'sources', message: 'At least one source is required.' });
    }
    if (product.verificationStatus !== 'verified') {
      missing.push({ field: 'verificationStatus', message: 'The data must be verified.' });
    }
    if (priceRecordCount === 0) {
      missing.push({ field: 'priceRecords', message: 'At least one price record is required.' });
    }
    return missing;
  }

  /**
   * Changes the status of a product (US-21). The row of the product is locked until the end of the transaction
   * (`SELECT … FOR UPDATE`): a simultaneous update of the product waits, so the conditions of publication are
   * checked on the data that will really be published. The version increases, so that a form opened before the
   * change can no longer overwrite it (RG-18).
   *
   * @param {number} id
   * @param {'draft' | 'published' | 'archived'} status
   * @param {{ transaction?: import('sequelize').Transaction }} [options] Transaction of the caller (catalogue import).
   * @returns {Promise<object>} The complete product.
   * @throws {NotFoundError}
   * @throws {BusinessRuleError} Conditions of publication not met (422, with the missing items).
   */
  async changeStatus(id, status, { transaction: parent } = {}) {
    const { Product } = this.#models;
    // With the transaction of a caller, the work is a savepoint inside it: cancelled alone if it fails.
    await this.#sequelize.transaction({ transaction: parent }, async (transaction) => {
      const product = await Product.findByPk(id, { attributes: ['id', 'status'], transaction, lock: true });
      if (!product) {
        throw new NotFoundError();
      }
      if (product.status === status) {
        return;
      }
      if (status === 'published') {
        await this.#assertPublishable(id, transaction);
      }
      await Product.update({ status, version: this.#sequelize.literal('version + 1') }, { where: { id }, transaction });
    });
    return this.findById(id, { transaction: parent });
  }

  /**
   * Deletes a product and everything that belongs to it (targets, composition, package sizes, price records,
   * sources: `ON DELETE CASCADE`). A published product must be unpublished or archived first; a product kept by
   * members (favourites, saved comparisons: `ON DELETE RESTRICT`) can only be archived (RG-11).
   *
   * @param {number} id
   * @throws {NotFoundError}
   * @throws {ConflictError} Published (409 `PRODUCT_PUBLISHED`) or used by members (409 `PRODUCT_IN_USE`).
   */
  async delete(id) {
    const { Product } = this.#models;
    try {
      await this.#sequelize.transaction(async (transaction) => {
        const product = await Product.findByPk(id, { attributes: ['id', 'status'], transaction, lock: true });
        if (!product) {
          throw new NotFoundError();
        }
        if (product.status === 'published') {
          throw new ConflictError('Unpublish or archive this product before deleting it.', 'PRODUCT_PUBLISHED');
        }
        await product.destroy({ transaction });
      });
    } catch (error) {
      if (isReferencedRowError(error)) {
        throw new ConflictError(
          'This product is kept by members (favourites or saved comparisons): archive it instead.',
          'PRODUCT_IN_USE',
        );
      }
      throw error;
    }
  }

  /** Refuses the publication when conditions of RG-10 are missing, with the list of what is missing. */
  async #assertPublishable(id, transaction) {
    const missing = await this.findPublicationGaps(id, transaction);
    if (missing.length > 0) {
      throw new BusinessRuleError(
        'This product does not meet the conditions of publication (RG-10).',
        'PUBLICATION_REQUIREMENTS_NOT_MET',
        missing,
      );
    }
  }

  /**
   * Creates a product, always as a draft, with all its parts, in one transaction.
   *
   * @param {object} values Validated product, with its slug.
   * @param {{ transaction?: import('sequelize').Transaction }} [options] Transaction of the caller (catalogue import).
   * @returns {Promise<object>} The complete product.
   */
  async create(values, { transaction: parent } = {}) {
    return this.#write(values, parent, async (transaction) => {
      const product = await this.#models.Product.create(
        { ...pick(values, PRODUCT_COLUMNS), status: 'draft', version: 0 },
        { transaction },
      );
      await this.#writeParts(product.id, values, transaction, []);
      return product.id;
    });
  }

  /**
   * Replaces a complete product, in one transaction, if nobody saved it since it was read (RG-18).
   *
   * The version is checked and increased by the same `UPDATE … WHERE version = ?` statement: when two
   * administrators save at the same time, MySQL lets only one of them change the row; the other one changes
   * nothing and is refused. Reading the version first, then writing, would let both of them pass.
   *
   * @param {number} id
   * @param {object} values Validated product, with its slug and the `version` read.
   * @param {{ transaction?: import('sequelize').Transaction }} [options] Transaction of the caller (catalogue import).
   * @returns {Promise<object>} The complete product, with its new version.
   * @throws {NotFoundError}
   * @throws {ConflictError} Saved by someone else in the meantime (409 `VERSION_CONFLICT`).
   * @throws {BusinessRuleError} The product is published and would no longer meet RG-10 (422).
   */
  async replace(id, values, { transaction: parent } = {}) {
    const { Product, Packaging } = this.#models;
    return this.#write(values, parent, async (transaction) => {
      const [updated] = await Product.update(
        { ...pick(values, PRODUCT_COLUMNS), version: this.#sequelize.literal('version + 1') },
        { where: { id, version: values.version }, transaction },
      );
      if (updated === 0) {
        if (!(await Product.findByPk(id, { attributes: ['id'], transaction }))) {
          throw new NotFoundError();
        }
        throw new ConflictError(
          'This product was modified by another administrator. Reload it before saving again.',
          'VERSION_CONFLICT',
        );
      }
      const existingPackagings = await Packaging.findAll({ where: { productId: id }, transaction });
      await this.#writeParts(id, values, transaction, existingPackagings);
      // A published product must stay publishable: an update that removes a condition of RG-10 is cancelled.
      const { status } = await Product.findByPk(id, { attributes: ['status'], transaction });
      if (status === 'published') {
        await this.#assertPublishable(id, transaction);
      }
      return id;
    });
  }

  /**
   * Runs `work` in a transaction, then reads the saved product. The errors of MySQL are turned into answers of
   * the API: a slug or a barcode already used (409), an item deleted in the meantime (400). With the transaction
   * of a caller (`parent`), the work is a savepoint inside it: cancelled alone if it fails.
   */
  async #write(values, parent, work) {
    try {
      const id = await this.#sequelize.transaction({ transaction: parent }, work);
      return this.findById(id, { transaction: parent });
    } catch (error) {
      if (MISSING_PARENT_CODES.includes(error?.parent?.code)) {
        throw new ValidationError('An item used by this product no longer exists. Reload the form.');
      }
      throw translateProductUniqueError(error, values);
    }
  }

  /**
   * Replaces the parts of a product: targets, composition, constituents, additives, sources. Package sizes are
   * matched by id, so that a kept package size keeps its price records (US-19).
   */
  async #writeParts(productId, values, transaction, existingPackagings) {
    const { ProductLifeStage, ProductBodySize, ProductSpecificNeed, ProductIngredient } = this.#models;
    const { ProductConstituent, ProductAdditive, Packaging, DataSource } = this.#models;
    const options = { transaction };
    const byProduct = { where: { productId }, transaction };

    const replaceAll = async (model, rows) => {
      await model.destroy(byProduct);
      if (rows.length > 0) {
        await model.bulkCreate(rows, options);
      }
    };

    await replaceAll(
      ProductLifeStage,
      values.lifeStageIds.map((lifeStageId) => ({ productId, lifeStageId })),
    );
    await replaceAll(
      ProductBodySize,
      values.bodySizeIds.map((bodySizeId) => ({ productId, bodySizeId })),
    );
    await replaceAll(
      ProductSpecificNeed,
      values.specificNeedIds.map((specificNeedId) => ({ productId, specificNeedId })),
    );
    // The rank on the label is the position in the list.
    await replaceAll(
      ProductIngredient,
      values.ingredients.map((item, index) => ({ productId, labelOrder: index + 1, ...item })),
    );
    await replaceAll(
      ProductConstituent,
      values.constituents.map((item) => ({ productId, ...item })),
    );
    await replaceAll(
      ProductAdditive,
      values.additives.map((item) => ({ productId, ...item })),
    );
    await replaceAll(
      DataSource,
      values.sources.map((item) => ({ productId, ...item })),
    );

    // Package sizes: those sent with an id are updated, the new ones created, the others deleted (with their
    // price records). An id that is not a package size of this product is refused.
    const existingIds = new Set(existingPackagings.map((packaging) => packaging.id));
    const unknown = values.packagings
      .map((packaging, index) => ({ packaging, index }))
      .filter(({ packaging }) => packaging.id !== undefined && !existingIds.has(packaging.id));
    if (unknown.length > 0) {
      throw new ValidationError(
        'Some fields are invalid.',
        unknown.map(({ index }) => ({ field: `packagings.${index}.id`, message: 'Unknown package size.' })),
      );
    }
    const keptIds = values.packagings.filter((packaging) => packaging.id !== undefined).map(({ id }) => id);
    await Packaging.destroy({
      where: { productId, id: { [Op.notIn]: keptIds.length > 0 ? keptIds : [0] } },
      transaction,
    });
    for (const { id, netWeightG, ean = null } of values.packagings) {
      if (id === undefined) {
        await Packaging.create({ productId, netWeightG, ean }, options);
      } else {
        await Packaging.update({ netWeightG, ean }, { where: { id, productId }, transaction });
      }
    }
  }
}

/** Copies the listed keys of an object. */
function pick(object, keys) {
  return Object.fromEntries(keys.filter((key) => object[key] !== undefined).map((key) => [key, object[key]]));
}

/**
 * A slug or a barcode already used: 409 naming the field. For a barcode, MySQL gives the duplicated value
 * (`Duplicate entry '3182550846127' for key …`), which tells which package size of the form is concerned.
 */
function translateProductUniqueError(error, values) {
  const translated = translateUniqueError(error, { uq_product_slug: 'slug', uq_packaging_ean: 'ean' });
  if (translated === error || translated.errors?.[0]?.field !== 'ean') {
    return translated;
  }
  const duplicate = /Duplicate entry '([^']*)'/.exec(error.parent?.sqlMessage ?? '')?.[1];
  const index = values.packagings.findIndex((packaging) => packaging.ean === duplicate);
  return new ConflictError('A package size with this barcode already exists.', 'ALREADY_EXISTS', [
    { field: index === -1 ? 'packagings' : `packagings.${index}.ean`, message: 'Already used.' },
  ]);
}
