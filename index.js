require('dotenv').config();
const mongoose = require('mongoose');
const { createApp } = require('./src/app');
const { migrate } = require('./src/migrate');

const PORT = process.env.PORT || 3002;

mongoose
    .connect(process.env.MONGODB_URI)
    .then(() => console.log('Connected to mongodb...'))
    .then(migrate)
    .catch((err) => console.error('could not connect to mongodb...', err));

createApp().listen(PORT, err => {
    if (err) throw err;
    console.log(`Listening on port ${PORT}`);
});
