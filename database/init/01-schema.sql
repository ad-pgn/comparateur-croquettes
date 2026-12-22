-- =============================================================================
-- comparateur-croquettes — physical schema (MySQL 9.7)
-- Source: docs/data-model/data-dictionary.md (logical data model, issue #6)
--
-- 27 tables from the logical data model + the `session` table.
-- The script runs against the current database (selected by the Docker
-- entrypoint, or given on the command line). It drops the tables first, so it
-- can be replayed: development use only, all data is lost.
-- =============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS session;
DROP TABLE IF EXISTS comparison_product;
DROP TABLE IF EXISTS favorite;
DROP TABLE IF EXISTS product_constituent;
DROP TABLE IF EXISTS product_additive;
DROP TABLE IF EXISTS product_ingredient;
DROP TABLE IF EXISTS product_specific_need;
DROP TABLE IF EXISTS product_body_size;
DROP TABLE IF EXISTS product_life_stage;
DROP TABLE IF EXISTS password_reset_token;
DROP TABLE IF EXISTS saved_search;
DROP TABLE IF EXISTS comparison;
DROP TABLE IF EXISTS user_account;
DROP TABLE IF EXISTS data_source;
DROP TABLE IF EXISTS price_record;
DROP TABLE IF EXISTS seller;
DROP TABLE IF EXISTS packaging;
DROP TABLE IF EXISTS product;
DROP TABLE IF EXISTS product_line;
DROP TABLE IF EXISTS brand;
DROP TABLE IF EXISTS constituent;
DROP TABLE IF EXISTS additive;
DROP TABLE IF EXISTS ingredient;
DROP TABLE IF EXISTS specific_need;
DROP TABLE IF EXISTS body_size;
DROP TABLE IF EXISTS life_stage;
DROP TABLE IF EXISTS food_type;
DROP TABLE IF EXISTS species;

SET FOREIGN_KEY_CHECKS = 1;

-- -----------------------------------------------------------------------------
-- 1. Reference data
-- -----------------------------------------------------------------------------

CREATE TABLE species (
  species_id INT NOT NULL AUTO_INCREMENT,
  name       VARCHAR(50) NOT NULL,
  CONSTRAINT pk_species PRIMARY KEY (species_id),
  CONSTRAINT uq_species_name UNIQUE (name)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE food_type (
  food_type_id INT NOT NULL AUTO_INCREMENT,
  name         VARCHAR(50) NOT NULL,
  CONSTRAINT pk_food_type PRIMARY KEY (food_type_id),
  CONSTRAINT uq_food_type_name UNIQUE (name)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE life_stage (
  life_stage_id INT NOT NULL AUTO_INCREMENT,
  name          VARCHAR(50) NOT NULL,
  species_id    INT NOT NULL,
  CONSTRAINT pk_life_stage PRIMARY KEY (life_stage_id),
  CONSTRAINT uq_life_stage_species_name UNIQUE (species_id, name),
  CONSTRAINT fk_life_stage_species FOREIGN KEY (species_id)
    REFERENCES species (species_id) ON DELETE RESTRICT
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE body_size (
  body_size_id INT NOT NULL AUTO_INCREMENT,
  name         VARCHAR(50) NOT NULL,
  species_id   INT NOT NULL,
  CONSTRAINT pk_body_size PRIMARY KEY (body_size_id),
  CONSTRAINT uq_body_size_species_name UNIQUE (species_id, name),
  CONSTRAINT fk_body_size_species FOREIGN KEY (species_id)
    REFERENCES species (species_id) ON DELETE RESTRICT
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE specific_need (
  specific_need_id INT NOT NULL AUTO_INCREMENT,
  name             VARCHAR(100) NOT NULL,
  CONSTRAINT pk_specific_need PRIMARY KEY (specific_need_id),
  CONSTRAINT uq_specific_need_name UNIQUE (name)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------------------
-- 2. Composition
-- -----------------------------------------------------------------------------

CREATE TABLE ingredient (
  ingredient_id INT NOT NULL AUTO_INCREMENT,
  name          VARCHAR(150) NOT NULL,
  CONSTRAINT pk_ingredient PRIMARY KEY (ingredient_id),
  CONSTRAINT uq_ingredient_name UNIQUE (name)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE additive (
  additive_id      INT NOT NULL AUTO_INCREMENT,
  name             VARCHAR(150) NOT NULL,
  eu_code          VARCHAR(20) NULL,
  category         VARCHAR(50) NOT NULL,
  functional_group VARCHAR(100) NULL,
  CONSTRAINT pk_additive PRIMARY KEY (additive_id),
  CONSTRAINT uq_additive_eu_code UNIQUE (eu_code)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE constituent (
  constituent_id INT NOT NULL AUTO_INCREMENT,
  code           VARCHAR(30) NOT NULL,
  name           VARCHAR(100) NOT NULL,
  unit           VARCHAR(20) NOT NULL,
  is_mandatory   BOOLEAN NOT NULL DEFAULT FALSE,
  display_order  SMALLINT NOT NULL,
  CONSTRAINT pk_constituent PRIMARY KEY (constituent_id),
  CONSTRAINT uq_constituent_code UNIQUE (code),
  CONSTRAINT uq_constituent_name UNIQUE (name)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------------------
-- 3. Catalogue
-- -----------------------------------------------------------------------------

CREATE TABLE brand (
  brand_id    INT NOT NULL AUTO_INCREMENT,
  name        VARCHAR(100) NOT NULL,
  slug        VARCHAR(120) NOT NULL,
  website_url VARCHAR(2048) NULL,
  CONSTRAINT pk_brand PRIMARY KEY (brand_id),
  CONSTRAINT uq_brand_name UNIQUE (name),
  CONSTRAINT uq_brand_slug UNIQUE (slug)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE product_line (
  product_line_id INT NOT NULL AUTO_INCREMENT,
  name            VARCHAR(100) NOT NULL,
  slug            VARCHAR(120) NOT NULL,
  brand_id        INT NOT NULL,
  CONSTRAINT pk_product_line PRIMARY KEY (product_line_id),
  CONSTRAINT uq_product_line_brand_name UNIQUE (brand_id, name),
  CONSTRAINT uq_product_line_brand_slug UNIQUE (brand_id, slug),
  CONSTRAINT fk_product_line_brand FOREIGN KEY (brand_id)
    REFERENCES brand (brand_id) ON DELETE RESTRICT
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE product (
  product_id          INT NOT NULL AUTO_INCREMENT,
  name                VARCHAR(200) NOT NULL,
  slug                VARCHAR(220) NOT NULL,
  label_composition   TEXT NULL,
  grain_free          BOOLEAN NOT NULL DEFAULT FALSE,
  status              VARCHAR(20) NOT NULL DEFAULT 'draft',
  verification_status VARCHAR(20) NOT NULL DEFAULT 'unverified',
  created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  version             INT NOT NULL DEFAULT 0,
  product_line_id     INT NOT NULL,
  species_id          INT NOT NULL,
  food_type_id        INT NOT NULL,
  CONSTRAINT pk_product PRIMARY KEY (product_id),
  CONSTRAINT uq_product_slug UNIQUE (slug),
  CONSTRAINT ck_product_status CHECK (status IN ('draft', 'published', 'archived')),
  CONSTRAINT ck_product_verification_status CHECK (verification_status IN ('verified', 'unverified')),
  CONSTRAINT fk_product_product_line FOREIGN KEY (product_line_id)
    REFERENCES product_line (product_line_id) ON DELETE RESTRICT,
  CONSTRAINT fk_product_species FOREIGN KEY (species_id)
    REFERENCES species (species_id) ON DELETE RESTRICT,
  CONSTRAINT fk_product_food_type FOREIGN KEY (food_type_id)
    REFERENCES food_type (food_type_id) ON DELETE RESTRICT,
  INDEX idx_product_status (status)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE packaging (
  packaging_id INT NOT NULL AUTO_INCREMENT,
  net_weight_g INT NOT NULL,
  ean          VARCHAR(14) NULL,
  product_id   INT NOT NULL,
  CONSTRAINT pk_packaging PRIMARY KEY (packaging_id),
  CONSTRAINT uq_packaging_ean UNIQUE (ean),
  CONSTRAINT ck_packaging_net_weight_g CHECK (net_weight_g > 0),
  CONSTRAINT fk_packaging_product FOREIGN KEY (product_id)
    REFERENCES product (product_id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------------------
-- 4. Prices and traceability
-- -----------------------------------------------------------------------------

CREATE TABLE seller (
  seller_id   INT NOT NULL AUTO_INCREMENT,
  name        VARCHAR(100) NOT NULL,
  website_url VARCHAR(2048) NULL,
  CONSTRAINT pk_seller PRIMARY KEY (seller_id),
  CONSTRAINT uq_seller_name UNIQUE (name)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE price_record (
  price_record_id INT NOT NULL AUTO_INCREMENT,
  price           DECIMAL(7,2) NOT NULL,
  price_type      VARCHAR(20) NOT NULL,
  recorded_on     DATE NOT NULL,
  url             VARCHAR(2048) NOT NULL,
  packaging_id    INT NOT NULL,
  seller_id       INT NOT NULL,
  CONSTRAINT pk_price_record PRIMARY KEY (price_record_id),
  CONSTRAINT ck_price_record_price CHECK (price > 0),
  CONSTRAINT ck_price_record_price_type CHECK (price_type IN ('rrp', 'direct', 'retailer')),
  CONSTRAINT fk_price_record_packaging FOREIGN KEY (packaging_id)
    REFERENCES packaging (packaging_id) ON DELETE CASCADE,
  CONSTRAINT fk_price_record_seller FOREIGN KEY (seller_id)
    REFERENCES seller (seller_id) ON DELETE RESTRICT,
  INDEX idx_price_record_packaging_recorded_on (packaging_id, recorded_on)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE data_source (
  data_source_id INT NOT NULL AUTO_INCREMENT,
  source_type    VARCHAR(30) NOT NULL,
  url            VARCHAR(2048) NULL,
  consulted_on   DATE NOT NULL,
  external_id    VARCHAR(100) NULL,
  product_id     INT NOT NULL,
  CONSTRAINT pk_data_source PRIMARY KEY (data_source_id),
  CONSTRAINT ck_data_source_source_type
    CHECK (source_type IN ('manufacturer_website', 'label', 'open_pet_food_facts')),
  CONSTRAINT fk_data_source_product FOREIGN KEY (product_id)
    REFERENCES product (product_id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------------------
-- 5. Users
-- -----------------------------------------------------------------------------

CREATE TABLE user_account (
  user_account_id     INT NOT NULL AUTO_INCREMENT,
  email               VARCHAR(254) NOT NULL,
  password_hash       VARCHAR(255) NOT NULL,
  role                VARCHAR(20) NOT NULL DEFAULT 'member',
  privacy_accepted_at DATETIME NOT NULL,
  -- Last successful login (or the registration): a member account without login for 3 years is deleted (issue #134).
  last_login_at       DATETIME NULL,
  created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT pk_user_account PRIMARY KEY (user_account_id),
  CONSTRAINT uq_user_account_email UNIQUE (email),
  CONSTRAINT ck_user_account_role CHECK (role IN ('member', 'admin'))
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE comparison (
  comparison_id   INT NOT NULL AUTO_INCREMENT,
  name            VARCHAR(100) NOT NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  user_account_id INT NOT NULL,
  CONSTRAINT pk_comparison PRIMARY KEY (comparison_id),
  CONSTRAINT fk_comparison_user_account FOREIGN KEY (user_account_id)
    REFERENCES user_account (user_account_id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

-- Saved search (US-C1): the criteria of GET /api/products (search, filters,
-- exclusions, sort), checked by the API before saving; never the results.
CREATE TABLE saved_search (
  saved_search_id INT NOT NULL AUTO_INCREMENT,
  name            VARCHAR(100) NOT NULL,
  criteria        JSON NOT NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  user_account_id INT NOT NULL,
  CONSTRAINT pk_saved_search PRIMARY KEY (saved_search_id),
  CONSTRAINT fk_saved_search_user_account FOREIGN KEY (user_account_id)
    REFERENCES user_account (user_account_id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE password_reset_token (
  password_reset_token_id INT NOT NULL AUTO_INCREMENT,
  token_hash              CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  expires_at              DATETIME NOT NULL,
  used_at                 DATETIME NULL,
  created_at              DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  user_account_id         INT NOT NULL,
  CONSTRAINT pk_password_reset_token PRIMARY KEY (password_reset_token_id),
  CONSTRAINT uq_password_reset_token_token_hash UNIQUE (token_hash),
  CONSTRAINT fk_password_reset_token_user_account FOREIGN KEY (user_account_id)
    REFERENCES user_account (user_account_id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------------------
-- 6. Join tables (many-to-many associations)
-- -----------------------------------------------------------------------------

CREATE TABLE product_life_stage (
  product_id    INT NOT NULL,
  life_stage_id INT NOT NULL,
  CONSTRAINT pk_product_life_stage PRIMARY KEY (product_id, life_stage_id),
  CONSTRAINT fk_product_life_stage_product FOREIGN KEY (product_id)
    REFERENCES product (product_id) ON DELETE CASCADE,
  CONSTRAINT fk_product_life_stage_life_stage FOREIGN KEY (life_stage_id)
    REFERENCES life_stage (life_stage_id) ON DELETE RESTRICT
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE product_body_size (
  product_id   INT NOT NULL,
  body_size_id INT NOT NULL,
  CONSTRAINT pk_product_body_size PRIMARY KEY (product_id, body_size_id),
  CONSTRAINT fk_product_body_size_product FOREIGN KEY (product_id)
    REFERENCES product (product_id) ON DELETE CASCADE,
  CONSTRAINT fk_product_body_size_body_size FOREIGN KEY (body_size_id)
    REFERENCES body_size (body_size_id) ON DELETE RESTRICT
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE product_specific_need (
  product_id       INT NOT NULL,
  specific_need_id INT NOT NULL,
  CONSTRAINT pk_product_specific_need PRIMARY KEY (product_id, specific_need_id),
  CONSTRAINT fk_product_specific_need_product FOREIGN KEY (product_id)
    REFERENCES product (product_id) ON DELETE CASCADE,
  CONSTRAINT fk_product_specific_need_specific_need FOREIGN KEY (specific_need_id)
    REFERENCES specific_need (specific_need_id) ON DELETE RESTRICT
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE product_ingredient (
  product_id    INT NOT NULL,
  ingredient_id INT NOT NULL,
  label_order   SMALLINT NOT NULL,
  percentage    DECIMAL(5,2) NULL,
  label_wording VARCHAR(255) NULL,
  CONSTRAINT pk_product_ingredient PRIMARY KEY (product_id, ingredient_id),
  CONSTRAINT uq_product_ingredient_product_label_order UNIQUE (product_id, label_order),
  CONSTRAINT ck_product_ingredient_label_order CHECK (label_order >= 1),
  CONSTRAINT ck_product_ingredient_percentage CHECK (percentage BETWEEN 0 AND 100),
  CONSTRAINT fk_product_ingredient_product FOREIGN KEY (product_id)
    REFERENCES product (product_id) ON DELETE CASCADE,
  CONSTRAINT fk_product_ingredient_ingredient FOREIGN KEY (ingredient_id)
    REFERENCES ingredient (ingredient_id) ON DELETE RESTRICT
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE product_additive (
  product_id  INT NOT NULL,
  additive_id INT NOT NULL,
  quantity    DECIMAL(10,3) NULL,
  unit        VARCHAR(20) NULL,
  CONSTRAINT pk_product_additive PRIMARY KEY (product_id, additive_id),
  CONSTRAINT ck_product_additive_quantity CHECK (quantity >= 0),
  CONSTRAINT fk_product_additive_product FOREIGN KEY (product_id)
    REFERENCES product (product_id) ON DELETE CASCADE,
  CONSTRAINT fk_product_additive_additive FOREIGN KEY (additive_id)
    REFERENCES additive (additive_id) ON DELETE RESTRICT
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE product_constituent (
  product_id     INT NOT NULL,
  constituent_id INT NOT NULL,
  amount         DECIMAL(10,3) NOT NULL,
  CONSTRAINT pk_product_constituent PRIMARY KEY (product_id, constituent_id),
  CONSTRAINT ck_product_constituent_amount CHECK (amount >= 0),
  CONSTRAINT fk_product_constituent_product FOREIGN KEY (product_id)
    REFERENCES product (product_id) ON DELETE CASCADE,
  CONSTRAINT fk_product_constituent_constituent FOREIGN KEY (constituent_id)
    REFERENCES constituent (constituent_id) ON DELETE RESTRICT,
  INDEX idx_product_constituent_constituent_amount (constituent_id, amount)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE favorite (
  user_account_id INT NOT NULL,
  product_id      INT NOT NULL,
  added_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT pk_favorite PRIMARY KEY (user_account_id, product_id),
  CONSTRAINT fk_favorite_user_account FOREIGN KEY (user_account_id)
    REFERENCES user_account (user_account_id) ON DELETE CASCADE,
  CONSTRAINT fk_favorite_product FOREIGN KEY (product_id)
    REFERENCES product (product_id) ON DELETE RESTRICT
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE comparison_product (
  comparison_id INT NOT NULL,
  product_id    INT NOT NULL,
  display_order SMALLINT NOT NULL,
  CONSTRAINT pk_comparison_product PRIMARY KEY (comparison_id, product_id),
  CONSTRAINT ck_comparison_product_display_order CHECK (display_order BETWEEN 1 AND 4),
  CONSTRAINT fk_comparison_product_comparison FOREIGN KEY (comparison_id)
    REFERENCES comparison (comparison_id) ON DELETE CASCADE,
  CONSTRAINT fk_comparison_product_product FOREIGN KEY (product_id)
    REFERENCES product (product_id) ON DELETE RESTRICT
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

-- -----------------------------------------------------------------------------
-- 7. Authentication sessions (not part of the conceptual model)
-- Created here because the application user cannot create tables (least
-- privilege). user_account_id lets the API revoke every session of an account
-- (password reset, account deletion); it is NULL for an anonymous session.
-- session_id and token_hash use a binary collation: these random values are
-- case-sensitive, a case-insensitive comparison would weaken them.
-- -----------------------------------------------------------------------------

CREATE TABLE session (
  session_id      VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  data            TEXT NOT NULL,
  expires_at      DATETIME NOT NULL,
  user_account_id INT NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT pk_session PRIMARY KEY (session_id),
  CONSTRAINT fk_session_user_account FOREIGN KEY (user_account_id)
    REFERENCES user_account (user_account_id) ON DELETE CASCADE,
  INDEX idx_session_expires_at (expires_at)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;
