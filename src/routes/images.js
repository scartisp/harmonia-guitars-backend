const express = require('express');
const mongoose = require('mongoose');

const Image = require('../models/image');
const { upload, saveImage } = require('../utils/imageStore');

const createImagesRouter = () => {
    const router = express.Router();

    router.get('/:id', async (req, res) => {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).send('Image not found');
        const image = await Image.findById(req.params.id);
        if (!image) return res.status(404).send('Image not found');
        // an image id never points at different bytes, so browsers can cache it for good
        res.set({
            'Content-Type': image.contentType,
            'Cache-Control': 'public, max-age=31536000, immutable',
            'X-Content-Type-Options': 'nosniff',
        });
        res.send(image.data);
    });

    // used by schedules: upload a cover first, then save its path on the schedule
    router.post('/', upload.single('img'), async (req, res) => {
        if (!req.file) return res.status(400).send('an image is required');
        res.status(200).send({ img: await saveImage(req.file) });
    });

    return router;
};

module.exports = { createImagesRouter };
