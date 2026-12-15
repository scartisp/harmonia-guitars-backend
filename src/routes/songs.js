const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');

const Song = require('../models/song');
const getVideoId = require('../utils/getVideoId');
const { postSongSchema, patchSongSchema, normalizeSongBody } = require('../validation/songSchemas');

// Uploaded images live in <publicDir>/images/uploads and are stored on songs as
// 'images/uploads/<file>'. Only files under that prefix are ever deleted, so the
// seed images in images/song-library-imgs are never touched.
const UPLOAD_PREFIX = 'images/uploads/';

const createSongsRouter = ({ publicDir }) => {
    const uploadDir = path.join(publicDir, UPLOAD_PREFIX);

    const storage = multer.diskStorage({
        destination: (req, file, cb) => {
            fs.mkdir(uploadDir, { recursive: true })
                .then(() => cb(null, uploadDir))
                .catch(err => cb(err));
        },
        // unique name, so two uploads called "cover.png" don't overwrite each other
        filename: (req, file, cb) => {
            const ext = path.extname(file.originalname).toLowerCase();
            cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
        },
    });

    const upload = multer({
        storage,
        limits: { fileSize: 5 * 1024 * 1024 },
        fileFilter: (req, file, cb) => {
            if (file.mimetype.startsWith('image/')) return cb(null, true);
            const err = new Error('only image files can be uploaded');
            err.status = 400;
            cb(err);
        },
    });

    const removeImage = async imgPath => {
        if (!imgPath || !imgPath.startsWith(UPLOAD_PREFIX)) return;
        await fs.rm(path.join(publicDir, imgPath), { force: true });
    };

    // the request failed after multer already saved the upload: don't leave it behind
    const discardUpload = async req => {
        if (req.file) await fs.rm(req.file.path, { force: true });
    };

    const router = express.Router();

    // a malformed id can't match any song; answer 404 instead of letting Mongoose throw
    router.param('id', (req, res, next, id) => {
        if (!mongoose.isValidObjectId(id)) return res.status(404).send('Song not found');
        next();
    });

    router.get('/', async (req, res) => {
        const songs = await Song.find();
        res.send(songs);
    });

    router.get('/:id', async (req, res) => {
        const song = await Song.findById(req.params.id);
        if (!song) return res.status(404).send('Song not found');
        res.send(song);
    });

    router.post('/', upload.single('img'), async (req, res) => {
        const result = postSongSchema.validate(normalizeSongBody(req.body));
        if (result.error) {
            await discardUpload(req);
            return res.status(400).send(result.error.details[0].message);
        }
        if (!req.file) return res.status(400).send('an image is required');

        const { title, artist, genre, techniques, link } = result.value;
        const song = new Song({
            title,
            artist,
            img: UPLOAD_PREFIX + req.file.filename,
            genre,
            rating: '10',
            rating_count: 0,
            techniques,
            videoId: getVideoId(link)
        });
        const newSong = await song.save();
        res.status(200).send(newSong);
    });

    router.patch('/:id', upload.single('img'), async (req, res) => {
        const result = patchSongSchema.validate(normalizeSongBody(req.body));
        if (result.error) {
            await discardUpload(req);
            return res.status(400).send(result.error.details[0].message);
        }
        if (Object.keys(result.value).length === 0 && !req.file) {
            return res.status(400).send('Nothing to update');
        }
        const { link, ...fieldsToUpdate } = result.value;
        if (link) fieldsToUpdate.videoId = getVideoId(link);
        if (req.file) fieldsToUpdate.img = UPLOAD_PREFIX + req.file.filename;

        // returnDocument 'before' gives us the old image path so we can remove it
        const oldSong = await Song.findByIdAndUpdate(req.params.id, fieldsToUpdate, { returnDocument: 'before' });
        if (!oldSong) {
            await discardUpload(req);
            return res.status(404).send('Song not found');
        }
        if (req.file && oldSong.img !== fieldsToUpdate.img) await removeImage(oldSong.img);

        const song = await Song.findById(req.params.id);
        res.send(song);
    });

    router.delete('/:id', async (req, res) => {
        const song = await Song.findByIdAndDelete(req.params.id);
        if (!song) return res.status(404).send('Song not found');
        await removeImage(song.img);
        res.status(200).send(song);
    });

    return router;
};

module.exports = { createSongsRouter, UPLOAD_PREFIX };
