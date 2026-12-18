// Runs the API against a throwaway in-memory MongoDB filled with the stock data,
// so you can work on the app without touching the real database.
// Everything is lost when the process stops.
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server-core');
const { createApp } = require('../src/app');
const { seed } = require('../src/seed/seed');

const PORT = process.env.PORT || 3002;

(async () => {
    const mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
    await mongoose.connect(mongo.getUri());
    const counts = await seed();
    console.log(`In-memory database seeded with ${counts.songs} songs and ${counts.schedules} schedules.`);
    const stop = async () => {
        await mongoose.disconnect();
        await mongo.stop();
        process.exit(0);
    };
    process.on('SIGINT', stop);
    process.on('SIGTERM', stop);

    createApp().listen(PORT, err => {
        if (err) {
            console.error(`Could not listen on port ${PORT}: ${err.message}`);
            return stop();
        }
        console.log(`Listening on port ${PORT}`);
    });

})().catch(err => {
    console.error(err);
    process.exit(1);
});
