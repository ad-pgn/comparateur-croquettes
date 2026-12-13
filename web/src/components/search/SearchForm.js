import Form from 'next/form';
import Button from '@/components/ui/Button/Button';
import TextField from '@/components/ui/TextField/TextField';
import { filterParams } from '@/lib/filters';
import { RESULTS_PATH, SEARCH_MAX } from '@/lib/search';
import styles from './Search.module.scss';

/**
 * Search of a product by its name or its brand (US-01), on the home page (E1) and above the results (E2).
 * A `GET` form towards the results page: it works without JavaScript, and `next/form` changes page without
 * reloading it when JavaScript is there. The search is checked by the results page (at least 2 characters).
 *
 * @param {object} props
 * @param {string} [props.defaultValue] Current search.
 * @param {string} [props.error] Message under the field.
 * @param {string} [props.tri] Current sort, kept by a new search (not written when it is the default one).
 * @param {object} [props.filters] Current filters, kept by a new search (US-02).
 */
export default function SearchForm({ defaultValue = '', error, tri, filters }) {
  return (
    <Form action={RESULTS_PATH} className={styles.search} role="search" aria-label="Recherche">
      <TextField
        label="Rechercher une croquette"
        name="q"
        type="search"
        placeholder="Nom ou marque"
        defaultValue={defaultValue}
        maxLength={SEARCH_MAX}
        autoComplete="off"
        error={error}
      />
      {filters &&
        filterParams(filters).map(([name, value]) => (
          <input key={`${name}-${value}`} type="hidden" name={name} value={value} />
        ))}
      {tri && tri !== 'nom' && <input type="hidden" name="tri" value={tri} />}
      <div className={styles.searchButton}>
        <Button type="submit">Rechercher</Button>
      </div>
    </Form>
  );
}
