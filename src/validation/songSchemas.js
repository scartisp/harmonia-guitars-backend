const Joi = require('joi');
const getVideoId = require('../utils/getVideoId');
const { genres, techniques, techniqueAliases } = require('../data/catalog');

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

const fixTechniqueName = name => techniqueAliases[name] ?? name;

// The edit form sends techniques='' when every technique was removed: turn that
// into an empty list so it clears them instead of failing validation.
// Old misspelled technique names are mapped to the current ones.
const normalizeSongBody = body => {
    const normalized = { ...body };
    if (normalized.techniques === '') normalized.techniques = [];
    else if (Array.isArray(normalized.techniques)) normalized.techniques = normalized.techniques.map(fixTechniqueName);
    else if (typeof normalized.techniques === 'string') normalized.techniques = fixTechniqueName(normalized.techniques);
    return normalized;
};

module.exports = { genres, techniques, MAX_TECHNIQUES, postSongSchema, patchSongSchema, normalizeSongBody };
