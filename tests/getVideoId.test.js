const getVideoId = require('../src/utils/getVideoId');

const ID = 'dQw4w9WgXcQ';

describe('getVideoId', () => {
    test.each([
        ['standard watch link', `https://www.youtube.com/watch?v=${ID}`],
        ['watch link with extra params', `https://www.youtube.com/watch?v=${ID}&t=30s&list=abc`],
        ['link without www', `https://youtube.com/watch?v=${ID}`],
        ['mobile link', `https://m.youtube.com/watch?v=${ID}`],
        ['YouTube Music link', `https://music.youtube.com/watch?v=${ID}`],
        ['short youtu.be link', `https://youtu.be/${ID}`],
        ['youtu.be link with share param', `https://youtu.be/${ID}?si=abc123`],
        ['shorts link', `https://www.youtube.com/shorts/${ID}`],
        ['embed link', `https://www.youtube.com/embed/${ID}`],
        ['live link', `https://www.youtube.com/live/${ID}`],
    ])('extracts the id from a %s', (_, link) => {
        expect(getVideoId(link)).toBe(ID);
    });

    test.each([
        ['plain text', 'not a link'],
        ['empty string', ''],
        ['undefined', undefined],
        ['another site', `https://vimeo.com/${ID}`],
        ['a look-alike domain', `https://notyoutube.com/watch?v=${ID}`],
        ['a channel page', 'https://www.youtube.com/@someChannel'],
        ['a watch link with no id', 'https://www.youtube.com/watch'],
        ['an id that is too short', 'https://youtu.be/abc'],
        ['an id with invalid characters', 'https://youtu.be/dQw4w9WgX!Q'],
    ])('returns null for %s', (_, link) => {
        expect(getVideoId(link)).toBeNull();
    });
});
