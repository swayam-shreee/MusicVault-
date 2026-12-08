# Recommendation Engine Overview

**Summary:** The engine works end to end, but it is a simple scoring rule, not machine learning. It is a solid first version that still needs work before it could be called finished.

## 1. Is it done and working?

Yes, at a basic level. The whole path is wired up and tested:

- **Frontend:** the Discover tab in [Dashboard.jsx](../frontend/UI/src/pages/Dashboard.jsx) (line 129) renders [DiscoverMusic.jsx](../frontend/UI/src/pages/DiscoverMusic.jsx). The user picks a genre and a mood, and the page calls the backend.
- **Backend:** the request goes to `GET /api/v1/recommendations`, handled by [recommendationController.js](../backend/src/controllers/recommendationController.js) and then [recommendationService.js](../backend/src/services/recommendationService.js).
- **Engine:** the backend POSTs to the Python engine's `/rank` endpoint in [api.py](../recommendation-engine/src/api.py), which calls `get_recommendations` in [recommender.py](../recommendation-engine/src/recommender.py).

All 27 engine tests pass, and CI runs them on every PR. (The full app was not tested against a real database.)

## 2. How it works

The core is one function of about 70 lines in [recommender.py](../recommendation-engine/src/recommender.py).

1. **Input:** on every request, the backend sends every row of the Postgres `songs` table, plus the user's genre and mood. The engine stores no data of its own.
2. **Scoring:** each song gets:
   - **+60** for a genre match (ignores case and extra spaces)
   - **+30** for a mood match
   - **0–10** "discovery bonus" = `(100 − popularity) / 10`. If popularity is missing, the bonus is 5.
3. **Filtering:** if the user gave a genre or mood and the song matches neither, the song is dropped. Duplicate IDs are also dropped.
4. **Output:** songs are sorted by score (ID breaks ties, so the order is always the same), then cut to `limit` (1–50).

Because the discovery bonus is at most 10 points, a genre or mood match always beats being obscure. Obscurity only reorders songs that match equally well. This is deliberate, and a test checks it.

There is also a `GET /recommendations` endpoint that ranks a fixture file ([songs.json](../recommendation-engine/tests/fixtures/songs.json)) instead of real data. It is only a demo and test path.

## 3. Does it use machine learning?

**No.** It is a hand-written, rule-based content filter:

- no model
- no training
- no learning from users
- no similarity calculation

Its only dependencies are FastAPI and uvicorn. The git history calls it "content-based", which is accurate only in the sense that it matches on song attributes.

## 4. What's left to do

### Bugs and robustness

- **Malformed songs crash the request.** A song with no `id`, or a non-numeric `popularity` (such as `"high"`), makes `/rank` return a 500 error. Both were confirmed. One bad database row would break recommendations for everyone.
- **No preferences returns everything.** With no genre and no mood, every song is returned, ranked only by obscurity. This may or may not be intended.

### Scalability

- The backend runs `SELECT ... FROM songs` with no `WHERE` clause and sends every song over HTTP on every request. Fine for a demo, but it won't scale. Fix: filter in SQL first, or let the engine read from the database or a cache itself.
- The backend gives the engine a 5-second timeout. Any engine failure becomes a 500 for the user, with no fallback.

### Product gaps (the work to make it a real recommender)

- **No personalisation.** The backend already has `user_preferences` and `favorite_songs` tables (see [userService.js](../backend/src/services/userService.js), line 52), but the engine ignores them. Every user who picks the same genre and mood gets the same results.
- **Exact match only.** "rock" does not match "alt-rock" or "indie rock". The frontend offers `hip-hop`, which only works if the database spells it exactly that way.
- **Columns are fetched but unused.** `tempo`, `artist` and `album` are queried but don't affect the score. There is no rule for artist diversity.
- **Spotify isn't connected.** [spotifyTrackNormalizer.js](../backend/src/services/spotifyTrackNormalizer.js) produces Spotify `popularity`, but nothing feeds Spotify tracks into the engine. The normalizer also outputs no `genre` or `mood`, which are the engine's main signals.
- **No evaluation.** There is no way to measure whether recommendations are good, and no feedback loop.

## 5. Other things worth knowing

- **No database schema in the repo.** There are no `.sql` files or migrations. The `songs`, `user_preferences` and `favorite_songs` tables are only described indirectly by the queries. You will need database access or a schema dump to know what `genre`, `mood` and `popularity` actually contain.
- **Configuration:** the engine URL comes from `RECOMMENDATION_ENGINE_URL` and must include `/rank`. The default is `http://127.0.0.1:8000/rank`.
- **Running it:** run it from the `recommendation-engine/` folder, because imports use `src.*`. There is no Dockerfile or deploy setup.
- **Thin docs:** the engine has no README. The best documentation is [test_recommender.py](../recommendation-engine/tests/test_recommender.py), which spells out the scoring rules.
- **Small cleanups:**
  - [test_smoke.py](../recommendation-engine/tests/test_smoke.py) is a placeholder (`assert 1 + 1 == 2`).
  - A deprecation warning (`httpx` with the test client) will need a dependency bump at some point.
- **History:** the engine was built in 5 commits during "sprint 3" (CI still references a `sprint3-recommendation-integration` branch). It looks like a sprint deliverable, not a system tuned on real use.

## Suggested priorities

1. Make `/rank` skip bad rows instead of failing.
2. Push filtering into SQL.
3. Use `user_preferences` and `favorite_songs` for personalisation.

Real machine learning (such as audio-feature similarity or learning from user behaviour) only makes sense after these, once there is enough data to learn from.

## Update (December 2026): personalization without ML

A four-voice review concluded that ML is premature: there was no interaction data to learn from, and engagement-trained models tend to favor popular songs, which works against MusicVault's goal. The suggested priorities above are now done:

- **`/rank` skips bad rows.** Rows without an `id`, and non-object rows, are skipped. A non-numeric popularity gets the neutral discovery bonus.
- **Filtering happens in SQL.** The backend sends only songs that share a genre word or the mood, least-popular first, capped at 500.
- **Personalization.** The backend now verifies Supabase logins. Signed-in users' favorites are sent to the engine as a taste profile, and saved preferences fill in missing genre/mood filters. Favorites can be saved from the Discover page.
- **Discovery has real weight.** Within one genre, the gap between a popularity-10 song and a popularity-90 song is now 16 points (was 8). At most 2 songs per artist are returned.
- **Feedback loop.** `recommendation_events` records impressions, favorites and plays, so recommendation quality can be measured before considering ML.

The full scoring rules are in `recommendation-engine/src/scoring.py` and in CLAUDE.md.
