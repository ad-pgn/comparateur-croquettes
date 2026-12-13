'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { apiRequest } from '@/lib/api-client';
import { exclusionName } from '@/lib/filters';
import styles from './Filters.module.scss';

/** Wait after the last key before searching: a word typed quickly makes one request. */
const SEARCH_DELAY_MS = 250;
const SEARCH_MIN = 2;

/**
 * Search of an ingredient or an additive to exclude (US-03): a field with suggestions, following the « combobox »
 * pattern of WAI-ARIA. The arrows move in the list, Enter chooses, Escape closes the list (and only the list, in the
 * mobile panel). The suggestions come from `GET /api/ingredients` and `GET /api/additives`: only the items of
 * published products.
 *
 * @param {object} props
 * @param {string} props.idPrefix
 * @param {string[]} props.excludedKeys Items already excluded (`ingrédient-8`), left out of the suggestions.
 * @param {(choice: { key: 'excludeIngredient' | 'excludeAdditive', id: number, label: string }) => void} props.onSelect
 */
export default function ExclusionSearch({ idPrefix, excludedKeys, onSelect }) {
  const [text, setText] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [status, setStatus] = useState('');
  const inputRef = useRef(null);
  const listId = useId();
  const statusId = useId();

  useEffect(() => {
    const query = text.trim();
    if (query.length < SEARCH_MIN) {
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const search = `?q=${encodeURIComponent(query)}`;
        const [ingredients, additives] = await Promise.all([
          apiRequest(`/ingredients${search}`, { signal: controller.signal }),
          apiRequest(`/additives${search}`, { signal: controller.signal }),
        ]);
        const found = [
          ...ingredients.data.map((item) => ({
            key: 'excludeIngredient',
            id: item.id,
            label: item.name,
            type: 'ingrédient',
          })),
          ...additives.data.map((item) => ({
            key: 'excludeAdditive',
            id: item.id,
            label: exclusionName(item),
            type: 'additif',
          })),
        ];
        setSuggestions(found);
        setStatus('');
        setActive(-1);
        setOpen(true);
      } catch (error) {
        if (error.name !== 'AbortError') {
          setSuggestions([]);
          setOpen(true);
          setStatus('Les suggestions sont indisponibles pour le moment.');
          return;
        }
      }
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text]);

  // Items already excluded are not offered again.
  const visible = suggestions.filter((item) => !excludedKeys.includes(`${item.type}-${item.id}`));
  const announcement =
    status || (visible.length === 0 ? 'Aucun ingrédient ni additif trouvé.' : `${visible.length} suggestion(s).`);

  const choose = (suggestion) => {
    onSelect({ key: suggestion.key, id: suggestion.id, label: suggestion.label });
    setText('');
    setOpen(false);
    inputRef.current?.focus();
  };

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown' && visible.length > 0) {
      event.preventDefault();
      setOpen(true);
      setActive((index) => (index + 1) % visible.length);
    } else if (event.key === 'ArrowUp' && visible.length > 0) {
      event.preventDefault();
      setActive((index) => (index <= 0 ? visible.length - 1 : index - 1));
    } else if (event.key === 'Enter') {
      // Never sends the form of the filters.
      event.preventDefault();
      if (open && visible[active]) {
        choose(visible[active]);
      }
    } else if (event.key === 'Escape' && open) {
      // Closes the list only, not the mobile panel.
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    }
  };

  const optionId = (index) => `${idPrefix}-exclusion-${index}`;
  const inputId = `${idPrefix}-exclusion`;

  return (
    <div className={styles.combobox}>
      <label htmlFor={inputId} className={styles.comboboxLabel}>
        Exclure un ingrédient ou un additif
      </label>
      <input
        ref={inputRef}
        id={inputId}
        type="text"
        className={styles.comboboxInput}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
        aria-describedby={statusId}
        placeholder="Nom ou code (E…)"
        autoComplete="off"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          // Below 2 characters, no search: the list closes at once.
          if (event.target.value.trim().length < SEARCH_MIN) {
            setSuggestions([]);
            setOpen(false);
          }
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
      />
      <ul id={listId} role="listbox" className={styles.listbox} hidden={!open || visible.length === 0}>
        {visible.map((suggestion, index) => (
          <li
            key={`${suggestion.key}-${suggestion.id}`}
            id={optionId(index)}
            role="option"
            aria-selected={index === active}
            className={index === active ? styles.optionActive : styles.option}
            // Keeps the focus in the field: the list is not closed by the blur before the click.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(suggestion)}
          >
            {suggestion.label} <span className={styles.optionType}>{suggestion.type}</span>
          </li>
        ))}
      </ul>
      <p id={statusId} role="status" className={open && visible.length === 0 ? styles.hint : 'visually-hidden'}>
        {open ? announcement : ''}
      </p>
    </div>
  );
}
