const Joi = require('joi');

const reviewSchema = Joi.object({
    rating: Joi.number().integer().min(1).max(10).required(),
});

// Adds one review atomically and recomputes the average (one decimal place).
const addReview = (Model, id, rating) =>
    Model.findByIdAndUpdate(id, [
        {
            $set: {
                rating_count: { $add: [{ $ifNull: ['$rating_count', 0] }, 1] },
                rating_total: { $add: [{ $ifNull: ['$rating_total', 0] }, rating] },
            },
        },
        { $set: { rating: { $round: [{ $divide: ['$rating_total', '$rating_count'] }, 1] } } },
    ], { returnDocument: 'after', updatePipeline: true });

module.exports = { reviewSchema, addReview };
