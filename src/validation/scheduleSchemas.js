const Joi = require('joi');
const { genres, techniques, days, levels, focuses } = require('../data/catalog');

const MAX_MINUTES = 600;
const DEFAULT_IMG = 'images/schedule-library-imgs/beginner.png';

const clientId = Joi.string().max(40);
const minutes = Joi.number().integer().min(0).max(MAX_MINUTES);

const techniqueItem = Joi.object({
    id: clientId,
    kind: Joi.string().valid('technique').required(),
    name: Joi.string().valid(...techniques).required(),
    minutes: minutes.required(),
});

const songItem = Joi.object({
    id: clientId,
    kind: Joi.string().valid('song').required(),
    songId: Joi.string().hex().length(24).allow(null),
    title: Joi.string().trim().min(1).max(120).required(),
    artist: Joi.string().trim().max(120).allow(''),
    genre: Joi.string().valid(...genres).allow(null, ''),
    img: Joi.string().max(300).allow(null, ''),
    techniques: Joi.array().items(Joi.string().valid(...techniques)).max(10).default([]),
    minutes: minutes.required(),
});

const item = Joi.alternatives().conditional('.kind', {
    is: 'song',
    then: songItem,
    otherwise: techniqueItem,
});

const day = Joi.object({
    day: Joi.string().valid(...days).required(),
    items: Joi.array().items(item).max(40).default([]),
});

const goal = Joi.object({
    id: clientId,
    title: Joi.string().trim().min(1).max(100).required(),
    // a plain YYYY-MM-DD date (Joi's isoDate() would turn it into a full timestamp)
    target: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).allow(null, '')
        .messages({ 'string.pattern.base': 'goal target must be a date like 2027-01-15' }),
});

// an uploaded image ('api/images/<id>') or one of the server's stock images
const img = Joi.string().pattern(/^(api\/images\/[a-f0-9]{24}|images\/[\w/.-]+)$/)
    .messages({ 'string.pattern.base': 'img must be an uploaded image' });

const scheduleFields = {
    title: Joi.string().trim().min(1).max(80),
    description: Joi.string().trim().max(500).allow(''),
    img,
    level: Joi.string().valid(...levels),
    focus: Joi.string().valid(...focuses),
    published: Joi.boolean(),
    days: Joi.array().items(day).max(7).unique('day'),
    goals: Joi.array().items(goal).max(20),
};

const postScheduleSchema = Joi.object({
    ...scheduleFields,
    title: scheduleFields.title.required(),
    description: scheduleFields.description.default(''),
    img: img.default(DEFAULT_IMG),
    level: scheduleFields.level.default('beginner'),
    focus: scheduleFields.focus.default('both'),
    published: scheduleFields.published.default(true),
    days: scheduleFields.days.default([]),
    goals: scheduleFields.goals.default([]),
});

const patchScheduleSchema = Joi.object(scheduleFields);

module.exports = { postScheduleSchema, patchScheduleSchema, DEFAULT_IMG };
