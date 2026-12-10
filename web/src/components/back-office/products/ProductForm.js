'use client';

import { ArrowDown, ArrowUp, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import Button from '@/components/ui/Button/Button';
import Checkbox from '@/components/ui/Checkbox/Checkbox';
import Select from '@/components/ui/Select/Select';
import TextArea from '@/components/ui/TextArea/TextArea';
import TextField from '@/components/ui/TextField/TextField';
import {
  fieldId,
  moveRow,
  newAdditiveRow,
  newIngredientRow,
  newPackagingRow,
  newSourceRow,
  productLinesOf,
  proposedSlug,
} from '@/lib/product-form';
import { SOURCE_TYPES } from '@/lib/products';
import styles from './Products.module.scss';

/** Choices of a drop-down list, from items `{ id, name }`. */
const choices = (items) => items.map((item) => ({ value: String(item.id), label: item.name }));

/**
 * Sections of the product form (screen E8): identification, targets, composition, analytical constituents,
 * additives, package sizes and sources. The state is held by `ProductEditor`; this component shows it and reports
 * every change.
 *
 * Lists of rows (ingredients, additives…): each row is a named group (« Ingrédient 2 »); after adding, moving or
 * removing a row, the focus goes to the place where the work goes on, so keyboard users do not lose their way.
 *
 * @param {object} props
 * @param {string} props.id Id of the `<form>`, for the buttons placed outside it.
 * @param {object} props.form
 * @param {(update: (form: object) => object) => void} props.onChange
 * @param {Record<string, string>} props.errors French message by field path.
 * @param {(path: string) => void} props.onFieldEdited Removes the message of a field once it is changed.
 * @param {object} props.options Choices of the form.
 * @param {(event: import('react').FormEvent) => void} props.onSubmit
 * @param {boolean} [props.verificationLocked] Product created from an import: it is saved unverified (RG-19).
 */
export default function ProductForm({
  id,
  form,
  onChange,
  errors,
  onFieldEdited,
  options,
  onSubmit,
  verificationLocked = false,
}) {
  const pendingFocus = useRef(null);
  const announcer = useRef(null);

  // Moves the focus once the rows are rendered (after an addition, a move or a removal).
  useEffect(() => {
    if (pendingFocus.current) {
      document.getElementById(pendingFocus.current)?.focus();
      pendingFocus.current = null;
    }
  });

  const announce = (message) => {
    if (announcer.current) {
      announcer.current.textContent = message;
    }
  };

  /** Changes one field of the form, with the rules between fields (annotations 4 and 5 of E8). */
  const setField = (name, value) => {
    onFieldEdited(name);
    onChange((current) => {
      const next = { ...current, [name]: value };
      if (name === 'brandId' && !productLinesOf(next, options).some((line) => String(line.id) === next.productLineId)) {
        next.productLineId = '';
      }
      if (name === 'slug') {
        next.slugEdited = value.trim() !== '';
      }
      if (!next.slugEdited && (name === 'name' || name === 'brandId' || (name === 'slug' && value.trim() === ''))) {
        next.slug = proposedSlug(next, options);
      }
      return next;
    });
  };

  const toggleId = (list, itemId, checked) =>
    onChange((current) => ({
      ...current,
      [list]: checked ? [...current[list], itemId] : current[list].filter((value) => value !== itemId),
    }));

  /** Changes a field of a row. */
  const setRowField = (list, index, name, value) => {
    onFieldEdited(`${list}.${index}.${name}`);
    onChange((current) => ({
      ...current,
      [list]: current[list].map((row, rowIndex) => (rowIndex === index ? { ...row, [name]: value } : row)),
    }));
  };

  const addRow = (list, makeRow, firstField) => {
    pendingFocus.current = fieldId(`${list}.${form[list].length}.${firstField}`);
    onChange((current) => ({ ...current, [list]: [...current[list], makeRow()] }));
  };

  const removeRow = (list, index, label, addButtonId) => {
    pendingFocus.current = addButtonId;
    announce(`${label} ${index + 1} retiré.`);
    onChange((current) => ({ ...current, [list]: current[list].filter((_, rowIndex) => rowIndex !== index) }));
  };

  const moveIngredient = (index, direction) => {
    const row = form.ingredients[index];
    const target = index + direction;
    // The button may no longer exist at the ends of the list: the focus goes to the other one.
    const edge = target === 0 || target === form.ingredients.length - 1;
    const buttonDirection = edge ? (direction < 0 ? 'down' : 'up') : direction < 0 ? 'up' : 'down';
    pendingFocus.current = `move-${buttonDirection}-${row.key}`;
    announce(`Ingrédient déplacé au rang ${target + 1}.`);
    onChange((current) => ({ ...current, ingredients: moveRow(current.ingredients, index, direction) }));
  };

  const rowError = (path) => errors[path];
  const lines = productLinesOf(form, options);

  return (
    <form id={id} className={styles.form} onSubmit={onSubmit} noValidate>
      <p className={styles.note}>* champ obligatoire pour enregistrer ; un brouillon peut être incomplet.</p>
      <p ref={announcer} className="visually-hidden" aria-live="polite" />

      <section className={styles.card} aria-labelledby="section-identification">
        <h2 id="section-identification">1. Identification</h2>
        <div className={styles.grid}>
          <Select
            id={fieldId('brandId')}
            label="Marque *"
            placeholder="Choisir une marque"
            options={choices(options.brands)}
            value={form.brandId}
            error={errors.brandId}
            onChange={(event) => setField('brandId', event.target.value)}
          />
          <Select
            id={fieldId('productLineId')}
            label="Gamme *"
            placeholder={form.brandId ? 'Choisir une gamme' : 'Choisir d’abord une marque'}
            options={choices(lines)}
            value={form.productLineId}
            error={errors.productLineId}
            help={form.brandId && lines.length === 0 ? 'Cette marque n’a pas encore de gamme.' : undefined}
            onChange={(event) => setField('productLineId', event.target.value)}
          />
          <Select
            id={fieldId('speciesId')}
            label="Espèce *"
            placeholder="Choisir"
            options={choices(options.species)}
            value={form.speciesId}
            error={errors.speciesId}
            onChange={(event) => setField('speciesId', event.target.value)}
          />
          <Select
            id={fieldId('foodTypeId')}
            label="Type d’aliment *"
            placeholder="Choisir"
            options={choices(options.foodTypes)}
            value={form.foodTypeId}
            error={errors.foodTypeId}
            onChange={(event) => setField('foodTypeId', event.target.value)}
          />
          <TextField
            id={fieldId('name')}
            label="Nom du produit *"
            maxLength={200}
            autoComplete="off"
            value={form.name}
            error={errors.name}
            onChange={(event) => setField('name', event.target.value)}
          />
          <TextField
            id={fieldId('slug')}
            label="Slug"
            maxLength={220}
            autoComplete="off"
            value={form.slug}
            error={errors.slug}
            help="Adresse de la fiche publique. Proposé à partir de la marque et du nom, modifiable."
            onChange={(event) => setField('slug', event.target.value)}
          />
        </div>
        <Checkbox
          id={fieldId('grainFree')}
          label="Sans céréales (déclaré par le fabricant)"
          checked={form.grainFree}
          onChange={(event) => setField('grainFree', event.target.checked)}
        />
      </section>

      <section className={styles.card} aria-labelledby="section-cibles">
        <h2 id="section-cibles">2. Cibles</h2>
        <div className={styles.columns}>
          {[
            ['lifeStageIds', 'Stades de vie', options.lifeStages],
            ['bodySizeIds', 'Gabarits', options.bodySizes],
            ['specificNeedIds', 'Besoins spécifiques', options.specificNeeds],
          ].map(([list, legend, items]) => (
            <fieldset key={list} className={styles.fieldset}>
              <legend>{legend}</legend>
              {items.map((item) => (
                <Checkbox
                  key={item.id}
                  id={fieldId(`${list}.${item.id}`)}
                  label={item.name}
                  checked={form[list].includes(item.id)}
                  onChange={(event) => toggleId(list, item.id, event.target.checked)}
                />
              ))}
            </fieldset>
          ))}
        </div>
      </section>

      <section className={styles.card} aria-labelledby="section-composition">
        <h2 id="section-composition">3. Composition</h2>
        <TextArea
          id={fieldId('labelComposition')}
          label="Composition (texte de l’étiquette)"
          rows={5}
          maxLength={10000}
          value={form.labelComposition}
          onChange={(event) => setField('labelComposition', event.target.value)}
        />
        <h3>Ingrédients, dans l’ordre de l’étiquette</h3>
        <ol className={styles.rows}>
          {form.ingredients.map((row, index) => (
            <li
              key={row.key}
              className={`${styles.row} ${styles.ingredient}`}
              role="group"
              aria-label={`Ingrédient ${index + 1}`}
            >
              <span className={styles.rank} aria-hidden="true">
                {index + 1}
              </span>
              <Select
                id={fieldId(`ingredients.${index}.ingredientId`)}
                label="Ingrédient *"
                placeholder="Choisir"
                options={choices(options.ingredients)}
                value={row.ingredientId}
                error={rowError(`ingredients.${index}.ingredientId`)}
                onChange={(event) => setRowField('ingredients', index, 'ingredientId', event.target.value)}
              />
              <TextField
                id={fieldId(`ingredients.${index}.percentage`)}
                label="%"
                inputMode="decimal"
                autoComplete="off"
                value={row.percentage}
                error={rowError(`ingredients.${index}.percentage`)}
                onChange={(event) => setRowField('ingredients', index, 'percentage', event.target.value)}
              />
              <TextField
                id={fieldId(`ingredients.${index}.labelWording`)}
                label="Libellé sur l’étiquette"
                maxLength={255}
                autoComplete="off"
                value={row.labelWording}
                onChange={(event) => setRowField('ingredients', index, 'labelWording', event.target.value)}
              />
              <div className={styles.rowActions}>
                {index > 0 && (
                  <button
                    type="button"
                    id={`move-up-${row.key}`}
                    className={styles.iconButton}
                    aria-label={`Monter l’ingrédient ${index + 1}`}
                    onClick={() => moveIngredient(index, -1)}
                  >
                    <ArrowUp aria-hidden="true" />
                  </button>
                )}
                {index < form.ingredients.length - 1 && (
                  <button
                    type="button"
                    id={`move-down-${row.key}`}
                    className={styles.iconButton}
                    aria-label={`Descendre l’ingrédient ${index + 1}`}
                    onClick={() => moveIngredient(index, 1)}
                  >
                    <ArrowDown aria-hidden="true" />
                  </button>
                )}
                <RemoveButton
                  label={`Retirer l’ingrédient ${index + 1}`}
                  onClick={() => removeRow('ingredients', index, 'Ingrédient', 'add-ingredient')}
                />
              </div>
            </li>
          ))}
        </ol>
        <AddButton id="add-ingredient" onClick={() => addRow('ingredients', newIngredientRow, 'ingredientId')}>
          Ajouter un ingrédient
        </AddButton>
      </section>

      <section className={styles.card} aria-labelledby="section-constituants">
        <h2 id="section-constituants">4. Constituants analytiques</h2>
        <p className={styles.note}>Valeurs déclarées sur l’étiquette ; laissez vide un constituant non déclaré.</p>
        <div className={styles.constituents}>
          {options.constituents.map((constituent) => (
            <TextField
              key={constituent.id}
              id={fieldId(`constituents.${constituent.id}`)}
              label={constituent.isMandatory ? `${constituent.name} (obligatoire pour publier)` : constituent.name}
              inputMode="decimal"
              autoComplete="off"
              value={form.constituents[constituent.id] ?? ''}
              error={errors[`constituents.${constituent.id}`]}
              action={<span className={styles.unit}>{constituent.unit}</span>}
              onChange={(event) => {
                onFieldEdited(`constituents.${constituent.id}`);
                const { value } = event.target;
                onChange((current) => ({
                  ...current,
                  constituents: { ...current.constituents, [constituent.id]: value },
                }));
              }}
            />
          ))}
        </div>
      </section>

      <section className={styles.card} aria-labelledby="section-additifs">
        <h2 id="section-additifs">5. Additifs</h2>
        <ol className={styles.rows}>
          {form.additives.map((row, index) => (
            <li
              key={row.key}
              className={`${styles.row} ${styles.additive}`}
              role="group"
              aria-label={`Additif ${index + 1}`}
            >
              <Select
                id={fieldId(`additives.${index}.additiveId`)}
                label="Additif *"
                placeholder="Choisir"
                options={options.additives.map((item) => ({
                  value: String(item.id),
                  label: item.euCode ? `${item.name} (${item.euCode})` : item.name,
                }))}
                value={row.additiveId}
                error={rowError(`additives.${index}.additiveId`)}
                onChange={(event) => setRowField('additives', index, 'additiveId', event.target.value)}
              />
              <TextField
                id={fieldId(`additives.${index}.quantity`)}
                label="Quantité"
                inputMode="decimal"
                autoComplete="off"
                value={row.quantity}
                error={rowError(`additives.${index}.quantity`)}
                onChange={(event) => setRowField('additives', index, 'quantity', event.target.value)}
              />
              <TextField
                id={fieldId(`additives.${index}.unit`)}
                label="Unité"
                maxLength={20}
                autoComplete="off"
                value={row.unit}
                onChange={(event) => setRowField('additives', index, 'unit', event.target.value)}
              />
              <div className={styles.rowActions}>
                <RemoveButton
                  label={`Retirer l’additif ${index + 1}`}
                  onClick={() => removeRow('additives', index, 'Additif', 'add-additive')}
                />
              </div>
            </li>
          ))}
        </ol>
        <AddButton id="add-additive" onClick={() => addRow('additives', newAdditiveRow, 'additiveId')}>
          Ajouter un additif
        </AddButton>
      </section>

      <section className={styles.card} aria-labelledby="section-formats">
        <h2 id="section-formats">6. Formats</h2>
        <p className={styles.note}>
          Retirer un format supprime aussi ses relevés de prix lors de l’enregistrement. Le prix au kilo n’est jamais
          saisi : il est calculé à partir des relevés (RG-05).
        </p>
        <ol className={styles.rows}>
          {form.packagings.map((row, index) => (
            <li
              key={row.key}
              className={`${styles.row} ${styles.packaging}`}
              role="group"
              aria-label={`Format ${index + 1}`}
            >
              <TextField
                id={fieldId(`packagings.${index}.netWeightG`)}
                label="Poids net (g) *"
                inputMode="numeric"
                autoComplete="off"
                value={row.netWeightG}
                error={rowError(`packagings.${index}.netWeightG`)}
                onChange={(event) => setRowField('packagings', index, 'netWeightG', event.target.value)}
              />
              <TextField
                id={fieldId(`packagings.${index}.ean`)}
                label="Code-barres (EAN)"
                inputMode="numeric"
                maxLength={14}
                autoComplete="off"
                value={row.ean}
                error={rowError(`packagings.${index}.ean`)}
                onChange={(event) => setRowField('packagings', index, 'ean', event.target.value)}
              />
              <div className={styles.rowActions}>
                <RemoveButton
                  label={`Retirer le format ${index + 1}`}
                  onClick={() => removeRow('packagings', index, 'Format', 'add-packaging')}
                />
              </div>
            </li>
          ))}
        </ol>
        <AddButton id="add-packaging" onClick={() => addRow('packagings', newPackagingRow, 'netWeightG')}>
          Ajouter un format
        </AddButton>
      </section>

      <section className={styles.card} aria-labelledby="section-sources">
        <h2 id="section-sources">7. Sources</h2>
        <ol className={styles.rows}>
          {form.sources.map((row, index) => (
            <li
              key={row.key}
              className={`${styles.row} ${styles.source}`}
              role="group"
              aria-label={`Source ${index + 1}`}
            >
              <Select
                id={fieldId(`sources.${index}.sourceType`)}
                label="Type *"
                options={SOURCE_TYPES}
                value={row.sourceType}
                onChange={(event) => setRowField('sources', index, 'sourceType', event.target.value)}
              />
              <TextField
                id={fieldId(`sources.${index}.url`)}
                label="Adresse"
                type="url"
                autoComplete="off"
                value={row.url}
                error={rowError(`sources.${index}.url`)}
                onChange={(event) => setRowField('sources', index, 'url', event.target.value)}
              />
              <TextField
                id={fieldId(`sources.${index}.consultedOn`)}
                label="Consultée le *"
                type="date"
                value={row.consultedOn}
                error={rowError(`sources.${index}.consultedOn`)}
                onChange={(event) => setRowField('sources', index, 'consultedOn', event.target.value)}
              />
              <div className={styles.rowActions}>
                <RemoveButton
                  label={`Retirer la source ${index + 1}`}
                  onClick={() => removeRow('sources', index, 'Source', 'add-source')}
                />
              </div>
            </li>
          ))}
        </ol>
        <AddButton id="add-source" onClick={() => addRow('sources', newSourceRow, 'sourceType')}>
          Ajouter une source
        </AddButton>
        <Checkbox
          id={fieldId('verified')}
          label="Données vérifiées sur la source officielle"
          checked={form.verified}
          disabled={verificationLocked}
          aria-describedby={verificationLocked ? 'product-verified-note' : undefined}
          onChange={(event) => setField('verified', event.target.checked)}
        />
        {verificationLocked && (
          <p id="product-verified-note" className={styles.note}>
            Un produit importé est créé non vérifié (RG-19) : cochez cette case sur sa fiche, une fois les données
            vérifiées sur l’étiquette.
          </p>
        )}
      </section>
    </form>
  );
}

/** Button that adds a row to a list. */
function AddButton({ id, onClick, children }) {
  return (
    <div>
      <Button id={id} variant="secondary" onClick={onClick}>
        + {children}
      </Button>
    </div>
  );
}

/** Button that removes a row, named after the row (« Retirer l’ingrédient 2 »). */
function RemoveButton({ label, onClick }) {
  return (
    <button type="button" className={`${styles.iconButton} ${styles.remove}`} aria-label={label} onClick={onClick}>
      <X aria-hidden="true" />
    </button>
  );
}
