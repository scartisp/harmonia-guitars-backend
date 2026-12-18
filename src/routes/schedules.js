const express = require('express');
const mongoose = require('mongoose');
const crypto = require('crypto');

const Schedule = require('../models/schedule');
const { removeImage } = require('../utils/imageStore');
const { reviewSchema, addReview } = require('../utils/reviews');
const { postScheduleSchema, patchScheduleSchema } = require('../validation/scheduleSchemas');

const EMPTY_PUBLISH_MESSAGE = 'a schedule needs some practice time before it can be published';

const minutesIn = days => (days ?? []).flatMap(d => d.items).reduce((sum, item) => sum + (item.minutes || 0), 0);

const tokensMatch = (a, b) => {
    if (typeof a !== 'string' || typeof b !== 'string') return false;
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

const createSchedulesRouter = () => {
    const router = express.Router();

    router.param('id', (req, res, next, id) => {
        if (!mongoose.isValidObjectId(id)) return res.status(404).send('Schedule not found');
        next();
    });

    // loads the schedule only if the request carries its edit token
    const findEditable = async req => {
        const schedule = await Schedule.findById(req.params.id).select('+editToken');
        if (!schedule) return { status: 404, message: 'Schedule not found' };
        if (!tokensMatch(req.get('x-edit-token'), schedule.editToken)) {
            return { status: 403, message: 'Only the creator of this schedule can change it' };
        }
        return { schedule };
    };

    router.get('/', async (req, res) => {
        const schedules = await Schedule.find({ published: true }).sort({ createdAt: -1 });
        res.send(schedules);
    });

    router.get('/:id', async (req, res) => {
        const schedule = await Schedule.findById(req.params.id).select('+editToken');
        if (!schedule) return res.status(404).send('Schedule not found');
        if (!schedule.published && !tokensMatch(req.get('x-edit-token'), schedule.editToken)) {
            return res.status(404).send('Schedule not found');
        }
        res.send(schedule);
    });

    router.post('/', async (req, res) => {
        const result = postScheduleSchema.validate(req.body);
        if (result.error) return res.status(400).send(result.error.details[0].message);
        if (result.value.published && minutesIn(result.value.days) === 0) return res.status(400).send(EMPTY_PUBLISH_MESSAGE);

        const editToken = crypto.randomBytes(24).toString('hex');
        const schedule = await Schedule.create({ ...result.value, editToken });
        res.status(200).send({ ...schedule.toJSON(), editToken });
    });

    router.patch('/:id', async (req, res) => {
        const result = patchScheduleSchema.validate(req.body);
        if (result.error) return res.status(400).send(result.error.details[0].message);
        if (Object.keys(result.value).length === 0) return res.status(400).send('Nothing to update');

        const { schedule, status, message } = await findEditable(req);
        if (!schedule) return res.status(status).send(message);

        const oldImg = schedule.img;
        schedule.set(result.value);
        if (schedule.published && minutesIn(schedule.days) === 0) return res.status(400).send(EMPTY_PUBLISH_MESSAGE);
        await schedule.save();
        if (result.value.img && result.value.img !== oldImg) await removeImage(oldImg);
        res.send(schedule);
    });

    router.delete('/:id', async (req, res) => {
        const { schedule, status, message } = await findEditable(req);
        if (!schedule) return res.status(status).send(message);
        await schedule.deleteOne();
        await removeImage(schedule.img);
        res.send(schedule);
    });

    router.post('/:id/reviews', async (req, res) => {
        const result = reviewSchema.validate(req.body);
        if (result.error) return res.status(400).send(result.error.details[0].message);
        const schedule = await addReview(Schedule, req.params.id, result.value.rating);
        if (!schedule) return res.status(404).send('Schedule not found');
        res.send(schedule);
    });

    return router;
};

module.exports = { createSchedulesRouter };
