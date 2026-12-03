/**
 * @typedef {object} FieldError
 * @property {string} field Path of the invalid field, e.g. `email` or `items.0.quantity`.
 * @property {string} message
 */

/**
 * Converts Zod issues into the `errors` list of a Problem Details response (docs/api-contract.md).
 * An unknown field gives one entry per unknown key.
 *
 * @param {import('zod').core.$ZodIssue[]} issues
 * @returns {FieldError[]}
 */
export function toFieldErrors(issues) {
  return issues.flatMap((issue) => {
    const parent = issue.path.join('.');
    if (issue.code === 'unrecognized_keys') {
      return issue.keys.map((key) => ({ field: parent ? `${parent}.${key}` : key, message: 'Unknown field.' }));
    }
    return [{ field: parent, message: issue.message }];
  });
}
