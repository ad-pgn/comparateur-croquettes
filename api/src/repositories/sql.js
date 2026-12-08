import { ForeignKeyConstraintError, UniqueConstraintError } from 'sequelize';
import { ConflictError } from '../errors/AppError.js';

/**
 * Helpers shared by the repositories: search patterns and MySQL errors.
 */

/**
 * Escapes the wildcards of a `LIKE` pattern (`%`, `_` and the escape character), so that a search for `50%` looks
 * for these characters instead of matching everything.
 *
 * @param {string} text
 */
export function escapeLike(text) {
  return text.replace(/[\\%_]/g, (character) => `\\${character}`);
}

/**
 * Tells whether a deletion was refused by a foreign key. MySQL answers `ER_ROW_IS_REFERENCED_2` (1451) with the
 * details of the constraint, but only `ER_ROW_IS_REFERENCED` (1217) when the database user does not have enough
 * privileges to see these details, which is the case of the application user (least privilege). Sequelize only
 * recognises the first one, so both are checked (found by the integration tests of US-18).
 *
 * @param {unknown} error
 */
export function isReferencedRowError(error) {
  return (
    error instanceof ForeignKeyConstraintError ||
    ['ER_ROW_IS_REFERENCED', 'ER_ROW_IS_REFERENCED_2'].includes(/** @type {any} */ (error)?.parent?.code)
  );
}

/**
 * Turns the violation of a unique constraint into a 409 naming the field concerned; any other error is returned
 * unchanged. MySQL gives the name of the constraint in its message
 * (`Duplicate entry 'x' for key 'ingredient.uq_ingredient_name'`).
 *
 * @param {unknown} error
 * @param {Record<string, string>} constraints Name of each unique constraint → field of the API.
 * @returns {unknown}
 */
export function translateUniqueError(error, constraints) {
  if (!(error instanceof UniqueConstraintError)) {
    return error;
  }
  const message = error.parent?.sqlMessage ?? error.message;
  const field = Object.entries(constraints).find(([constraint]) => message.includes(constraint))?.[1] ?? 'name';
  return new ConflictError('An item with this value already exists.', 'ALREADY_EXISTS', [
    { field, message: 'Already used.' },
  ]);
}
