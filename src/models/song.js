const mongoose = require('mongoose');

const songSchema = new mongoose.Schema({
    title: String,
    artist: String,
    genre: String,
    img: String,
    // average of every review, 0 until the first review comes in
    rating: { type: Number, default: 0 },
    rating_count: { type: Number, default: 0 },
    rating_total: { type: Number, default: 0 },
    techniques: [String],
    // null for stock songs without a known video: the app links to a YouTube search instead
    videoId: String,
    // marks seed data, so re-seeding replaces it without touching songs people added
    stock: { type: Boolean, default: false },
}, { timestamps: true });

module.exports = mongoose.models.Song || mongoose.model('Song', songSchema);
