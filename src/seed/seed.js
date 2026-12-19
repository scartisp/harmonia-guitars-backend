const crypto = require('crypto');
const Song = require('../models/song');
const Schedule = require('../models/schedule');
const { techniques } = require('../data/catalog');
const { postScheduleSchema } = require('../validation/scheduleSchemas');
const getVideoId = require('../utils/getVideoId');

const SONG_IMG_DIR = 'images/song-library-imgs/';
// songs without their own cover yet use this one
const DEFAULT_SONG_IMG = SONG_IMG_DIR + 'blackwater-park.jpg';
const SCHEDULE_IMG_DIR = 'images/schedule-library-imgs/';

const DAY_MS = 24 * 60 * 60 * 1000;
const daysAgo = n => new Date(Date.now() - n * DAY_MS);

// [title, artist, genre, techniques, rating, number of reviews, added how many days ago]
const stockSongs = [
    ['Blackwater Park', 'Opeth', 'metal', ['palm muting', 'tremolo picking', 'legato', 'power chord'], 9.4, 12, 200],
    ['The Leper Affinity', 'Opeth', 'metal', ['palm muting', 'legato', 'sweep picking', 'syncopation', 'string skipping'], 9.1, 8, 180],
    ['Master of Puppets', 'Metallica', 'metal', ['palm muting', 'power chord', 'tremolo picking', 'dead note'], 8.8, 15, 300],
    ['Holy Wars... The Punishment Due', 'Megadeth', 'metal', ['palm muting', 'string skipping', 'power chord'], 6.9, 4, 30],
    ['Ghost of Perdition', 'Opeth', 'metal', ['legato', 'palm muting', 'finger picking'], 0, 0, 2],
    ['Stairway to Heaven', 'Led Zeppelin', 'rock', ['finger picking', 'open chord', 'bend', 'vibrato'], 9.3, 20, 400],
    ['Smoke on the Water', 'Deep Purple', 'rock', ['power chord', 'palm muting'], 7.2, 9, 350],
    ["Sweet Child O' Mine", "Guns N' Roses", 'rock', ['string skipping', 'bend', 'vibrato', 'hammer on'], 8.5, 6, 120],
    ['Back in Black', 'AC/DC', 'rock', ['power chord', 'dead note', 'staccato'], 8.0, 2, 15],
    ['Wish You Were Here', 'Pink Floyd', 'rock', ['open chord', 'strumming', 'bend', 'hammer on'], 0, 0, 1],
    ['The Thrill Is Gone', 'B.B. King', 'blues', ['bend', 'vibrato', 'sliding'], 9.0, 7, 250],
    ['Pride and Joy', 'Stevie Ray Vaughan', 'blues', ['strumming', 'dead note', 'bend', 'hammer on', 'pull off'], 8.6, 5, 90],
    ['Red House', 'Jimi Hendrix', 'blues', ['bend', 'vibrato', 'sliding', 'legato'], 7.0, 3, 60],
    ['Crossroads', 'Cream', 'blues', ['bend', 'pull off', 'hammer on', 'vibrato'], 0, 0, 3],
    ['Ring of Fire', 'Johnny Cash', 'country', ['strumming', 'open chord'], 8.2, 10, 220],
    ['Folsom Prison Blues', 'Johnny Cash', 'country', ['hybrid picking', 'palm muting', 'open chord'], 7.6, 4, 45],
    ['Jolene', 'Dolly Parton', 'country', ['finger picking', 'open chord', 'hammer on'], 8.9, 3, 10],
    ['Country Boy', 'Albert Lee', 'country', ['hybrid picking', 'bend', 'staccato', 'string skipping', 'sliding'], 0, 0, 4],
    ['Superstition', 'Stevie Wonder', 'funk', ['dead note', 'syncopation', 'staccato'], 8.7, 9, 140],
    ['Thank You (Falettinme Be Mice Elf Agin)', 'Sly & the Family Stone', 'funk', ['thumping', 'syncopation', 'dead note'], 7.9, 4, 70],
    ['Give It Away', 'Red Hot Chili Peppers', 'funk', ['dead note', 'syncopation', 'strumming', 'staccato'], 6.5, 5, 25],
    ['Cissy Strut', 'The Meters', 'funk', ['syncopation', 'dead note', 'staccato'], 0, 0, 5],
    ['Autumn Leaves', 'Joseph Kosma', 'jazz', ['chord melody', 'barre chord', 'syncopation'], 8.4, 6, 160],
    ['Take Five', 'Dave Brubeck Quartet', 'jazz', ['syncopation', 'barre chord'], 7.4, 3, 55],
    ['Four on Six', 'Wes Montgomery', 'jazz', ['legato', 'syncopation', 'hybrid picking'], 9.2, 4, 35],
    ['Donna Lee', 'Charlie Parker', 'jazz', ['sweep picking', 'legato', 'string skipping'], 0, 0, 6],
];

// cover (in public/images/song-library-imgs) and YouTube link for each stock song.
// A song missing here uses the default cover; without a link the app offers a YouTube search.
const songMedia = {
    'Blackwater Park': ['blackwater-park.jpg', 'https://youtu.be/j4xCb_OU_lM'],
    'The Leper Affinity': ['leper-img.png', 'https://youtu.be/nKpIwX2P118'],
    'Wish You Were Here': ['wish-you-were-here.webp', 'https://youtu.be/K6qj09OHvjw'],
    'Ghost of Perdition': ['ghost-of-perdition.jpg', 'https://youtu.be/MDBykpSXsSE'],
    'Crossroads': ['crossroads.jpg', 'https://youtu.be/PE9HvSdcaL4'],
    'Country Boy': ['country-boy.jpg', 'https://youtu.be/k9_cY2NxawQ'],
    'Cissy Strut': ['cissy-strut.jpg', 'https://youtu.be/MXI5Nuz6OHg'],
    'Donna Lee': ['donna-lee.jpg', 'https://youtu.be/02apSoxB7B4'],
    'Jolene': ['jolene.jpg', 'https://youtu.be/Ixrje2rXLMA'],
    'Back in Black': ['back-in-black-wide.jpg', 'https://youtu.be/pAgnJDJN4VA'],
    'Give It Away': ['give-it-away.jpg', 'https://youtu.be/Mr_uHJPUlO8'],
    'Holy Wars... The Punishment Due': ['holy-wars.jpg', 'https://youtu.be/9d4ui9q7eDM'],
    'Four on Six': ['four-on-six.jpg', 'https://youtu.be/MBM7R9IgoTg'],
    'Folsom Prison Blues': ['folsom-prison-blues.jpg', 'https://youtu.be/AeZRYhLDLeU'],
    'Take Five': ['take-five.jpg', 'https://youtu.be/ryA6eHZNnXY'],
    'Red House': ['red-house.jpg', 'https://youtu.be/_whI9m0SFys'],
    'Thank You (Falettinme Be Mice Elf Agin)': ['thank-you.jpg', 'https://youtu.be/-T9vmaTI2LE'],
    'Pride and Joy': ['pride-and-joy.jpg', 'https://youtu.be/I3MTGhRC82s'],
    "Sweet Child O' Mine": ['sweet-child-o-mine.jpg', 'https://youtu.be/1w7OgIMMRc4'],
    'Superstition': ['superstition.jpg', 'https://youtu.be/ftdZ363R9kQ'],
    'Autumn Leaves': ['autumn-leaves.png', 'https://youtu.be/-Ep55S2R8ik'],
    'Ring of Fire': ['ring-of-fire-single.jpg', 'https://youtu.be/1Osyw6Svv8U'],
    'The Thrill Is Gone': ['the-thrill-is-gone.jpg', 'https://youtu.be/oica5jG7FpU'],
    'Master of Puppets': ['master-of-puppets.jpg', 'https://youtu.be/E0ozmU9cJDg'],
    'Smoke on the Water': ['smoke-on-the-water.jpg', 'https://youtu.be/dkRi0jJOFmo'],
    'Stairway to Heaven': ['stairway-to-heaven.jpg', 'https://youtu.be/QkF3oxziUI4'],
};

// day entries are [day, ...items]; an item is [technique or song title, minutes]
const stockSchedules = [
    {
        title: 'First Chords Bootcamp', level: 'beginner', focus: 'rhythm', rating: 9.0, count: 6, age: 150,
        description: 'Learn your first open chords and strum through two easy classics.',
        days: [
            ['sun', ['open chord', 15], ['strumming', 15]],
            ['tue', ['open chord', 10], ['Ring of Fire', 20]],
            ['thu', ['power chord', 10], ['Wish You Were Here', 20]],
            ['sat', ['Ring of Fire', 15], ['Wish You Were Here', 15]],
        ],
        goals: [['Switch between G, C and D at 60 bpm', 30], ['Play Ring of Fire start to finish', 60]],
    },
    {
        title: 'Blues Lead Foundations', level: 'intermediate', focus: 'lead', rating: 8.7, count: 5, age: 120,
        description: 'Bends, vibrato and slides, applied to two blues standards.',
        days: [
            ['mon', ['bend', 15], ['vibrato', 10]],
            ['wed', ['The Thrill Is Gone', 30]],
            ['fri', ['sliding', 10], ['Pride and Joy', 25]],
        ],
        goals: [['Bend in tune to the next whole step', 21]],
    },
    {
        title: 'Metal Rhythm Machine', level: 'advanced', focus: 'rhythm', rating: 8.2, count: 4, age: 90,
        description: 'Tight palm muting and fast tremolo picking for heavy rhythm playing.',
        days: [
            ['mon', ['palm muting', 20], ['Master of Puppets', 30]],
            ['wed', ['tremolo picking', 15], ['dead note', 10]],
            ['fri', ['Holy Wars... The Punishment Due', 30]],
            ['sat', ['Blackwater Park', 40]],
        ],
        goals: [['Downpick Master of Puppets at full tempo', 90]],
    },
    {
        title: 'Jazz Comping Week', level: 'intermediate', focus: 'rhythm', rating: 7.1, count: 3, age: 60,
        description: 'Barre chord shapes and chord melody over two jazz standards.',
        days: [
            ['tue', ['barre chord', 15], ['Autumn Leaves', 25]],
            ['thu', ['chord melody', 20], ['syncopation', 10]],
            ['sat', ['Take Five', 30]],
        ],
        goals: [['Comp through Autumn Leaves without stopping', 45]],
    },
    {
        title: 'Funk Groove Daily', level: 'beginner', focus: 'rhythm', rating: 0, count: 0, age: 4,
        description: 'Short daily sessions on muted strums and syncopated grooves.',
        days: [
            ['mon', ['dead note', 10], ['syncopation', 10]],
            ['tue', ['Superstition', 20]],
            ['wed', ['staccato', 10], ['Cissy Strut', 15]],
            ['thu', ['Superstition', 20]],
            ['fri', ['Cissy Strut', 20]],
        ],
        goals: [['Lock in with a drum loop for 5 minutes', 14]],
    },
    {
        title: 'Shred Lead Workout', level: 'advanced', focus: 'lead', rating: 9.4, count: 8, age: 75,
        description: 'Sweeps, legato runs and string skipping for fast lead playing.',
        days: [
            ['sun', ['sweep picking', 20], ['legato', 15]],
            ['tue', ['The Leper Affinity', 40]],
            ['thu', ['string skipping', 15], ['Donna Lee', 30]],
            ['sat', ['sweep picking', 15], ['The Leper Affinity', 30]],
        ],
        goals: [['Clean 5-string sweeps at 120 bpm', 60], ['Learn the Leper Affinity solo', 40]],
    },
    {
        title: "Country Chicken Pickin'", level: 'intermediate', focus: 'lead', rating: 0, count: 0, age: 8,
        description: 'Hybrid picking and snappy staccato country licks.',
        days: [
            ['mon', ['hybrid picking', 20], ['staccato', 10]],
            ['wed', ['Country Boy', 30]],
            ['fri', ['Folsom Prison Blues', 25]],
        ],
        goals: [],
    },
    {
        title: 'Beginner Rock Riffs', level: 'beginner', focus: 'both', rating: 8.0, count: 3, age: 30,
        description: 'Power chords and palm muting through the riffs everyone learns first.',
        days: [
            ['sun', ['power chord', 15], ['Smoke on the Water', 20]],
            ['wed', ['palm muting', 10], ['Back in Black', 25]],
            ['sat', ['Smoke on the Water', 15], ['Back in Black', 15]],
        ],
        goals: [['Play Smoke on the Water with a backing track', 30]],
    },
    {
        title: 'Fingerstyle Beginnings', level: 'beginner', focus: 'rhythm', rating: 6.8, count: 4, age: 20,
        description: 'Pick individual strings with your fingers through gentle songs.',
        days: [
            ['mon', ['finger picking', 15], ['Jolene', 20]],
            ['thu', ['finger picking', 10], ['Stairway to Heaven', 30]],
        ],
        goals: [['Play the Stairway intro cleanly', 45]],
    },
];

const isoDate = date => date.toISOString().slice(0, 10);

const songVideoId = title => {
    const link = songMedia[title]?.[1];
    if (!link) return null;
    const id = getVideoId(link);
    if (!id) throw new Error(`stock song "${title}" has an invalid YouTube link`);
    return id;
};

const buildSongs = () => stockSongs.map(([title, artist, genre, techniques, rating, count, age]) => ({
    title, artist, genre, techniques,
    img: songMedia[title] ? SONG_IMG_DIR + songMedia[title][0] : DEFAULT_SONG_IMG,
    rating, rating_count: count, rating_total: Math.round(rating * count * 10) / 10,
    videoId: songVideoId(title),
    stock: true,
    createdAt: daysAgo(age), updatedAt: daysAgo(age),
}));

// 'Country Chicken Pickin'' -> 'country-chicken-pickin.svg' in public/images/schedule-library-imgs
const scheduleCover = title => `${SCHEDULE_IMG_DIR}${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.svg`;

const buildSchedule = (s, songsByTitle) => {
    let n = 0;
    const id = () => `stock-${++n}`;
    const days = s.days.map(([day, ...entries]) => ({
        day,
        items: entries.map(([name, minutes]) => {
            if (techniques.includes(name)) return { id: id(), kind: 'technique', name, minutes };
            const song = songsByTitle.get(name);
            if (!song) throw new Error(`stock schedule "${s.title}" uses unknown song or technique "${name}"`);
            return {
                id: id(), kind: 'song', songId: String(song._id), title: song.title, artist: song.artist,
                genre: song.genre, img: song.img, techniques: song.techniques, minutes,
            };
        }),
    }));
    return {
        title: s.title, description: s.description, img: scheduleCover(s.title), level: s.level, focus: s.focus,
        days,
        goals: s.goals.map(([title, inDays]) => ({ id: id(), title, target: isoDate(new Date(Date.now() + inDays * DAY_MS)) })),
        published: true,
        rating: s.rating, rating_count: s.count, rating_total: Math.round(s.rating * s.count * 10) / 10,
        editToken: crypto.randomBytes(24).toString('hex'),
        stock: true,
        createdAt: daysAgo(s.age), updatedAt: daysAgo(s.age),
    };
};

// Replaces the previous stock data. Songs and schedules people created are left alone.
const seed = async () => {
    await Song.deleteMany({ stock: true });
    await Schedule.deleteMany({ stock: true });

    const songs = await Song.insertMany(buildSongs(), { timestamps: false });
    const songsByTitle = new Map(songs.map(song => [song.title, song]));

    // Schedule.create runs the save hook that fills in totalMinutes and genres
    const schedules = [];
    for (const s of stockSchedules) {
        const data = buildSchedule(s, songsByTitle);
        // stock data must follow the same rules as schedules sent to the API
        const { title, description, img, level, focus, days, goals, published } = data;
        const { error } = postScheduleSchema.validate({ title, description, img, level, focus, days, goals, published });
        if (error) throw new Error(`stock schedule "${s.title}" is invalid: ${error.message}`);
        const doc = new Schedule(data);
        await doc.save({ timestamps: false });
        schedules.push(doc);
    }
    return { songs: songs.length, schedules: schedules.length };
};

module.exports = { seed, stockSongs, stockSchedules, songMedia, scheduleCover };
