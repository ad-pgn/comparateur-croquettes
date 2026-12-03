/**
 * Password rule RG-15, shared with the API (`shared/password-policy.js`): the forms check the
 * same rule as the server, and show the French label of each rule.
 */
export {
  findUnmetPasswordRules,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_RULES,
} from '../../../shared/password-policy.js';
