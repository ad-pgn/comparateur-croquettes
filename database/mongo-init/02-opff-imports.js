// =============================================================================
// comparateur-croquettes — collection opff_imports (raw Open Pet Food Facts responses)
// Source: docs/data-import.md, section 6.
//
// Run by mongosh as the root user, on the application database (automatically on
// the first start, or manually: see database/README.md). The script can be replayed:
// an existing collection keeps its documents and gets the current validator.
// =============================================================================

const collectionName = 'opff_imports';

// Only the metadata is validated: the payload is stored as received, on purpose.
const validator = {
  $jsonSchema: {
    bsonType: 'object',
    title: 'Open Pet Food Facts import',
    required: ['barcode', 'apiVersion', 'requestUrl', 'fetchedAt', 'status', 'productId', 'mappedAt', 'payload'],
    additionalProperties: false,
    properties: {
      _id: { bsonType: 'objectId' },
      barcode: {
        bsonType: 'string',
        pattern: '^[0-9]{8,14}$',
        description: 'Barcode requested, 8 to 14 digits',
      },
      apiVersion: {
        bsonType: 'string',
        pattern: '^v[0-9]+(\\.[0-9]+)*$',
        description: 'Pinned API version, e.g. v3.5',
      },
      requestUrl: {
        bsonType: 'string',
        pattern: '^https://',
        maxLength: 2048,
        description: 'Exact URL called',
      },
      fetchedAt: { bsonType: 'date', description: 'Date and time of the call' },
      status: { enum: ['pending', 'mapped', 'rejected'] },
      productId: {
        bsonType: ['int', 'long', 'null'],
        minimum: 1,
        description: 'product.product_id in MySQL once mapped',
      },
      mappedAt: { bsonType: ['date', 'null'] },
      payload: { bsonType: 'object', description: 'Raw API response, unchanged' },
    },
    // A mapped import is linked to a product; the other statuses are not.
    oneOf: [
      {
        properties: {
          status: { enum: ['mapped'] },
          productId: { bsonType: ['int', 'long'] },
          mappedAt: { bsonType: 'date' },
        },
      },
      {
        properties: {
          status: { enum: ['pending', 'rejected'] },
          productId: { bsonType: 'null' },
          mappedAt: { bsonType: 'null' },
        },
      },
    ],
  },
};

const options = { validator, validationLevel: 'strict', validationAction: 'error' };

if (db.getCollectionNames().includes(collectionName)) {
  db.runCommand({ collMod: collectionName, ...options });
} else {
  db.createCollection(collectionName, options);
}

const collection = db.getCollection(collectionName);
// Latest import of a barcode.
collection.createIndex({ barcode: 1, fetchedAt: -1 }, { name: 'idx_opff_imports_barcode_fetched_at' });
// Pending imports in the back office.
collection.createIndex({ status: 1 }, { name: 'idx_opff_imports_status' });

print(`Collection ${collectionName} ready on ${db.getName()} (validator and indexes)`);
