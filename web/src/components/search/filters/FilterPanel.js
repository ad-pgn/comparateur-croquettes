'use client';

import { useState } from 'react';
import Checkbox from '@/components/ui/Checkbox/Checkbox';
import TextField from '@/components/ui/TextField/TextField';
import { LIST_FILTERS, RANGE_FILTERS, availableProductLines, parseDecimal, toggleChoice } from '@/lib/filters';
import styles from './Filters.module.scss';

/**
 * Sections open by default (E2b, annotation 2), and « Gamme », which only appears once a brand is checked; the others
 * open when one of their choices is active.
 */
const OPEN_BY_DEFAULT = ['lifeStage', 'bodySize', 'need', 'productLine'];

/** Texts of the number fields, from the filters: « 8.5 » is shown « 8,5 ». */
function fieldTexts(filters) {
  const text = (value) => (value === null ? '' : String(value).replace('.', ','));
  const texts = { price: text(filters.maxPricePerKg) };
  for (const { code } of RANGE_FILTERS) {
    texts[`${code}-min`] = text(filters.ranges[code].min);
    texts[`${code}-max`] = text(filters.ranges[code].max);
  }
  return texts;
}

const NUMBER_ERROR = 'Saisissez un nombre, par exemple 25 ou 8,5.';

/**
 * Reads the number fields: the filters with these values, or the errors to show.
 *
 * @returns {{ filters: object | null, errors: Record<string, string> }}
 */
function readNumbers(filters, texts) {
  const errors = {};
  const value = (name) => {
    const text = texts[name].trim();
    const number = parseDecimal(text);
    if (text && number === null) {
      errors[name] = NUMBER_ERROR;
    }
    return number;
  };
  const ranges = {};
  for (const { code } of RANGE_FILTERS) {
    const min = value(`${code}-min`);
    const max = value(`${code}-max`);
    if (min !== null && max !== null && min > max) {
      errors[`${code}-max`] = 'Le maximum doit être supérieur ou égal au minimum.';
    }
    ranges[code] = { min, max };
  }
  const price = value('price');
  if (price === 0) {
    errors.price = 'Saisissez un prix supérieur à 0.';
  }
  if (Object.keys(errors).length > 0) {
    return { filters: null, errors };
  }
  return { filters: { ...filters, ranges, maxPricePerKg: price }, errors };
}

/**
 * Filters of the results (US-02): the sections of the desktop column (E2) and of the mobile panel (E2b). A
 * controlled component: each change gives the new filters to `onChange`, which applies them (desktop) or keeps
 * them until « Afficher n résultats » (mobile). The checkboxes and fields keep their names of the address, so the
 * form also works without JavaScript.
 *
 * @param {object} props
 * @param {string} props.idPrefix Two panels can be in the page (desktop and mobile): their ids must differ.
 * @param {object} props.filters Current filters (`filters.js`).
 * @param {Record<string, { id: number, name: string, brandId?: number }[]>} props.options Choices of the filters.
 * @param {(filters: object) => void} props.onChange
 */
export default function FilterPanel({ idPrefix, filters, options, onChange }) {
  const [texts, setTexts] = useState(() => fieldTexts(filters));
  const [errors, setErrors] = useState({});
  const productLines = availableProductLines(options.productLine, filters.brand);

  /** Applies the number fields, when they are all valid (when a field is left, or with the Enter key). */
  const commitNumbers = () => {
    const result = readNumbers(filters, texts);
    setErrors(result.errors);
    if (result.filters) {
      onChange(result.filters);
    }
  };

  const setText = (name, value) => {
    setTexts((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  };

  const numberField = (name, label, inputName) => (
    <TextField
      id={`${idPrefix}-${name}`}
      label={label}
      name={inputName}
      inputMode="decimal"
      autoComplete="off"
      value={texts[name]}
      error={errors[name]}
      onChange={(event) => setText(name, event.target.value)}
      onBlur={commitNumbers}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          commitNumbers();
        }
      }}
    />
  );

  const section = (key, title, count, content) => (
    <details key={key} className={styles.section} open={OPEN_BY_DEFAULT.includes(key) || count > 0}>
      <summary className={styles.summary}>
        {title}
        {count > 0 && ` (${count})`}
      </summary>
      <div className={styles.content}>{content}</div>
    </details>
  );

  const listSection = ({ key, param, title }) => {
    const choices = key === 'productLine' ? productLines : options[key];
    // « Gamme » appears once a brand is checked, with its product lines only (E2b, annotation 1).
    if (key === 'productLine' && filters.brand.length === 0) {
      return null;
    }
    return section(
      key,
      title,
      filters[key].length,
      <ul className={styles.choices}>
        {choices.map((choice) => (
          <li key={choice.id}>
            <Checkbox
              id={`${idPrefix}-${param}-${choice.id}`}
              label={choice.name}
              name={param}
              value={choice.id}
              checked={filters[key].includes(choice.id)}
              onChange={(event) =>
                onChange(toggleChoice(filters, key, choice.id, event.target.checked, options.productLine))
              }
            />
          </li>
        ))}
      </ul>,
    );
  };

  const rangeCount = RANGE_FILTERS.filter(({ code }) => {
    const { min, max } = filters.ranges[code];
    return min !== null || max !== null;
  }).length;

  return (
    <div className={styles.panel}>
      {LIST_FILTERS.map(listSection)}
      {section(
        'composition',
        'Composition',
        filters.grainFree ? 1 : 0,
        <Checkbox
          id={`${idPrefix}-sans-cereales`}
          label="Sans céréales"
          name="sans-cereales"
          value="1"
          checked={filters.grainFree}
          onChange={(event) => onChange({ ...filters, grainFree: event.target.checked })}
        />,
      )}
      {section(
        'constituents',
        'Constituants',
        rangeCount,
        <>
          {RANGE_FILTERS.map(({ code, param, label }) => (
            <fieldset key={code} className={styles.range}>
              <legend>{label} (%)</legend>
              {numberField(`${code}-min`, 'Minimum', `${param}-min`)}
              {numberField(`${code}-max`, 'Maximum', `${param}-max`)}
            </fieldset>
          ))}
        </>,
      )}
      {section(
        'price',
        'Prix au kilo',
        filters.maxPricePerKg === null ? 0 : 1,
        numberField('price', 'Prix au kilo maximum (€)', 'prix-max'),
      )}
    </div>
  );
}
