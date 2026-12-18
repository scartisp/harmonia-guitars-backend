const mongoose = require('mongoose');
const request = require('supertest');

const { createApp } = require('../src/app');
const Song = require('../src/models/song');
const Image = require('../src/models/image');
const { genres, techniques } = require('../src/validation/songSchemas');
const { PNG, useMemoryDb } = require('./helpers');

const LINK = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const VIDEO_ID = 'dQw4w9WgXcQ';
const IMG_PATH = /^api\/images\/[0-9a-f]{24}$/;

let app;

const imageExists = async img => (await Image.countDocuments({ _id: img.split('/').pop() })) === 1;

// posts a song as multipart form data, the way the React app does
const postSong = (fields = {}, { withImage = true } = {}) => {
    const song = { title: 'Ring of Fire', artist: 'Johnny Cash', genre: 'country', link: LINK, ...fields };
    const req = request(app).post('/api/songs');
    for (const [key, value] of Object.entries(song)) {
        if (value === undefined) continue;
        for (const v of [].concat(value)) req.field(key, v);
    }
    if (withImage) req.attach('img', PNG, 'cover.png');
    return req;
};

useMemoryDb();

beforeEach(async () => {
    app = createApp();
    await Song.deleteMany({});
    await Image.deleteMany({});
});

describe('GET /api/genres and /api/techniques', () => {
    test('return the option lists', async () => {
        const g = await request(app).get('/api/genres');
        const t = await request(app).get('/api/techniques');
        expect(g.status).toBe(200);
        expect(g.body).toEqual(genres);
        expect(t.status).toBe(200);
        expect(t.body).toEqual(techniques);
    });

    test('the technique library describes every technique', async () => {
        const res = await request(app).get('/api/techniques/library');
        expect(res.status).toBe(200);
        expect(res.body.techniques.map(t => t.name)).toEqual(techniques);
        for (const t of res.body.techniques) {
            expect(t.difficulty).toBeGreaterThanOrEqual(1);
            expect(t.difficulty).toBeLessThanOrEqual(5);
            expect(t.types.every(type => res.body.types.includes(type))).toBe(true);
            expect(t.genres.every(g => g === 'any' || genres.includes(g))).toBe(true);
        }
    });
});

describe('POST /api/songs', () => {
    test('creates an unrated song, stores the image in the database and keeps the video id', async () => {
        const res = await postSong({ techniques: ['bend', 'vibrato'] });

        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({
            title: 'Ring of Fire',
            artist: 'Johnny Cash',
            genre: 'country',
            techniques: ['bend', 'vibrato'],
            videoId: VIDEO_ID,
            rating: 0,
            rating_count: 0,
        });
        expect(res.body.img).toMatch(IMG_PATH);
        expect(await imageExists(res.body.img)).toBe(true);
        expect(await Song.countDocuments()).toBe(1);

        const img = await request(app).get(`/${res.body.img}`);
        expect(img.status).toBe(200);
        expect(img.headers['content-type']).toBe('image/png');
        expect(Buffer.compare(img.body, PNG)).toBe(0);
    });

    test('accepts a single technique sent as one form field', async () => {
        const res = await postSong({ techniques: 'bend' });
        expect(res.status).toBe(200);
        expect(res.body.techniques).toEqual(['bend']);
    });

    test('gives two uploads with the same filename different paths', async () => {
        const a = await postSong();
        const b = await postSong();
        expect(a.body.img).not.toBe(b.body.img);
    });

    test('rejects a song without an image', async () => {
        const res = await postSong({}, { withImage: false });
        expect(res.status).toBe(400);
        expect(res.text).toBe('an image is required');
        expect(await Song.countDocuments()).toBe(0);
    });

    test.each([
        ['a text file', { filename: 'notes.txt', contentType: 'text/plain' }],
        ['an SVG', { filename: 'x.svg', contentType: 'image/svg+xml' }],
    ])('rejects %s', async (_, file) => {
        const res = await request(app).post('/api/songs')
            .field('title', 'x').field('artist', 'y').field('genre', 'rock').field('link', LINK)
            .attach('img', Buffer.from('hello'), file);
        expect(res.status).toBe(400);
        expect(res.text).toBe('only image files can be uploaded');
    });

    test.each([
        ['a missing title', { title: undefined }],
        ['an unknown genre', { genre: 'polka' }],
        ['a non-YouTube link', { link: 'https://vimeo.com/1' }],
        ['too many techniques', { techniques: techniques.slice(0, 6) }],
    ])('rejects %s without storing the image', async (_, fields) => {
        const res = await postSong(fields);
        expect(res.status).toBe(400);
        expect(await Song.countDocuments()).toBe(0);
        expect(await Image.countDocuments()).toBe(0);
    });
});

describe('GET /api/songs', () => {
    test('returns an empty list when there are no songs', async () => {
        const res = await request(app).get('/api/songs');
        expect(res.status).toBe(200);
        expect(res.body).toEqual([]);
    });

    test('returns every song, newest first', async () => {
        await postSong({ title: 'One' });
        await postSong({ title: 'Two' });
        const res = await request(app).get('/api/songs');
        expect(res.body.map(s => s.title)).toEqual(['Two', 'One']);
    });
});

describe('GET /api/songs/:id', () => {
    test('returns one song', async () => {
        const created = await postSong();
        const res = await request(app).get(`/api/songs/${created.body._id}`);
        expect(res.status).toBe(200);
        expect(res.body.title).toBe('Ring of Fire');
    });

    test('returns 404 for an id that does not exist', async () => {
        const res = await request(app).get(`/api/songs/${new mongoose.Types.ObjectId()}`);
        expect(res.status).toBe(404);
    });

    test('returns 404 for a malformed id', async () => {
        const res = await request(app).get('/api/songs/not-an-id');
        expect(res.status).toBe(404);
    });
});

describe('PATCH /api/songs/:id', () => {
    test('updates only the fields that were sent', async () => {
        const created = await postSong({ techniques: ['bend'] });
        const res = await request(app).patch(`/api/songs/${created.body._id}`).field('genre', 'rock');

        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({
            title: 'Ring of Fire',
            genre: 'rock',
            techniques: ['bend'],
            img: created.body.img,
        });
    });

    test('turns a new link into a video id', async () => {
        const created = await postSong();
        const res = await request(app).patch(`/api/songs/${created.body._id}`)
            .field('link', 'https://youtu.be/abcdefghijk');
        expect(res.status).toBe(200);
        expect(res.body.videoId).toBe('abcdefghijk');
        expect(res.body.link).toBeUndefined();
    });

    test('clears every technique when the form sends an empty value', async () => {
        const created = await postSong({ techniques: ['bend', 'vibrato'] });
        const res = await request(app).patch(`/api/songs/${created.body._id}`).field('techniques', '');
        expect(res.status).toBe(200);
        expect(res.body.techniques).toEqual([]);
    });

    test('replaces the image and deletes the old one', async () => {
        const created = await postSong();
        const res = await request(app).patch(`/api/songs/${created.body._id}`).attach('img', PNG, 'new.png');

        expect(res.status).toBe(200);
        expect(res.body.img).not.toBe(created.body.img);
        expect(await imageExists(res.body.img)).toBe(true);
        expect(await imageExists(created.body.img)).toBe(false);
    });

    test('replacing a stock image keeps the stock file reference intact', async () => {
        const song = await Song.create({ title: 'Seed', artist: 'x', genre: 'rock', img: 'images/song-library-imgs/seed.png' });
        const res = await request(app).patch(`/api/songs/${song._id}`).attach('img', PNG, 'new.png');
        expect(res.status).toBe(200);
        expect(res.body.img).toMatch(IMG_PATH);
    });

    test('rejects an update with nothing in it', async () => {
        const created = await postSong();
        const res = await request(app).patch(`/api/songs/${created.body._id}`).send({});
        expect(res.status).toBe(400);
        expect(res.text).toBe('Nothing to update');
    });

    test('rejects invalid values and leaves the song unchanged', async () => {
        const created = await postSong();
        const res = await request(app).patch(`/api/songs/${created.body._id}`).field('genre', 'polka');
        expect(res.status).toBe(400);
        const song = await Song.findById(created.body._id);
        expect(song.genre).toBe('country');
    });

    test('returns 404 for a missing song without storing the upload', async () => {
        const res = await request(app).patch(`/api/songs/${new mongoose.Types.ObjectId()}`)
            .attach('img', PNG, 'new.png');
        expect(res.status).toBe(404);
        expect(await Image.countDocuments()).toBe(0);
    });
});

describe('DELETE /api/songs/:id', () => {
    test('deletes the song and its image', async () => {
        const created = await postSong();
        const res = await request(app).delete(`/api/songs/${created.body._id}`);

        expect(res.status).toBe(200);
        expect(res.body._id).toBe(created.body._id);
        expect(await Song.countDocuments()).toBe(0);
        expect(await imageExists(created.body.img)).toBe(false);
    });

    test('returns 404 for a song that does not exist', async () => {
        const res = await request(app).delete(`/api/songs/${new mongoose.Types.ObjectId()}`);
        expect(res.status).toBe(404);
    });

    test('returns 404 for a malformed id', async () => {
        const res = await request(app).delete('/api/songs/123');
        expect(res.status).toBe(404);
    });
});

describe('POST /api/songs/:id/reviews', () => {
    test('averages every review to one decimal place', async () => {
        const created = await postSong();
        const url = `/api/songs/${created.body._id}/reviews`;
        await request(app).post(url).send({ rating: 9 });
        await request(app).post(url).send({ rating: 8 });
        const res = await request(app).post(url).send({ rating: 8 });

        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({ rating: 8.3, rating_count: 3, rating_total: 25 });
    });

    test.each([0, 11, 7.5, 'great', undefined])('rejects a rating of %p', async rating => {
        const created = await postSong();
        const res = await request(app).post(`/api/songs/${created.body._id}/reviews`).send({ rating });
        expect(res.status).toBe(400);
    });

    test('returns 404 for a song that does not exist', async () => {
        const res = await request(app).post(`/api/songs/${new mongoose.Types.ObjectId()}/reviews`).send({ rating: 5 });
        expect(res.status).toBe(404);
    });
});

describe('images', () => {
    test('POST /api/images stores an upload and returns its path', async () => {
        const res = await request(app).post('/api/images').attach('img', PNG, 'cover.png');
        expect(res.status).toBe(200);
        expect(res.body.img).toMatch(IMG_PATH);
        const img = await request(app).get(`/${res.body.img}`);
        expect(img.status).toBe(200);
        expect(img.headers['cache-control']).toMatch(/immutable/);
    });

    test('GET returns 404 for a missing or malformed id', async () => {
        expect((await request(app).get(`/api/images/${new mongoose.Types.ObjectId()}`)).status).toBe(404);
        expect((await request(app).get('/api/images/nope')).status).toBe(404);
    });
});
