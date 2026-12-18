const mongoose = require('mongoose');

// Uploaded images are stored in MongoDB instead of on disk, because the host's
// disk is wiped whenever the server restarts or redeploys.
const imageSchema = new mongoose.Schema({
    data: { type: Buffer, required: true },
    contentType: { type: String, required: true },
}, { timestamps: { createdAt: true, updatedAt: false } });

module.exports = mongoose.models.Image || mongoose.model('Image', imageSchema);
