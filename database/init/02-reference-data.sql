-- =============================================================================
-- comparateur-croquettes — reference data
-- Values required before any product can be entered or imported.
-- Administrators can add more later (US-18); codes and names are unique.
-- Run after 01-schema.sql.
-- =============================================================================

SET NAMES utf8mb4;

INSERT INTO species (name) VALUES ('Chien');

INSERT INTO food_type (name) VALUES ('Croquettes');

INSERT INTO life_stage (name, species_id)
SELECT stage.name, species.species_id
FROM (
  SELECT 'Chiot' AS name UNION ALL
  SELECT 'Adulte' UNION ALL
  SELECT 'Senior'
) AS stage
CROSS JOIN species
WHERE species.name = 'Chien';

INSERT INTO body_size (name, species_id)
SELECT size.name, species.species_id
FROM (
  SELECT 'Très petit' AS name UNION ALL
  SELECT 'Petit' UNION ALL
  SELECT 'Moyen' UNION ALL
  SELECT 'Grand' UNION ALL
  SELECT 'Géant'
) AS size
CROSS JOIN species
WHERE species.name = 'Chien';

INSERT INTO specific_need (name) VALUES
  ('Stérilisé'),
  ('Contrôle du poids'),
  ('Digestion sensible');

-- Analytical constituents. The four mandatory ones are required for
-- publication (RG-10); moisture is only mandatory on a label above 14 %,
-- so it is optional here (RG-07 uses it when declared).
INSERT INTO constituent (code, name, unit, is_mandatory, display_order) VALUES
  ('protein',    'Protéines brutes',         '%',       TRUE,  1),
  ('fat',        'Matières grasses brutes',  '%',       TRUE,  2),
  ('fibre',      'Cellulose brute',          '%',       TRUE,  3),
  ('ash',        'Cendres brutes',           '%',       TRUE,  4),
  ('moisture',   'Humidité',                 '%',       FALSE, 5),
  ('calcium',    'Calcium',                  '%',       FALSE, 6),
  ('phosphorus', 'Phosphore',                '%',       FALSE, 7),
  ('omega_3',    'Acides gras oméga-3',      '%',       FALSE, 8),
  ('omega_6',    'Acides gras oméga-6',      '%',       FALSE, 9),
  ('energy',     'Énergie métabolisable',    'kcal/kg', FALSE, 10);

-- Allowed price sources (RG-04, docs/selection-produits.md).
INSERT INTO seller (name, website_url) VALUES
  ('Truffaut',        'https://www.truffaut.com'),
  ('Maxi Zoo',        'https://www.maxizoo.fr'),
  ('Animalis',        'https://www.animalis.com'),
  ('Zooplus',         'https://www.zooplus.fr'),
  ('Royal Canin',     'https://www.royalcanin.com/fr'),
  ('Josera',          'https://www.josera.fr'),
  ('Edgard & Cooper', 'https://www.edgardcooper.com/fr');
