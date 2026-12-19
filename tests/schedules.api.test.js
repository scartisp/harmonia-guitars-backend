const mongoose = require('mongoose');
const request = require('supertest');

const { createApp } = require('../src/app');
const Schedule = require('../src/models/schedule');
const Song = require('../src/models/song');
const Image = require('../src/models/image');
const { seed, stockSongs, stockSchedules } = require('../src/seed/seed');
const { migrate } = require('../src/migrate');
const { PNG, useMemoryDb } = require('./helpers');

let app;

const songItem = {
    id: 'a', kind: 'song', songId: String(new mongoose.Types.ObjectId()), title: 'Ring of Fire',
    artist: 'Johnny Cash', genre: 'country', img: 'images/song-library-imgs/x.png',
    techniques: ['strumming'], minutes: 20,
};
const techniqueItem = { id: 'b', kind: 'technique', name: 'bend', minutes: 10 };

const schedule = (fields = {}) => ({
    title: 'My week',
    description: 'practice',
    level: 'beginner',
    focus: 'lead',
    days: [{ day: 'mon', items: [techniqueItem, songItem] }, { day: 'wed', items: [{ ...techniqueItem, id: 'c', minutes: 15 }] }],
    goals: [{ id: 'g', title: 'Learn the solo', target: '2027-01-15' }],
    ...fields,
});

const create = (fields) => request(app).post('/api/schedules').send(schedule(fields));

useMemoryDb();

beforeEach(async () => {
    app = createApp();
    await Schedule.deleteMany({});
    await Song.deleteMany({});
    await Image.deleteMany({});
});

describe('POST /api/schedules', () => {
    test('creates a schedule, works out its totals and returns an edit token', async () => {
        const res = await create();
        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({
            title: 'My week', published: true, totalMinutes: 45, genres: ['country'],
            img: 'images/schedule-library-imgs/beginner.png', rating: 0, rating_count: 0,
        });
        expect(res.body.editToken).toMatch(/^[0-9a-f]{48}$/);
        expect(res.body.days[0].items[1]).toMatchObject({ kind: 'song', title: 'Ring of Fire', techniques: ['strumming'] });
        expect(res.body.goals[0].target).toBe('2027-01-15');
    });

    test.each([
        ['a missing title', { title: undefined }],
        ['an unknown day', { days: [{ day: 'someday', items: [] }] }],
        ['the same day twice', { days: [{ day: 'mon', items: [] }, { day: 'mon', items: [] }] }],
        ['an unknown technique', { days: [{ day: 'mon', items: [{ kind: 'technique', name: 'shredding', minutes: 5 }] }] }],
        ['negative minutes', { days: [{ day: 'mon', items: [{ ...techniqueItem, minutes: -5 }] }] }],
        ['an outside image url', { img: 'https://evil.example/x.png' }],
        ['a goal without a title', { goals: [{ target: '2027-01-01' }] }],
        ['a goal date that is not YYYY-MM-DD', { goals: [{ title: 'x', target: 'next week' }] }],
        ['publishing with no practice time', { days: [{ day: 'mon', items: [] }] }],
        ['publishing with only zero-minute items', { days: [{ day: 'mon', items: [{ ...techniqueItem, minutes: 0 }] }] }],
    ])('rejects %s', async (_, fields) => {
        const res = await create(fields);
        expect(res.status).toBe(400);
        expect(await Schedule.countDocuments()).toBe(0);
    });
});

describe('GET /api/schedules', () => {
    test('lists only published schedules and never exposes edit tokens', async () => {
        await create({ title: 'Public' });
        await create({ title: 'Private', published: false });
        const res = await request(app).get('/api/schedules');
        expect(res.status).toBe(200);
        expect(res.body.map(s => s.title)).toEqual(['Public']);
        expect(res.body[0].editToken).toBeUndefined();
    });

    test('an unpublished schedule is visible only with its token', async () => {
        const created = await create({ published: false });
        const url = `/api/schedules/${created.body._id}`;
        expect((await request(app).get(url)).status).toBe(404);
        const res = await request(app).get(url).set('x-edit-token', created.body.editToken);
        expect(res.status).toBe(200);
        expect(res.body.editToken).toBeUndefined();
    });
});

describe('PATCH /api/schedules/:id', () => {
    test('updates with the edit token and recomputes totals', async () => {
        const created = await create();
        const res = await request(app).patch(`/api/schedules/${created.body._id}`)
            .set('x-edit-token', created.body.editToken)
            .send({ days: [{ day: 'fri', items: [{ ...techniqueItem, minutes: 25 }] }], published: false });
        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({ totalMinutes: 25, genres: [], published: false, title: 'My week' });
    });

    test('keeps a published schedule from being emptied, but allows it once unpublished', async () => {
        const created = await create();
        const url = `/api/schedules/${created.body._id}`;
        const token = created.body.editToken;
        const empty = { days: [{ day: 'mon', items: [] }] };
        expect((await request(app).patch(url).set('x-edit-token', token).send(empty)).status).toBe(400);
        expect((await request(app).patch(url).set('x-edit-token', token).send({ ...empty, published: false })).status).toBe(200);
        expect((await request(app).patch(url).set('x-edit-token', token).send({ published: true })).status).toBe(400);
    });

    test('an empty draft can be saved unpublished', async () => {
        const res = await create({ days: [], published: false });
        expect(res.status).toBe(200);
        expect(res.body.totalMinutes).toBe(0);
    });

    test('refuses a missing or wrong token', async () => {
        const created = await create();
        const url = `/api/schedules/${created.body._id}`;
        expect((await request(app).patch(url).send({ title: 'x' })).status).toBe(403);
        expect((await request(app).patch(url).set('x-edit-token', 'nope').send({ title: 'x' })).status).toBe(403);
        expect((await Schedule.findById(created.body._id)).title).toBe('My week');
    });

    test('deletes the old uploaded cover when it is replaced', async () => {
        const upload = await request(app).post('/api/images').attach('img', PNG, 'a.png');
        const created = await create({ img: upload.body.img });
        const next = await request(app).post('/api/images').attach('img', PNG, 'b.png');
        const res = await request(app).patch(`/api/schedules/${created.body._id}`)
            .set('x-edit-token', created.body.editToken).send({ img: next.body.img });
        expect(res.status).toBe(200);
        expect(await Image.countDocuments()).toBe(1);
    });

    test('returns 404 for a missing schedule', async () => {
        const res = await request(app).patch(`/api/schedules/${new mongoose.Types.ObjectId()}`)
            .set('x-edit-token', 'x').send({ title: 'x' });
        expect(res.status).toBe(404);
    });
});

describe('DELETE /api/schedules/:id', () => {
    test('needs the edit token', async () => {
        const created = await create();
        const url = `/api/schedules/${created.body._id}`;
        expect((await request(app).delete(url)).status).toBe(403);
        expect((await request(app).delete(url).set('x-edit-token', created.body.editToken)).status).toBe(200);
        expect(await Schedule.countDocuments()).toBe(0);
    });
});

describe('POST /api/schedules/:id/reviews', () => {
    test('averages reviews', async () => {
        const created = await create();
        const url = `/api/schedules/${created.body._id}/reviews`;
        await request(app).post(url).send({ rating: 10 });
        const res = await request(app).post(url).send({ rating: 7 });
        expect(res.body).toMatchObject({ rating: 8.5, rating_count: 2 });
    });
});

describe('seed', () => {
    test('adds the stock data and replaces it on a second run, keeping user data', async () => {
        await create({ title: 'Mine' });
        await seed();
        const counts = await seed();
        expect(counts).toEqual({ songs: stockSongs.length, schedules: stockSchedules.length });
        expect(await Song.countDocuments()).toBe(stockSongs.length);
        expect(await Schedule.countDocuments()).toBe(stockSchedules.length + 1);

        const songs = await Song.find({ stock: true });
        const songIds = new Set(songs.map(s => String(s._id)));
        const schedules = await Schedule.find({ stock: true });
        for (const s of schedules) {
            expect(s.totalMinutes).toBeGreaterThan(0);
            const songItems = s.days.flatMap(d => d.items).filter(item => item.kind === 'song');
            // every stock schedule practises at least one song from the stock library
            expect(songItems.length).toBeGreaterThan(0);
            for (const item of songItems) expect(songIds.has(item.songId)).toBe(true);
            expect(s.genres.length).toBeGreaterThan(0);
        }
    });
});

describe('stock images', () => {
    test('every stock song and schedule points at an image that ships with the server', async () => {
        const fs = require('fs');
        const path = require('path');
        await seed();
        const docs = [...await Song.find({ stock: true }), ...await Schedule.find({ stock: true })];
        const missing = docs.map(d => d.img).filter(img => !fs.existsSync(path.join(__dirname, '..', 'public', img)));
        expect(missing).toEqual([]);
    });

    test('every stock song has a video id', async () => {
        await seed();
        const withVideo = await Song.countDocuments({ stock: true, videoId: { $type: 'string' } });
        expect(withVideo).toBe(stockSongs.length);
    });
});

describe('migrate', () => {
    test('upgrades only original stock schedule covers and preserves edit times', async () => {
        const oldImg = 'images/schedule-library-imgs/country-chicken-pickin.svg';
        const customImg = 'api/images/0123456789abcdef01234567';
        const [original, custom, user] = await Schedule.insertMany([
            { stock: true, img: oldImg },
            { stock: true, img: customImg },
            { stock: false, img: oldImg },
        ]);
        await migrate();
        await migrate();
        expect(await Schedule.findById(original._id)).toMatchObject({
            img: 'images/schedule-library-imgs/country-chicken-pickin.webp',
            updatedAt: original.updatedAt,
        });
        expect((await Schedule.findById(custom._id)).img).toBe(customImg);
        expect((await Schedule.findById(user._id)).img).toBe(oldImg);
    });

    test('fixes songs saved by earlier versions', async () => {
        const raw = Song.collection;
        await raw.insertMany([
            { title: 'new', rating: '10', rating_count: 0, techniques: ['legatto', 'bend'] },
            { title: 'reviewed', rating: '7', rating_count: 2, techniques: ['staccoto'] },
        ]);
        await migrate();
        await migrate(); // safe to run twice
        const fresh = await raw.findOne({ title: 'new' });
        const reviewed = await raw.findOne({ title: 'reviewed' });
        expect(fresh).toMatchObject({ rating: 0, rating_count: 0, rating_total: 0, techniques: ['legato', 'bend'] });
        expect(fresh.createdAt).toBeInstanceOf(Date);
        expect(reviewed).toMatchObject({ rating: 7, rating_count: 2, rating_total: 14, techniques: ['staccato'] });
    });
});
