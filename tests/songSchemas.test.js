const {
    postSongSchema, patchSongSchema, normalizeSongBody, genres, techniques, MAX_TECHNIQUES,
} = require('../src/validation/songSchemas');

const validSong = {
    title: 'The Thrill Is Gone',
    artist: 'B.B. King',
    genre: 'blues',
    link: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
};

describe('postSongSchema', () => {
    test('accepts a valid song and defaults techniques to an empty list', () => {
        const { error, value } = postSongSchema.validate(validSong);
        expect(error).toBeUndefined();
        expect(value.techniques).toEqual([]);
    });

    test.each(['title', 'artist', 'genre', 'link'])('requires %s', field => {
        const { [field]: _, ...song } = validSong;
        const { error } = postSongSchema.validate(song);
        expect(error.details[0].message).toMatch(field);
    });

    test('rejects a genre that is not in the list', () => {
        const { error } = postSongSchema.validate({ ...validSong, genre: 'polka' });
        expect(error).toBeDefined();
    });

    test('rejects a link that is not a YouTube video', () => {
        const { error } = postSongSchema.validate({ ...validSong, link: 'https://vimeo.com/123' });
        expect(error.details[0].message).toBe('link must be a YouTube video URL');
    });

    test('rejects a blank title', () => {
        const { error } = postSongSchema.validate({ ...validSong, title: '   ' });
        expect(error).toBeDefined();
    });

    test('turns a single technique string into a list', () => {
        const { error, value } = postSongSchema.validate({ ...validSong, techniques: 'bend' });
        expect(error).toBeUndefined();
        expect(value.techniques).toEqual(['bend']);
    });

    test(`accepts up to ${MAX_TECHNIQUES} techniques`, () => {
        const { error } = postSongSchema.validate({ ...validSong, techniques: techniques.slice(0, MAX_TECHNIQUES) });
        expect(error).toBeUndefined();
    });

    test(`rejects more than ${MAX_TECHNIQUES} techniques`, () => {
        const { error } = postSongSchema.validate({ ...validSong, techniques: techniques.slice(0, MAX_TECHNIQUES + 1) });
        expect(error).toBeDefined();
    });

    test('rejects duplicate techniques', () => {
        const { error } = postSongSchema.validate({ ...validSong, techniques: ['bend', 'bend'] });
        expect(error).toBeDefined();
    });

    test('rejects an unknown technique', () => {
        const { error } = postSongSchema.validate({ ...validSong, techniques: ['shredding'] });
        expect(error).toBeDefined();
    });

    test('rejects fields that are not part of a song', () => {
        const { error } = postSongSchema.validate({ ...validSong, rating: '10' });
        expect(error).toBeDefined();
    });
});

describe('patchSongSchema', () => {
    test('accepts an empty update (the route decides whether that is allowed)', () => {
        expect(patchSongSchema.validate({}).error).toBeUndefined();
    });

    test('accepts a partial update', () => {
        const { error, value } = patchSongSchema.validate({ genre: 'rock' });
        expect(error).toBeUndefined();
        expect(value).toEqual({ genre: 'rock' });
    });

    test('still validates the fields it is given', () => {
        expect(patchSongSchema.validate({ genre: 'polka' }).error).toBeDefined();
        expect(patchSongSchema.validate({ link: 'nope' }).error).toBeDefined();
    });
});

describe('normalizeSongBody', () => {
    test('turns an empty techniques string into an empty list', () => {
        expect(normalizeSongBody({ techniques: '' })).toEqual({ techniques: [] });
    });

    test('leaves other values alone and does not change its input', () => {
        const body = { title: 'x', techniques: 'bend' };
        expect(normalizeSongBody(body)).toEqual(body);
        expect(normalizeSongBody(body)).not.toBe(body);
    });

    test('maps old misspelled technique names to the current ones', () => {
        expect(normalizeSongBody({ techniques: ['legatto', 'bend'] })).toEqual({ techniques: ['legato', 'bend'] });
        expect(normalizeSongBody({ techniques: 'tremelo picking' })).toEqual({ techniques: 'tremolo picking' });
    });
});

describe('option lists', () => {
    test('have no duplicates', () => {
        expect(new Set(genres).size).toBe(genres.length);
        expect(new Set(techniques).size).toBe(techniques.length);
    });
});
