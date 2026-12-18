const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');

const { createSongsRouter } = require('./routes/songs');
const { createSchedulesRouter } = require('./routes/schedules');
const { createImagesRouter } = require('./routes/images');
const { genres, techniques, techniqueLibrary, techniqueTypes } = require('./data/catalog');

const DEFAULT_PUBLIC_DIR = path.join(__dirname, '..', 'public');

// Builds the Express app without connecting to a database or listening on a port,
// so tests can run it against an in-memory MongoDB.
const createApp = ({ publicDir = DEFAULT_PUBLIC_DIR } = {}) => {
    const app = express();
    app.use(cors());
    app.use(express.static(publicDir, { maxAge: '7d' }));
    app.use(express.json({ limit: '200kb' }));

    app.get('/', (req, res) => {
        res.sendFile(path.join(publicDir, 'index.html'));
    });

    app.get('/api/genres', (req, res) => res.send(genres));
    app.get('/api/techniques', (req, res) => res.send(techniques));
    app.get('/api/techniques/library', (req, res) => res.send({ types: techniqueTypes, techniques: techniqueLibrary }));

    app.use('/api/songs', createSongsRouter());
    app.use('/api/schedules', createSchedulesRouter());
    app.use('/api/images', createImagesRouter());

    // turn upload and validation errors into readable 400s instead of a generic 500
    app.use((err, req, res, next) => {
        if (err instanceof multer.MulterError) return res.status(400).send(err.message);
        if (err.status && err.status < 500) return res.status(err.status).send(err.message);
        console.error(err);
        res.status(500).send('Something went wrong');
    });

    return app;
};

module.exports = { createApp };
