const fs = require('fs');
const os = require('os');
const path = require('path');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server-core');

const { createApp } = require('../src/app');
const Song = require('../src/models/song');
const { genres, techniques } = require('../src/validation/songSchemas');

// a 1x1 PNG, enough for multer to accept as an image
const PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    'base64'
);
const LINK = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const VIDEO_ID = 'dQw4w9WgXcQ';

let mongo;
let publicDir;
let app;

const imageExists = img => fs.existsSync(path.join(publicDir, img));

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

beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
}, 600000); // the first run downloads a MongoDB binary

afterAll(async () => {
    await mongoose.disconnect();
    if (mongo) await mongo.stop();
});

beforeEach(async () => {
    publicDir = fs.mkdtempSync(path.join(os.tmpdir(), 'harmonia-test-'));
    app = createApp({ publicDir });
    await Song.deleteMany({});
});

afterEach(() => {
    if (publicDir) fs.rmSync(publicDir, { recursive: true, force: true });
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
});

describe('POST /api/songs', () => {
    test('creates a song, saves the image and stores the video id', async () => {
        const res = await postSong({ techniques: ['bend', 'vibrato'] });

        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({
            title: 'Ring of Fire',
            artist: 'Johnny Cash',
            genre: 'country',
            techniques: ['bend', 'vibrato'],
            videoId: VIDEO_ID,
            rating_count: 0,
        });
        expect(res.body.img).toMatch(/^images\/uploads\/\d+-[0-9a-f]{12}\.png$/);
        expect(imageExists(res.body.img)).toBe(true);
        expect(await Song.countDocuments()).toBe(1);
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
        expect(imageExists(a.body.img)).toBe(true);
        expect(imageExists(b.body.img)).toBe(true);
    });

    test('rejects a song without an image', async () => {
        const res = await postSong({}, { withImage: false });
        expect(res.status).toBe(400);
        expect(res.text).toBe('an image is required');
        expect(await Song.countDocuments()).toBe(0);
    });

    test('rejects a file that is not an image', async () => {
        const res = await request(app).post('/api/songs')
            .field('title', 'x').field('artist', 'y').field('genre', 'rock').field('link', LINK)
            .attach('img', Buffer.from('hello'), { filename: 'notes.txt', contentType: 'text/plain' });
        expect(res.status).toBe(400);
        expect(res.text).toBe('only image files can be uploaded');
    });

    test.each([
        ['a missing title', { title: undefined }],
        ['an unknown genre', { genre: 'polka' }],
        ['a non-YouTube link', { link: 'https://vimeo.com/1' }],
        ['too many techniques', { techniques: techniques.slice(0, 6) }],
    ])('rejects %s and deletes the uploaded image', async (_, fields) => {
        const res = await postSong(fields);
        expect(res.status).toBe(400);
        expect(await Song.countDocuments()).toBe(0);
        const uploads = path.join(publicDir, 'images', 'uploads');
        expect(fs.existsSync(uploads) ? fs.readdirSync(uploads) : []).toEqual([]);
    });
});

describe('GET /api/songs', () => {
    test('returns an empty list when there are no songs', async () => {
        const res = await request(app).get('/api/songs');
        expect(res.status).toBe(200);
        expect(res.body).toEqual([]);
    });

    test('returns every song', async () => {
        await postSong({ title: 'One' });
        await postSong({ title: 'Two' });
        const res = await request(app).get('/api/songs');
        expect(res.body.map(s => s.title).sort()).toEqual(['One', 'Two']);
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

    test('replaces the image and deletes the old file', async () => {
        const created = await postSong();
        const res = await request(app).patch(`/api/songs/${created.body._id}`).attach('img', PNG, 'new.png');

        expect(res.status).toBe(200);
        expect(res.body.img).not.toBe(created.body.img);
        expect(imageExists(res.body.img)).toBe(true);
        expect(imageExists(created.body.img)).toBe(false);
    });

    test('never deletes an image outside the uploads folder', async () => {
        const seedImg = 'images/song-library-imgs/seed.png';
        fs.mkdirSync(path.join(publicDir, 'images', 'song-library-imgs'), { recursive: true });
        fs.writeFileSync(path.join(publicDir, seedImg), PNG);
        const song = await Song.create({ title: 'Seed', artist: 'x', genre: 'rock', img: seedImg });

        const res = await request(app).patch(`/api/songs/${song._id}`).attach('img', PNG, 'new.png');
        expect(res.status).toBe(200);
        expect(imageExists(seedImg)).toBe(true);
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

    test('returns 404 for a missing song and deletes the upload', async () => {
        const res = await request(app).patch(`/api/songs/${new mongoose.Types.ObjectId()}`)
            .attach('img', PNG, 'new.png');
        expect(res.status).toBe(404);
        const uploads = path.join(publicDir, 'images', 'uploads');
        expect(fs.existsSync(uploads) ? fs.readdirSync(uploads) : []).toEqual([]);
    });
});

describe('DELETE /api/songs/:id', () => {
    test('deletes the song and its image', async () => {
        const created = await postSong();
        const res = await request(app).delete(`/api/songs/${created.body._id}`);

        expect(res.status).toBe(200);
        expect(res.body._id).toBe(created.body._id);
        expect(await Song.countDocuments()).toBe(0);
        expect(imageExists(created.body.img)).toBe(false);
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
