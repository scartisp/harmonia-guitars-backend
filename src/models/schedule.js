const mongoose = require('mongoose');

// A song item keeps a copy of the song's details, so the schedule still reads
// correctly if the song is later edited or deleted from the library.
const itemSchema = new mongoose.Schema({
    id: String,
    kind: { type: String, enum: ['song', 'technique'] },
    minutes: Number,
    // technique items
    name: String,
    // song items
    songId: String,
    title: String,
    artist: String,
    genre: String,
    img: String,
    techniques: [String],
}, { _id: false });

const daySchema = new mongoose.Schema({
    day: String,
    items: [itemSchema],
}, { _id: false });

const goalSchema = new mongoose.Schema({
    id: String,
    title: String,
    target: String, // YYYY-MM-DD
}, { _id: false });

const scheduleSchema = new mongoose.Schema({
    title: String,
    description: String,
    img: String,
    level: String,
    focus: String,
    days: [daySchema],
    goals: [goalSchema],
    published: { type: Boolean, default: true },
    // derived from the days on every save
    genres: [String],
    totalMinutes: { type: Number, default: 0 },
    rating: { type: Number, default: 0 },
    rating_count: { type: Number, default: 0 },
    rating_total: { type: Number, default: 0 },
    // there are no accounts: whoever created the schedule holds this token and
    // needs it to change or unpublish it
    editToken: { type: String, select: false },
    stock: { type: Boolean, default: false },
}, { timestamps: true });

scheduleSchema.pre('save', function () {
    const items = this.days.flatMap(d => d.items);
    this.totalMinutes = items.reduce((sum, item) => sum + (item.minutes || 0), 0);
    this.genres = [...new Set(items.filter(i => i.kind === 'song' && i.genre).map(i => i.genre))];
});

scheduleSchema.set('toJSON', {
    transform: (doc, ret) => {
        delete ret.editToken;
        return ret;
    },
});

module.exports = mongoose.models.Schedule || mongoose.model('Schedule', scheduleSchema);
