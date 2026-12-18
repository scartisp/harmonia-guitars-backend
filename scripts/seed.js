// Adds the stock songs and schedules to the database in MONGODB_URI.
// Re-running replaces the earlier stock data; anything people added is kept.
require('dotenv').config();
const mongoose = require('mongoose');
const { seed } = require('../src/seed/seed');
const { migrate } = require('../src/migrate');

(async () => {
    await mongoose.connect(process.env.MONGODB_URI);
    await migrate();
    const counts = await seed();
    console.log(`Seeded ${counts.songs} songs and ${counts.schedules} schedules.`);
    await mongoose.disconnect();
})().catch(err => {
    console.error(err);
    process.exit(1);
});
