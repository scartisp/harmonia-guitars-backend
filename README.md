# Harmonia Guitars — Backend

REST API for [Harmonia Guitars](https://github.com/scartisp/harmonia-guitars-frontend), a web app for guitarists to build weekly practice schedules around the songs, techniques and genres they want to learn.

Built with **Node.js, Express 5, MongoDB (Mongoose), Multer and Joi**, and tested with **Jest and Supertest** against an in-memory MongoDB.

## Features

- **Song library CRUD.** Create, read, update and delete songs over a JSON/multipart REST API.
- **Reviews.** Songs and schedules take 1-10 reviews. The server keeps the count and total and stores the average to one decimal place. New songs start unrated.
- **Practice schedules.** Days with timed songs and techniques, goals with target dates, level (beginner/intermediate/advanced) and focus (lead/rhythm/both). Total time and genres are worked out on every save.
- **Publishing without accounts.** Creating a schedule returns a secret edit token. Only requests carrying that token (`x-edit-token` header) can change, unpublish or delete the schedule.
- **Images stored in MongoDB.** Uploads are kept in an `images` collection and served from `/api/images/:id` with long-lived cache headers, so they survive restarts and redeploys on hosts with a temporary disk (like Render's free tier). JPEG, PNG, WebP and GIF up to 5 MB; SVG is refused because it can carry scripts. The app shrinks images before uploading them.
- **Validation.** Joi schemas for songs and schedules: known genres, techniques and days only, at most 5 techniques per song, sensible limits on minutes and list sizes.
- **YouTube links.** Accepts watch, `youtu.be`, Shorts, embed, live, mobile and YouTube Music links and stores only the 11-character video ID.
- **Technique library.** Every technique has types (rhythm, lead, fretting hand, picking hand, chords), genres and a 1-5 difficulty.
- **Stock data.** `npm run seed` adds 26 songs and 9 schedules. Re-running it replaces only the stock data.

## API

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/songs` | All songs, newest first |
| `GET` | `/api/songs/:id` | One song (`404` if not found) |
| `POST` | `/api/songs` | Create a song (multipart form, see below) |
| `PATCH` | `/api/songs/:id` | Update any subset of a song's fields |
| `DELETE` | `/api/songs/:id` | Delete a song and its uploaded image |
| `POST` | `/api/songs/:id/reviews` | Add a review: `{ "rating": 1-10 }` |
| `GET` | `/api/schedules` | All published schedules, newest first |
| `GET` | `/api/schedules/:id` | One schedule (unpublished ones only with their edit token) |
| `POST` | `/api/schedules` | Create a schedule (JSON); the response includes `editToken` |
| `PATCH` | `/api/schedules/:id` | Update a schedule; needs `x-edit-token` |
| `DELETE` | `/api/schedules/:id` | Delete a schedule; needs `x-edit-token` |
| `POST` | `/api/schedules/:id/reviews` | Add a review: `{ "rating": 1-10 }` |
| `POST` | `/api/images` | Upload an image (multipart field `img`); returns `{ "img": "api/images/<id>" }` |
| `GET` | `/api/images/:id` | An uploaded image |
| `GET` | `/api/genres` | Allowed genres |
| `GET` | `/api/techniques` | Allowed technique names |
| `GET` | `/api/techniques/library` | Technique types, and each technique's types, genres and difficulty |

`POST /api/songs` fields (`multipart/form-data`):

| Field | Required | Notes |
| --- | --- | --- |
| `title` | yes | |
| `artist` | yes | |
| `genre` | yes | one of `/api/genres` |
| `link` | yes | any YouTube video link |
| `img` | yes | JPEG, PNG, WebP or GIF, max 5 MB |
| `techniques` | no | repeat the field for each technique; max 5, from `/api/techniques` |

`PATCH` takes the same fields, all optional. Send `techniques` with an empty value to clear them.

A schedule (JSON) looks like this; everything but `title` is optional on `POST`:

```json
{
  "title": "Blues Lead Foundations",
  "description": "Bends, vibrato and slides",
  "img": "api/images/<id>",
  "level": "intermediate",
  "focus": "lead",
  "published": true,
  "days": [
    { "day": "mon", "items": [
      { "kind": "technique", "name": "bend", "minutes": 15 },
      { "kind": "song", "songId": "<id>", "title": "The Thrill Is Gone", "artist": "B.B. King",
        "genre": "blues", "img": "images/...", "techniques": ["bend", "vibrato"], "minutes": 30 }
    ] }
  ],
  "goals": [{ "title": "Bend in tune", "target": "2027-01-15" }]
}
```

Song items keep a copy of the song's details, so a schedule still reads correctly if the song is later edited or deleted.

## Running locally

Requires Node.js 20+.

**Without a database** (quickest): `npm run dev:memory` starts the API on `http://localhost:3002` against a throwaway in-memory MongoDB filled with the stock data. Nothing is saved when it stops.

**With your database:**

```bash
npm install
cp .env.example .env   # then set MONGODB_URI
npm run seed           # optional: add the stock songs and schedules
npm run dev            # restarts on file changes
```

On start the server also updates songs saved by older versions (text ratings, misspelled technique names, missing timestamps). Opening `http://localhost:3002` in a browser shows a page that lists the endpoints.

## Tests

```bash
npm test
```

- `tests/getVideoId.test.js`: YouTube link parsing
- `tests/songSchemas.test.js`: Joi validation rules for songs
- `tests/songs.api.test.js`: song, review, image and technique endpoints
- `tests/schedules.api.test.js`: schedule endpoints, edit tokens, the seed data and the start-up migration

The API tests run against an in-memory MongoDB, so they never touch real data. The first run downloads a MongoDB binary.

## Project structure

```
index.js                          connects to MongoDB, updates old data, starts the server
scripts/seed.js                   adds the stock data to the database in MONGODB_URI
scripts/dev-memory.js             runs the API on an in-memory database with stock data
src/app.js                        builds the Express app (no DB or port, so tests can use it)
src/routes/                       songs, schedules and images endpoints
src/models/                       Mongoose models: song, schedule, image
src/validation/                   Joi schemas for songs and schedules
src/data/catalog.js               genres, techniques and the technique library
src/seed/seed.js                  stock songs and schedules
src/migrate.js                    brings data from older versions up to date
src/utils/                        image storage, reviews, YouTube link parser
tests/                            Jest + Supertest tests
```

## Roadmap

- [x] Song library: create, read, update, delete, image uploads, validation, tests
- [x] Song and schedule reviews
- [x] Technique library (type, genre, difficulty)
- [x] Practice schedules: days, timed songs and techniques, goals, publishing
- [x] Images stored in MongoDB, so they survive redeploys
- [ ] Store genres and techniques in MongoDB instead of fixed lists
- [ ] User accounts, with songs and schedules per user
