# Harmonia Guitars — Backend

REST API for [Harmonia Guitars](https://github.com/scartisp/harmonia-guitars-frontend), a web app for guitarists to build weekly practice schedules around the songs, techniques and genres they want to learn.

Built with **Node.js, Express 5, MongoDB (Mongoose), Multer and Joi**, and tested with **Jest and Supertest** against an in-memory MongoDB.

> **Status: in progress.** The song library is fully working end to end. Techniques, practice schedules and user accounts are next (see [Roadmap](#roadmap)).

## Features

- **Song library CRUD.** Create, read, update and delete songs over a JSON/multipart REST API.
- **Image uploads.** Multer accepts image files up to 5 MB and gives each upload a unique filename. Old images are deleted when a song's image is replaced or the song is removed. A request that fails validation doesn't leave its upload behind.
- **Validation.** Joi schemas shared between create and update: required versus optional fields, genres and techniques limited to known values, and at most 5 unique techniques per song.
- **YouTube links.** Accepts watch, `youtu.be`, Shorts, embed, live, mobile and YouTube Music links and stores only the 11-character video ID.
- **Partial updates.** `PATCH` changes only the fields that were sent.

## API

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/songs` | All songs |
| `GET` | `/api/songs/:id` | One song (`404` if not found) |
| `POST` | `/api/songs` | Create a song (multipart form, see below) |
| `PATCH` | `/api/songs/:id` | Update any subset of a song's fields |
| `DELETE` | `/api/songs/:id` | Delete a song and its uploaded image |
| `GET` | `/api/genres` | Allowed genres |
| `GET` | `/api/techniques` | Allowed techniques |

`POST /api/songs` fields (`multipart/form-data`):

| Field | Required | Notes |
| --- | --- | --- |
| `title` | yes | |
| `artist` | yes | |
| `genre` | yes | one of `/api/genres` |
| `link` | yes | any YouTube video link |
| `img` | yes | image file, max 5 MB |
| `techniques` | no | repeat the field for each technique; max 5, from `/api/techniques` |

`PATCH` takes the same fields, all optional. Send `techniques` with an empty value to clear them.

## Running locally

Requires Node.js 20+ and a MongoDB connection string (for example a free MongoDB Atlas cluster).

```bash
npm install
cp .env.example .env   # then set MONGODB_URI
npm run dev            # restarts on file changes
```

The API listens on `http://localhost:3002` (or `PORT`). Opening that address in a browser shows a page that lists the endpoints.

## Tests

```bash
npm test
```

- `tests/getVideoId.test.js`: YouTube link parsing
- `tests/songSchemas.test.js`: Joi validation rules
- `tests/songs.api.test.js`: every endpoint, run against an in-memory MongoDB with a temporary upload folder, so tests never touch real data. The first run downloads a MongoDB binary.

## Project structure

```
index.js                     connects to MongoDB and starts the server
src/app.js                   builds the Express app (no DB or port, so tests can use it)
src/routes/songs.js          song endpoints and image upload handling
src/models/song.js           Mongoose model
src/validation/songSchemas.js  Joi schemas, genre and technique lists
src/utils/getVideoId.js      YouTube link parser
tests/                       Jest + Supertest tests
```

## Roadmap

- [x] Song library: create, read, update, delete, image uploads, validation, tests
- [ ] Store genres and techniques in MongoDB instead of fixed lists
- [ ] Technique library endpoints (type, genre, difficulty)
- [ ] Practice schedules: days, timed songs and techniques, goals
- [ ] User accounts and authentication, with songs and schedules per user
- [ ] Song ratings
- [ ] Move image storage to a cloud bucket (the host's disk is wiped on redeploy)
