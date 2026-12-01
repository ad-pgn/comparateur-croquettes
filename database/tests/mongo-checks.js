// Checks the opff_imports collection (validator, indexes) and the privileges of the
// MongoDB application user created by mongo-init/01-app-user.js.
// Run as root on the application database, through run-mongo-checks.sh.

const collectionName = 'opff_imports';
let failures = 0;

function report(ok, label, result) {
  print(`  ${ok ? 'OK  ' : 'FAIL'}  ${label}${result ? `: ${result}` : ''}`);
  if (!ok) failures += 1;
}

/** Runs an action as the application user and compares the outcome with the expected one. */
function check(expected, label, action) {
  let result;
  try {
    action();
    result = 'allowed';
  } catch (error) {
    // 121: document validation failure; 13: unauthorized.
    result = error.code === 121 ? 'rejected by the validator' : error.code === 13 ? 'refused' : `error ${error.code}`;
  }
  report(result === expected, label, result === expected ? result : `${result} (expected: ${expected})`);
}

function importDocument(overrides = {}) {
  return {
    barcode: '00000000',
    apiVersion: 'v3.5',
    requestUrl: 'https://world.openpetfoodfacts.org/api/v3.5/product/00000000',
    fetchedAt: new Date(),
    status: 'pending',
    productId: null,
    mappedAt: null,
    payload: { code: '00000000' },
    ...overrides,
  };
}

print('== Structure');
const info = db.getCollectionInfos({ name: collectionName })[0];
report(Boolean(info), 'Collection opff_imports exists');
report(
  Boolean(info && info.options.validator && info.options.validationLevel === 'strict'),
  'Validator in strict mode',
);
const indexNames = info ? db.getCollection(collectionName).getIndexes().map((index) => index.name) : [];
for (const name of ['idx_opff_imports_barcode_fetched_at', 'idx_opff_imports_status']) {
  report(indexNames.includes(name), `Index ${name}`);
}

const user = encodeURIComponent(process.env.MONGO_APP_USER);
const password = encodeURIComponent(process.env.MONGO_APP_PASSWORD);
const appDb = connect(`mongodb://${user}:${password}@127.0.0.1:27017/${db.getName()}?authSource=${db.getName()}`);
const imports = appDb.getCollection(collectionName);

print(`== Validator (as ${process.env.MONGO_APP_USER})`);
check('allowed', 'Pending import', () => imports.insertOne(importDocument()));
check('allowed', 'Mapped import linked to a product', () =>
  imports.insertOne(importDocument({ status: 'mapped', productId: NumberInt(1), mappedAt: new Date() })),
);
check('rejected by the validator', 'Invalid barcode', () => imports.insertOne(importDocument({ barcode: '12AB' })));
check('rejected by the validator', 'Unknown status', () => imports.insertOne(importDocument({ status: 'done' })));
check('rejected by the validator', 'Mapped import without product', () =>
  imports.insertOne(importDocument({ status: 'mapped' })),
);
check('rejected by the validator', 'Missing payload', () => {
  const document = importDocument();
  delete document.payload;
  imports.insertOne(document);
});
check('rejected by the validator', 'Unknown field', () => imports.insertOne(importDocument({ extra: true })));
imports.deleteMany({ barcode: '00000000' });

print(`== Privileges (as ${process.env.MONGO_APP_USER})`);
check('allowed', 'Read, update, delete documents', () => {
  imports.find().limit(1).toArray();
  imports.updateMany({ barcode: '00000000' }, { $set: { status: 'rejected' } });
  imports.deleteMany({ barcode: '00000000' });
});
check('refused', 'Drop the collection', () => imports.drop());
check('refused', 'Create an index', () => imports.createIndex({ apiVersion: 1 }));
check('refused', 'Change the validator', () => appDb.runCommand({ collMod: collectionName, validator: {} }));
check('refused', 'Create another collection', () => appDb.createCollection('privilege_check'));
check('refused', 'Read another database (admin users)', () =>
  appDb.getSiblingDB('admin').getCollection('system.users').find().toArray(),
);

if (failures === 0) {
  print('== All MongoDB checks passed');
} else {
  print(`== ${failures} MongoDB check(s) failed`);
  quit(1);
}
