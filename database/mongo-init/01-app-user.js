// =============================================================================
// comparateur-croquettes — MongoDB application user (least privilege)
//
// Run by mongosh as the root user, on the application database:
// - automatically by the image entrypoint on the first start (empty volume);
// - manually afterwards (see database/README.md). The script can be replayed.
//
// The API connects with this user. Its role only allows reading and writing
// documents of the collections listed below: it cannot create or drop collections,
// change validators or indexes, or manage users. Structure changes go through
// these scripts, run as root; a new collection must be added to the list.
// =============================================================================

const appUser = process.env.MONGO_APP_USER;
const appPassword = process.env.MONGO_APP_PASSWORD;

if (!appUser || !appPassword) {
  throw new Error('MONGO_APP_USER and MONGO_APP_PASSWORD must be set');
}

const roleName = 'ccApp';
const collections = ['opff_imports'];
const privileges = collections.map((collection) => ({
  resource: { db: db.getName(), collection },
  actions: ['find', 'insert', 'update', 'remove'],
}));

if (db.getRole(roleName)) {
  db.updateRole(roleName, { privileges, roles: [] });
} else {
  db.createRole({ role: roleName, privileges, roles: [] });
}

const roles = [{ role: roleName, db: db.getName() }];

if (db.getUser(appUser)) {
  db.updateUser(appUser, { pwd: appPassword, roles });
} else {
  db.createUser({ user: appUser, pwd: appPassword, roles });
}

print(`MongoDB application user ${appUser} ready on ${db.getName()} (role ${roleName})`);
