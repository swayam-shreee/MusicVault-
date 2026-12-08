# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

MusicVault is a music recommendation app that favors lesser-known artists over mainstream tracks. It is a monorepo with three independently built and tested parts, and no root-level package manager:

- `backend/`: Express 5 REST API (CommonJS, Node 20 in CI), PostgreSQL via `pg`
- `frontend/UI/`: React 19 + Vite SPA (ESM, Node 22 in CI), Supabase for auth
- `recommendation-engine/`: Python 3.12 FastAPI ranking service

## Commands

Run each command from its component directory.

**Backend** (`backend/`)
```bash
npm install
npm run dev                          # nodemon src/server.js (port from PORT, default 3001)
npm test -- --runInBand              # what CI runs
npx jest tests/songs.test.js         # single file
npx jest -t "returns songs"          # single test by name
node --check src/app.js              # CI syntax check
```

**Frontend** (`frontend/UI/`)
```bash
npm install
npm run dev
npm run lint                         # eslint; CI fails on lint errors
npm test                             # vitest run --environment jsdom
npx vitest run src/tests/Login.test.jsx --environment jsdom   # single file
npm run build
npm audit --audit-level=high         # CI security gate; high+ vulns fail the build
node scripts/test-rls.mjs            # manual Supabase RLS check; reads frontend/UI/.env
```

**Recommendation engine** (`recommendation-engine/`)
```bash
python -m pip install -r requirements-dev.txt
python -m pytest -v
python -m pytest tests/test_recommender.py::test_name
uvicorn src.api:app --port 8000      # the backend expects it at http://127.0.0.1:8000
```
Run it from `recommendation-engine/`, because modules import as `src.*` (e.g. `from src.recommender import ...`).

CI (`.github/workflows/ci.yml`) runs all three suites plus the frontend build and `npm audit` on PRs to `main`.

## Architecture

**Request flow for recommendations:** frontend → `GET /api/v1/recommendations` (backend, optional `Authorization: Bearer <Supabase access token>`) → `recommendationService`. For a signed-in user it first loads `user_preferences` (first saved genre/mood become default filters) and `favorite_songs`. It then selects candidate songs in SQL (songs sharing a normalized genre word or the mood; no filter when neither is given), least-popular first, capped at 500 → POSTs them plus `profile: { favorites }` to the Python engine's `/rank` (URL from `RECOMMENDATION_ENGINE_URL`, 5s timeout) → logs an `impression` event per returned song for signed-in users → returns `data.recommendations`. The Python engine holds no data of its own for `/rank`; it only scores what it receives. Scoring lives in `recommendation-engine/src/scoring.py`: genre exact +45 / shared genre word +25, mood +20, discovery 0–20 (lower `popularity` scores higher), plus taste from favorites (genre share ×6, mood share ×4, favorite artist +5, tempo within 40 BPM of the favorites' median up to +5). When genre or mood is requested, songs matching neither are dropped. Favorited songs are excluded, at most 2 songs per artist are returned, and rows without an `id` are skipped. Text is normalized the same way in Python, the backend JS and SQL (lowercase, hyphens/underscores/slashes → spaces); keep them in sync. Its `GET /recommendations` endpoint ranks the fixture `tests/fixtures/songs.json` instead and serves as a standalone demo/test path.

**Backend layering:** `routes/` → `controllers/` (parse and validate input, call `next(error)` on failure) → `services/` (SQL via the shared `pool` from `config/database.js`, external HTTP calls). `app.js` builds the Express app without listening, and `server.js` adds dotenv, a DB ping and `listen`. Tests import `app.js` directly with supertest. The server still starts if the DB is unreachable.

**API conventions:**
- REST resources live under `/api/v1/*` (`songs`, `users`, `me`, `recommendations`, `health`). The Spotify routes are unversioned: `/api/auth/spotify` (OAuth redirect/callback) and `/api/spotify`.
- Auth: `middleware/authenticate.js` verifies Supabase access tokens (ES256/RS256 via the project JWKS, using `jose` v5 because the backend is CommonJS) and sets `req.user = { id, authUserId }`, creating the backend `users` row on first sign-in (`users.auth_user_id` → `auth.users.id`). `optionalAuth` serves guests but rejects a bad token with 401; `requireAuth` protects `/api/v1/me/*` (favorites GET/POST/DELETE) and `POST /api/v1/recommendations/events` (client-reported `play` events). The older `/api/v1/users/:userId/*` routes do not check identity.
- Errors go through `middleware/errorHandler.js`: it returns `{ error, requestId }`, uses `err.status` when that is 4xx/5xx, and masks every 5xx as "Internal server error". The `requestId` middleware runs first, and `securityLogger`/`services/securityMonitor.js` log security events.
- Spotify OAuth tokens and the `state` value live in `express-session` (`req.session.spotifyAccessToken`, etc.). `spotifyTrackNormalizer.js` maps Spotify API tracks to the app's song shape.

**Backend tests mock the database** with `jest.mock("../src/config/database", () => ({ query: jest.fn() }))` and chain `mockResolvedValueOnce` in the order the service runs its queries. For example, `getSongs` runs a COUNT query first and then the page query. No test needs a real Postgres. Recommendation tests mock `fetch` for the Python engine.

**Frontend:**
- There is no router. `App.jsx` switches pages through a `page` state string and passes navigation callbacks (`goToLogin`, `goToDashboard`, …) as props.
- Auth (sign up, login, password reset, recovery) uses `supabase.auth` directly from `src/lib/supabase.js`. A `PASSWORD_RECOVERY` auth event routes to `ResetPassword`.
- Song and recommendation data comes from the Express backend at `VITE_API_BASE_URL` (default `http://localhost:3001`). `src/lib/api.js` (`apiFetch`, `getAccessToken`) adds the Supabase access token for signed-in calls; `DiscoverMusic.jsx` uses it.
- `pages/` holds full screens, `Dashcomponents/` holds pieces of the dashboard, and tests live in `src/tests/`.

**Data:** The Supabase `profiles` table (`id` → `auth.users.id`, unique `username`) uses RLS `auth.uid() = id`; see `docs/database-auth.md`. The backend's tables are defined in `supabase/setup.sql`: `songs`, `global_top_100` (`song_id` → `songs.id`), `users` (bigint ids, `auth_user_id` links to Supabase Auth), `user_preferences`, `favorite_songs`, and `recommendation_events` (`impression` / `favorite` / `play`, with position and request id). Event logging that happens as a side effect never fails the request (`recordEventsSafely`).

## Environment

- `backend/.env`: see `.env.example` (`PORT`, `DB_*`, `DB_SSL`, `SPOTIFY_*`, `SESSION_SECRET`, `SUPABASE_URL` for token verification, optional `RECOMMENDATION_ENGINE_URL`).
- `frontend/UI/.env`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, optional `VITE_API_BASE_URL`.
