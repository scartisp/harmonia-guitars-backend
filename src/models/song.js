const mongoose = require('mongoose');

const songSchema = new mongoose.Schema({
    title: String,
    artist: String,
    genre: String,
    img: String,
    rating: String,
    rating_count: Number,
    techniques: [String],
    videoId: String
});

module.exports = mongoose.models.Song || mongoose.model('Song', songSchema);
