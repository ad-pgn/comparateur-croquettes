-- Constraint checks for the physical schema (database/init). Run with run-schema-checks.sh.
-- Each statement marked "must fail" is expected to raise an error.

SET NAMES utf8mb4;

-- Test data
INSERT INTO brand (name, slug) VALUES ('Marque Test', 'marque-test');
INSERT INTO product_line (name, slug, brand_id) VALUES ('Gamme Test', 'gamme-test', 1);
INSERT INTO product (name, slug, product_line_id, species_id, food_type_id)
VALUES ('Produit Test', 'produit-test', 1, 1, 1);
INSERT INTO packaging (net_weight_g, product_id) VALUES (3000, 1);
INSERT INTO price_record (price, price_type, recorded_on, url, packaging_id, seller_id)
VALUES (19.99, 'retailer', '2026-11-30', 'https://www.truffaut.com/test', 1, 1);
INSERT INTO product_constituent (product_id, constituent_id, amount) VALUES (1, 1, 25.5);
INSERT INTO user_account (email, password_hash, privacy_accepted_at)
VALUES ('membre@example.test', 'hash', NOW());
INSERT INTO favorite (user_account_id, product_id) VALUES (1, 1);
INSERT INTO saved_search (name, criteria, user_account_id) VALUES ('Recherche', '{"q": "saumon"}', 1);

-- Defaults
SELECT status, verification_status, version, grain_free,
       created_at IS NOT NULL AS has_created_at
FROM product;

-- must fail: CHECK status
INSERT INTO product (name, slug, status, product_line_id, species_id, food_type_id)
VALUES ('P2', 'p2', 'deleted', 1, 1, 1);
-- must fail: CHECK net weight
INSERT INTO packaging (net_weight_g, product_id) VALUES (0, 1);
-- must fail: CHECK price type
INSERT INTO price_record (price, price_type, recorded_on, url, packaging_id, seller_id)
VALUES (10, 'promo', '2026-11-30', 'https://x.test', 1, 1);
-- must fail: CHECK display order
INSERT INTO comparison (name, user_account_id) VALUES ('Comparaison', 1);
INSERT INTO comparison_product (comparison_id, product_id, display_order) VALUES (1, 1, 5);
-- must fail: criteria of a saved search that are not JSON (US-C1)
INSERT INTO saved_search (name, criteria, user_account_id) VALUES ('Recherche', 'q=saumon', 1);
-- must fail: duplicate favourite (RG-16)
INSERT INTO favorite (user_account_id, product_id) VALUES (1, 1);
-- must fail: duplicate email, different case
INSERT INTO user_account (email, password_hash, privacy_accepted_at)
VALUES ('MEMBRE@example.test', 'hash', NOW());
-- must fail: delete a brand in use (RESTRICT)
DELETE FROM brand WHERE brand_id = 1;
-- must fail: delete a product in a member's favourites (RESTRICT, RG-11)
DELETE FROM product WHERE product_id = 1;
-- must fail: duplicate line name within the brand, accent difference only
INSERT INTO product_line (name, slug, brand_id) VALUES ('Gammé Test', 'gamme-test-2', 1);

-- Accent-insensitive search
SELECT name FROM constituent WHERE name = 'proteines brutes';

-- Case-sensitive session id
INSERT INTO session (session_id, data, expires_at) VALUES ('AbC', '{}', NOW());
INSERT INTO session (session_id, data, expires_at) VALUES ('abc', '{}', NOW());
SELECT COUNT(*) AS sessions_with_distinct_case FROM session;

-- CASCADE: account deletion removes favourites, comparisons and saved searches (RG-17)
DELETE FROM user_account WHERE user_account_id = 1;
SELECT (SELECT COUNT(*) FROM favorite) AS favorites, (SELECT COUNT(*) FROM comparison) AS comparisons,
       (SELECT COUNT(*) FROM saved_search) AS saved_searches;

-- CASCADE: product deletion removes packaging and price records
DELETE FROM product WHERE product_id = 1;
SELECT (SELECT COUNT(*) FROM packaging) AS packagings, (SELECT COUNT(*) FROM price_record) AS price_records,
       (SELECT COUNT(*) FROM product_constituent) AS constituents;

-- Table count
SELECT COUNT(*) AS table_count FROM information_schema.tables WHERE table_schema = DATABASE();
