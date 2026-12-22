import { DataTypes } from 'sequelize';
import { foreignKey, primaryKey } from './helpers.js';

/**
 * Users: accounts, saved comparisons and searches, password reset tokens and sessions.
 *
 * @param {import('sequelize').Sequelize} sequelize
 */
export function defineUserModels(sequelize) {
  const UserAccount = sequelize.define(
    'UserAccount',
    {
      id: primaryKey('user_account_id'),
      email: { type: DataTypes.STRING(254), allowNull: false },
      passwordHash: { type: DataTypes.STRING(255), allowNull: false },
      role: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'member' },
      privacyAcceptedAt: { type: DataTypes.DATE, allowNull: false },
      // Last successful login, or the registration: used to delete the member accounts left unused (issue #134).
      lastLoginAt: { type: DataTypes.DATE, allowNull: true },
    },
    {
      tableName: 'user_account',
      timestamps: true,
      updatedAt: false,
      // The password hash is never returned unless a query asks for it explicitly.
      defaultScope: { attributes: { exclude: ['passwordHash'] } },
      scopes: { withPasswordHash: { attributes: { include: ['passwordHash'] } } },
    },
  );

  const Comparison = sequelize.define(
    'Comparison',
    {
      id: primaryKey('comparison_id'),
      name: { type: DataTypes.STRING(100), allowNull: false },
      userAccountId: foreignKey(),
    },
    { tableName: 'comparison', timestamps: true, updatedAt: false },
  );

  const SavedSearch = sequelize.define(
    'SavedSearch',
    {
      id: primaryKey('saved_search_id'),
      name: { type: DataTypes.STRING(100), allowNull: false },
      // Criteria of `GET /api/products`, as the query string gives them: `{ q: 'saumon', lifeStage: '2' }`.
      criteria: { type: DataTypes.JSON, allowNull: false },
      userAccountId: foreignKey(),
    },
    { tableName: 'saved_search', timestamps: true, updatedAt: false },
  );

  const PasswordResetToken = sequelize.define(
    'PasswordResetToken',
    {
      id: primaryKey('password_reset_token_id'),
      // SHA-256 hash of the token (the token itself is never stored); binary collation in the schema.
      tokenHash: { type: DataTypes.CHAR(64), allowNull: false },
      expiresAt: { type: DataTypes.DATE, allowNull: false },
      usedAt: { type: DataTypes.DATE, allowNull: true },
      userAccountId: foreignKey(),
    },
    { tableName: 'password_reset_token', timestamps: true, updatedAt: false },
  );

  const Session = sequelize.define(
    'Session',
    {
      // Random identifier; binary collation in the schema (case-sensitive comparison).
      sessionId: { type: DataTypes.STRING(128), allowNull: false, primaryKey: true },
      data: { type: DataTypes.TEXT, allowNull: false },
      expiresAt: { type: DataTypes.DATE, allowNull: false },
      // NULL for an anonymous session.
      userAccountId: { type: DataTypes.INTEGER, allowNull: true },
    },
    { tableName: 'session', timestamps: true, updatedAt: false },
  );

  return { UserAccount, Comparison, SavedSearch, PasswordResetToken, Session };
}
