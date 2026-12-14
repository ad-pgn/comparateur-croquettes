import { extremes } from '../calculators/comparison.js';
import { dryMatterValues } from '../calculators/nutrition.js';
import { isOutdated, pricePerKg, todayInFrance } from '../calculators/prices.js';
import { NotFoundError } from '../errors/AppError.js';

/** Words of a search: at most 10, so a long text cannot make a heavy query. */
const MAX_WORDS = 10;

/** Slug of a product: lower-case letters and digits separated by hyphens (see the product schemas). */
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * Products of the public pages (milestone M5). Only published products are shown (RG-09); the prices are the
 * current ones, with their calculated values (RG-05, RG-06).
 */
export class PublicProductService {
  /** @type {import('../repositories/PublicProductRepository.js').PublicProductRepository} */
  #products;

  /** @type {Pick<import('../repositories/PriceRecordRepository.js').PriceRecordRepository, 'findLatestOfProduct' | 'findLatestOfProducts' | 'findAllOfProduct'>} */
  #prices;

  /** @type {() => Date} */
  #now;

  /**
   * @param {object} deps
   * @param {import('../repositories/PublicProductRepository.js').PublicProductRepository} deps.publicProductRepository
   * @param {Pick<import('../repositories/PriceRecordRepository.js').PriceRecordRepository, 'findLatestOfProduct' | 'findLatestOfProducts' | 'findAllOfProduct'>} deps.priceRecordRepository
   * @param {() => Date} [deps.now] Current time (tests).
   */
  constructor({ publicProductRepository, priceRecordRepository, now = () => new Date() }) {
    this.#products = publicProductRepository;
    this.#prices = priceRecordRepository;
    this.#now = now;
  }

  /**
   * Search of the published products (US-01), filtered (US-02), sorted (US-04) and paginated. Each card gives the lowest current price
   * per kg of the product, with the seller and the date of that price (RG-05, RG-06).
   *
   * @param {object} query Validated query (`productSearchSchema`).
   * @param {string} [query.q]
   * @param {string} query.sort
   * @param {number} query.page
   * @param {number} query.pageSize
   * @returns {Promise<import('../repositories/pagination.js').Page<object>>}
   */
  async search({ q, sort, page, pageSize, ...filters }) {
    const words = (q ?? '').split(/\s+/).filter(Boolean).slice(0, MAX_WORDS);
    const { ids, meta } = await this.#products.searchPublished({ words, filters, sort, page, pageSize });
    return { items: await this.cards(ids), meta };
  }

  /**
   * Result cards of published products (search US-01, favourites US-11): names, targets, and the lowest current
   * price per kg with its seller and its date (RG-05, RG-06).
   *
   * @param {number[]} ids
   * @returns {Promise<object[]>} Only the published ones, in the order of `ids`.
   */
  async cards(ids) {
    const [cards, records] = await Promise.all([this.#products.findCards(ids), this.#prices.findLatestOfProducts(ids)]);

    const today = todayInFrance(this.#now());
    return cards.map((card) => {
      const prices = records
        .filter((record) => record.productId === card.id)
        .map(({ seller, price, recordedOn, netWeightG }) => ({
          pricePerKg: pricePerKg(price, netWeightG),
          price,
          netWeightG,
          seller: { name: seller.name },
          recordedOn,
          isOutdated: isOutdated(recordedOn, today),
        }))
        // The cheapest per kg; for the same price per kg, the most recent record.
        .sort((a, b) => a.pricePerKg - b.pricePerKg || b.recordedOn.localeCompare(a.recordedOn));
      return { ...card, bestPrice: prices[0] ?? null };
    });
  }

  /**
   * Page of a published product (US-05): the constituents with their values on dry matter (RG-07, US-08), every
   * package size with its current prices, cheapest per kg first, and its price history (US-C3): every record,
   * oldest first.
   *
   * @param {string} slug
   * @throws {NotFoundError} Unknown slug, or product not published: the same answer, so a draft cannot be detected.
   */
  async get(slug) {
    const product = SLUG.test(slug) && slug.length <= 220 ? await this.#products.findPublishedBySlug(slug) : null;
    if (!product) {
      throw new NotFoundError('This product does not exist or is not published.');
    }

    const today = todayInFrance(this.#now());
    const [records, history] = await Promise.all([
      this.#prices.findLatestOfProduct(product.id),
      this.#prices.findAllOfProduct(product.id),
    ]);
    const packagings = product.packagings.map(({ id, netWeightG, ean }) => ({
      netWeightG,
      ean,
      prices: records
        .filter((record) => record.packagingId === id)
        .map(({ seller, price, priceType, recordedOn, url }) => ({
          seller,
          price,
          priceType,
          recordedOn,
          url,
          pricePerKg: pricePerKg(price, netWeightG),
          isOutdated: isOutdated(recordedOn, today),
        }))
        .sort((a, b) => a.pricePerKg - b.pricePerKg || a.seller.name.localeCompare(b.seller.name, 'fr')),
      history: history
        .filter((record) => record.packagingId === id)
        .map(({ seller, price, priceType, recordedOn }) => ({
          recordedOn,
          seller: { id: seller.id, name: seller.name },
          price,
          priceType,
          pricePerKg: pricePerKg(price, netWeightG),
        })),
    }));
    // The display order of the constituents is only used to sort them. Values on dry matter: RG-07 (US-08).
    const dryMatter = dryMatterValues(product.constituents);
    const constituents = product.constituents.map(({ displayOrder: _displayOrder, ...item }) => ({
      ...item,
      dryMatterAmount: dryMatter.get(item.code),
    }));
    return { ...product, constituents, packagings };
  }

  /**
   * Comparison of 2 to 4 published products (US-07): the criteria of each product side by side, and the highest and
   * lowest value of each row of numbers (RG-12). The values are those declared on the label (as fed), and on dry
   * matter when the moisture is declared (RG-07, US-08), each with its own marks.
   *
   * A product that is not, or no longer, published is not an error: its id is returned in `unavailableIds`, so that
   * a selection kept in the browser still shows the other products.
   *
   * @param {number[]} ids Validated: 2 to 4 different ids, in the order of the comparison.
   */
  async compare(ids) {
    const products = await this.#products.findPublishedByIds(ids);
    const records = await this.#prices.findLatestOfProducts(products.map((product) => product.id));
    const today = todayInFrance(this.#now());

    const items = products.map((product) => {
      const prices = records
        .filter((record) => record.productId === product.id)
        .map(({ seller, price, recordedOn, netWeightG }) => ({
          pricePerKg: pricePerKg(price, netWeightG),
          price,
          netWeightG,
          seller: { name: seller.name },
          recordedOn,
          isOutdated: isOutdated(recordedOn, today),
        }))
        .sort((a, b) => a.pricePerKg - b.pricePerKg || b.recordedOn.localeCompare(a.recordedOn));
      const groups = new Set(product.additives.map((additive) => additive.functionalGroup));
      const consulted = product.sources.map((source) => source.consultedOn).sort();
      const dryMatterByCode = dryMatterValues(product.constituents);
      return {
        id: product.id,
        slug: product.slug,
        name: product.name,
        brand: { name: product.brand.name, slug: product.brand.slug },
        productLine: product.productLine,
        lifeStages: product.lifeStages,
        bodySizes: product.bodySizes,
        specificNeeds: product.specificNeeds,
        grainFree: product.grainFree,
        hasColorants: groups.has('colorants'),
        hasPreservatives: groups.has('conservateurs'),
        firstIngredients: product.ingredients.slice(0, 3).map((item) => item.labelWording || item.name),
        constituents: Object.fromEntries(
          product.constituents.map((item) => {
            const dryMatter = dryMatterByCode.get(item.code);
            return [
              item.code,
              {
                amount: item.amount,
                mark: null,
                dryMatter: dryMatter === null ? null : { amount: dryMatter, mark: null },
              },
            ];
          }),
        ),
        bestPrice: prices[0] ? { ...prices[0], mark: null } : null,
        verificationStatus: product.verificationStatus,
        consultedOn: consulted.at(-1) ?? null,
      };
    });

    // Rows of constituents: those declared by at least one product, in their display order.
    const rows = new Map();
    for (const item of products.flatMap((product) => product.constituents)) {
      rows.set(item.code, { code: item.code, name: item.name, unit: item.unit, displayOrder: item.displayOrder });
    }
    const constituents = [...rows.values()].sort((a, b) => a.displayOrder - b.displayOrder);
    for (const { code } of constituents) {
      const marks = extremes(items.map((item) => item.constituents[code]?.amount));
      // On dry matter, the products without a declared moisture are left out of the row (RG-07).
      const dryMarks = extremes(items.map((item) => item.constituents[code]?.dryMatter?.amount));
      items.forEach((item, index) => {
        const value = item.constituents[code];
        if (value) {
          value.mark = marks[index];
          if (value.dryMatter) {
            value.dryMatter.mark = dryMarks[index];
          }
        }
      });
    }
    const priceMarks = extremes(items.map((item) => item.bestPrice?.pricePerKg));
    items.forEach((item, index) => {
      if (item.bestPrice) {
        item.bestPrice.mark = priceMarks[index];
      }
    });

    const found = new Set(items.map((item) => item.id));
    return {
      products: items,
      constituents: constituents.map(({ displayOrder: _displayOrder, ...row }) => row),
      unavailableIds: ids.filter((id) => !found.has(id)),
    };
  }
}
