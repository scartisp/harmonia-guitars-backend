const express = require('express');
const mongoose = require('mongoose');

const Song = require('../models/song');
const getVideoId = require('../utils/getVideoId');
const { upload, saveImage, removeImage } = require('../utils/imageStore');
const { reviewSchema, addReview } = require('../utils/reviews');
const { postSongSchema, patchSongSchema, normalizeSongBody } = require('../validation/songSchemas');

const createSongsRouter = () => {
    const router = express.Router();

    // a malformed id can't match any song; answer 404 instead of letting Mongoose throw
    router.param('id', (req, res, next, id) => {
        if (!mongoose.isValidObjectId(id)) return res.status(404).send('Song not found');
        next();
    });

    router.get('/', async (req, res) => {
        const songs = await Song.find().sort({ createdAt: -1 });
        res.send(songs);
    });

    router.get('/:id', async (req, res) => {
        const song = await Song.findById(req.params.id);
        if (!song) return res.status(404).send('Song not found');
        res.send(song);
    });

    // the upload stays in memory until the request is valid, so a failed request
    // never leaves an image behind
    router.post('/', upload.single('img'), async (req, res) => {
        const result = postSongSchema.validate(normalizeSongBody(req.body));
        if (result.error) return res.status(400).send(result.error.details[0].message);
        if (!req.file) return res.status(400).send('an image is required');

        const { title, artist, genre, techniques, link } = result.value;
        const song = await Song.create({
            title,
            artist,
            img: await saveImage(req.file),
            genre,
            techniques,
            videoId: getVideoId(link),
        });
        res.status(200).send(song);
    });

    router.patch('/:id', upload.single('img'), async (req, res) => {
        const result = patchSongSchema.validate(normalizeSongBody(req.body));
        if (result.error) return res.status(400).send(result.error.details[0].message);
        if (Object.keys(result.value).length === 0 && !req.file) {
            return res.status(400).send('Nothing to update');
        }

        const song = await Song.findById(req.params.id);
        if (!song) return res.status(404).send('Song not found');

        const { link, ...fieldsToUpdate } = result.value;
        if (link) fieldsToUpdate.videoId = getVideoId(link);
        const oldImg = song.img;
        if (req.file) fieldsToUpdate.img = await saveImage(req.file);

        song.set(fieldsToUpdate);
        await song.save();
        if (req.file) await removeImage(oldImg);
        res.send(song);
    });

    router.delete('/:id', async (req, res) => {
        const song = await Song.findByIdAndDelete(req.params.id);
        if (!song) return res.status(404).send('Song not found');
        await removeImage(song.img);
        res.status(200).send(song);
    });

    router.post('/:id/reviews', async (req, res) => {
        const result = reviewSchema.validate(req.body);
        if (result.error) return res.status(400).send(result.error.details[0].message);
        const song = await addReview(Song, req.params.id, result.value.rating);
        if (!song) return res.status(404).send('Song not found');
        res.send(song);
    });

    return router;
};

module.exports = { createSongsRouter };
