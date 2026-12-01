import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConstituentRepository } from '../../src/repositories/ConstituentRepository.js';
import { openDatabases } from './databases.js';

const databases = openDatabases();
const { sequelize, models } = databases;

/** Column types as written by MySQL in DESCRIBE, compared with the types declared by the models. */
function normalizeType(type) {
  return type
    .toUpperCase()
    .replace(/^INTEGER\b/, 'INT')
    .replace(/^TINYINT\(1\)$/, 'BOOLEAN');
}

beforeAll(async () => {
  await sequelize.authenticate();
});

afterAll(async () => {
  await databases.close();
});

describe('MySQL connection (application user)', () => {
  it('connects with the application user, not root', async () => {
    const [[row]] = await sequelize.query('SELECT CURRENT_USER() AS user');

    expect(row.user).toMatch(new RegExp(`^${databases.config.mysql.user}@`));
  });

  it('cannot change the schema (least privilege)', async () => {
    await expect(sequelize.query('CREATE TABLE model_check (id INT)')).rejects.toThrow(/denied/i);
  });
});

describe('Sequelize models', () => {
  const modelList = Object.values(models);

  it('define one model for each table of the schema', async () => {
    const [rows] = await sequelize.query(
      'SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE()',
    );
    const tables = rows.map((row) => row.name).sort();
    const modelTables = modelList.map((model) => model.getTableName()).sort();

    expect(modelTables).toEqual(tables);
    expect(tables).toHaveLength(27);
  });

  it.each(modelList.map((model) => [model.getTableName(), model]))(
    'match the columns of the table %s (names, types, nullability, primary key)',
    async (tableName, model) => {
      const columns = await sequelize.getQueryInterface().describeTable(tableName);

      const expected = Object.fromEntries(
        Object.entries(columns).map(([name, column]) => [
          name,
          { type: normalizeType(column.type), allowNull: column.allowNull, primaryKey: column.primaryKey },
        ]),
      );
      const actual = Object.fromEntries(
        Object.values(model.getAttributes()).map((attribute) => [
          attribute.field,
          {
            type: normalizeType(attribute.type.toSql()),
            allowNull: attribute.primaryKey ? false : attribute.allowNull !== false,
            primaryKey: Boolean(attribute.primaryKey),
          },
        ]),
      );

      expect(actual).toEqual(expected);
    },
  );

  it('read the reference data through a repository', async () => {
    const repository = new ConstituentRepository({ models });

    const constituents = await repository.findAll();

    expect(constituents.map((constituent) => constituent.code).slice(0, 4)).toEqual([
      'protein',
      'fat',
      'fibre',
      'ash',
    ]);
    expect(constituents[0]).toMatchObject({ unit: '%', isMandatory: true, displayOrder: 1 });
  });

  it('write and read a product with its associations, in a transaction that is rolled back', async () => {
    const transaction = await sequelize.transaction();
    try {
      const { Brand, ProductLine, Product, Packaging, PriceRecord, ProductConstituent, Seller } = models;
      const brand = await Brand.create({ name: 'Integration test', slug: 'integration-test' }, { transaction });
      const line = await ProductLine.create(
        { name: 'Test line', slug: 'test-line', brandId: brand.id },
        { transaction },
      );
      const product = await Product.create(
        { name: 'Test product', slug: 'integration-test-product', productLineId: line.id, speciesId: 1, foodTypeId: 1 },
        { transaction },
      );
      await ProductConstituent.create({ productId: product.id, constituentId: 1, amount: 26.5 }, { transaction });
      const packaging = await Packaging.create({ netWeightG: 3000, productId: product.id }, { transaction });
      const seller = await Seller.findOne({ transaction });
      await PriceRecord.create(
        {
          price: 24.99,
          priceType: 'rrp',
          recordedOn: '2026-11-30',
          url: 'https://example.com/product',
          packagingId: packaging.id,
          sellerId: seller.id,
        },
        { transaction },
      );

      const found = await Product.findByPk(product.id, {
        transaction,
        include: [
          { association: 'productLine', include: ['brand'] },
          'constituents',
          { association: 'packagings', include: ['priceRecords'] },
        ],
      });

      expect(found.status).toBe('draft');
      expect(found.verificationStatus).toBe('unverified');
      expect(found.createdAt).toBeInstanceOf(Date);
      expect(found.productLine.brand.name).toBe('Integration test');
      expect(found.constituents[0].ProductConstituent.amount).toBe(26.5);
      expect(found.packagings[0].priceRecords[0].price).toBe(24.99);
    } finally {
      await transaction.rollback();
    }
  });
});
