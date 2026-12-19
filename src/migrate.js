const Song = require('./models/song');
const Schedule = require('./models/schedule');
const { stockSchedules, scheduleCover } = require('./seed/seed');
const { techniqueAliases } = require('./data/catalog');

// Brings records saved by earlier versions up to date. Safe to run on every start:
// each step only touches documents that still need it.
const migrate = async () => {
    // earlier versions created songs with rating '10' and no reviews
    await Song.updateMany(
        { $or: [{ rating_count: { $in: [0, null] } }, { rating_count: { $exists: false } }], rating: { $ne: 0 } },
        { $set: { rating: 0, rating_count: 0, rating_total: 0 } }
    );
    // ratings stored as text, and songs reviewed before rating_total existed
    await Song.updateMany(
        { rating_count: { $gt: 0 }, rating_total: { $exists: false } },
        [{ $set: { rating: { $toDouble: '$rating' }, rating_total: { $multiply: [{ $toDouble: '$rating' }, '$rating_count'] } } }],
        { updatePipeline: true }
    );
    for (const [oldName, newName] of Object.entries(techniqueAliases)) {
        await Song.updateMany({ techniques: oldName }, { $set: { 'techniques.$': newName } });
    }
    // songs created before timestamps were added: use the time inside their id
    await Song.updateMany(
        { createdAt: { $exists: false } },
        [{ $set: { createdAt: { $toDate: '$_id' }, updatedAt: { $toDate: '$_id' } } }],
        { updatePipeline: true, timestamps: false }
    );

    // Only replace the original stock covers. Keep custom images and edit times.
    await Schedule.bulkWrite(stockSchedules.map(({ title }) => {
        const img = scheduleCover(title);
        return {
            updateMany: {
                filter: { stock: true, img: img.replace(/\.webp$/, '.svg') },
                update: { $set: { img } },
                timestamps: false,
            },
        };
    }));
};

module.exports = { migrate };
