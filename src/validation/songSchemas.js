const Joi = require('joi');
const getVideoId = require('../utils/getVideoId');

//!temporary lists, will move into the database later
const genres = ['rock', 'blues', 'country', 'funk', 'jazz', 'metal'];
const techniques = [...new Set(['strumming', 'dead note', 'open chord', 'hammer on',
    'pull off', 'sweep picking', 'bend', 'tremelo picking', 'legatto', 'syncopation',
    'staccoto', 'hybrid picking', 'palm muting', 'power chord', 'sliding', 'finger picking',
    'thumping', 'string skipping', 'vibrato'])];

const MAX_TECHNIQUES = 5;

const songFields = {
    title: Joi.string().trim().min(1),
    artist: Joi.string().trim().min(1),
    genre: Joi.string().valid(...genres),
    // multipart forms send one technique as a plain string, several as an array;
    // .single() accepts both
    techniques: Joi.array().items(Joi.string().valid(...techniques)).single().unique().max(MAX_TECHNIQUES),
    link: Joi.string().custom((value, helpers) =>
        getVideoId(value) ? value : helpers.error('any.invalid')
    ).messages({ 'any.invalid': 'link must be a YouTube video URL' })
};

const postSongSchema = Joi.object({
    ...songFields,
    title: songFields.title.required(),
    artist: songFields.artist.required(),
    genre: songFields.genre.required(),
    link: songFields.link.required(),
    techniques: songFields.techniques.default([]),
});

const patchSongSchema = Joi.object(songFields);

// The edit form sends techniques='' when every technique was removed.
// Turn that into an empty list so it clears the song's techniques instead of failing validation.
const normalizeSongBody = body => {
    const normalized = { ...body };
    if (normalized.techniques === '') normalized.techniques = [];
    return normalized;
};

module.exports = { genres, techniques, MAX_TECHNIQUES, postSongSchema, patchSongSchema, normalizeSongBody };
