// Fixed option lists shared by validation, the technique library and the seed data.
// (Still on the roadmap: move these into MongoDB.)

const genres = ['rock', 'blues', 'country', 'funk', 'jazz', 'metal'];

const techniqueTypes = ['rhythm', 'lead', 'fretting hand', 'picking hand', 'chords'];

// genres: ['any'] means the technique is used across every genre
const techniqueLibrary = [
    { name: 'strumming', types: ['rhythm', 'picking hand'], genres: ['rock', 'country', 'blues', 'funk'], difficulty: 1 },
    { name: 'open chord', types: ['rhythm', 'chords', 'fretting hand'], genres: ['rock', 'country', 'blues'], difficulty: 1 },
    { name: 'power chord', types: ['rhythm', 'chords'], genres: ['rock', 'metal'], difficulty: 1 },
    { name: 'sliding', types: ['lead', 'fretting hand'], genres: ['blues', 'country', 'rock'], difficulty: 1 },
    { name: 'dead note', types: ['rhythm', 'fretting hand'], genres: ['funk', 'rock', 'metal'], difficulty: 2 },
    { name: 'hammer on', types: ['lead', 'fretting hand'], genres: ['any'], difficulty: 2 },
    { name: 'pull off', types: ['lead', 'fretting hand'], genres: ['any'], difficulty: 2 },
    { name: 'bend', types: ['lead', 'fretting hand'], genres: ['blues', 'rock', 'country'], difficulty: 2 },
    { name: 'vibrato', types: ['lead', 'fretting hand'], genres: ['any'], difficulty: 2 },
    { name: 'palm muting', types: ['rhythm', 'picking hand'], genres: ['metal', 'rock'], difficulty: 2 },
    { name: 'staccato', types: ['rhythm', 'picking hand'], genres: ['funk', 'country'], difficulty: 2 },
    { name: 'barre chord', types: ['rhythm', 'chords', 'fretting hand'], genres: ['any'], difficulty: 3 },
    { name: 'syncopation', types: ['rhythm'], genres: ['funk', 'jazz'], difficulty: 3 },
    { name: 'tremolo picking', types: ['lead', 'picking hand'], genres: ['metal'], difficulty: 3 },
    { name: 'finger picking', types: ['rhythm', 'picking hand'], genres: ['country', 'blues', 'jazz'], difficulty: 3 },
    { name: 'legato', types: ['lead', 'fretting hand'], genres: ['rock', 'metal', 'jazz'], difficulty: 4 },
    { name: 'hybrid picking', types: ['lead', 'rhythm', 'picking hand'], genres: ['country', 'jazz'], difficulty: 4 },
    { name: 'thumping', types: ['rhythm', 'picking hand'], genres: ['funk'], difficulty: 4 },
    { name: 'string skipping', types: ['lead', 'picking hand'], genres: ['metal', 'rock'], difficulty: 4 },
    { name: 'sweep picking', types: ['lead', 'picking hand'], genres: ['metal', 'jazz'], difficulty: 5 },
    { name: 'chord melody', types: ['chords', 'lead'], genres: ['jazz'], difficulty: 5 },
];

const techniques = techniqueLibrary.map(t => t.name);

// earlier versions stored these misspelled names on songs
const techniqueAliases = {
    'tremelo picking': 'tremolo picking',
    'legatto': 'legato',
    'staccoto': 'staccato',
};

const days = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const levels = ['beginner', 'intermediate', 'advanced'];
const focuses = ['lead', 'rhythm', 'both'];

module.exports = { genres, techniques, techniqueTypes, techniqueLibrary, techniqueAliases, days, levels, focuses };
