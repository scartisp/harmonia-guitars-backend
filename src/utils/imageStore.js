const multer = require('multer');
const Image = require('../models/image');

// Images are saved in MongoDB and served from /api/images/:id, so the stored
// path looks like 'api/images/<id>'. Stock images that ship with the server live
// in public/images/... and are never deleted.
const IMAGE_PREFIX = 'api/images/';

// no SVG: it can carry scripts and would be served from the API's own origin
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (ALLOWED_TYPES.includes(file.mimetype)) return cb(null, true);
        const err = new Error('only image files can be uploaded');
        err.status = 400;
        cb(err);
    },
});

const saveImage = async file => {
    const image = await Image.create({ data: file.buffer, contentType: file.mimetype });
    return IMAGE_PREFIX + image._id;
};

const removeImage = async imgPath => {
    if (!imgPath || !imgPath.startsWith(IMAGE_PREFIX)) return;
    const id = imgPath.slice(IMAGE_PREFIX.length);
    await Image.findByIdAndDelete(id).catch(() => {});
};

module.exports = { upload, saveImage, removeImage, IMAGE_PREFIX, ALLOWED_TYPES };
