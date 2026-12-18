const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server-core');

// a 1x1 PNG, enough for multer to accept as an image
const PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    'base64'
);

// starts an in-memory MongoDB for one test file
const useMemoryDb = () => {
    let mongo;
    beforeAll(async () => {
        // the first run downloads a MongoDB binary; startup can be slow when test files run in parallel
        mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
        // the driver loads 'os' with a dynamic import, which Jest's CommonJS sandbox can't do
        await mongoose.connect(mongo.getUri(), { runtimeAdapters: { os: require('os') } });
    }, 600000);

    afterAll(async () => {
        await mongoose.disconnect();
        if (mongo) await mongo.stop();
    });
};

module.exports = { PNG, useMemoryDb };
