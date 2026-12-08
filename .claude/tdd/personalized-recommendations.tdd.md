# TDD evidence: personalized recommendations (no ML), Option A

Source plan: inline `/ecc:plan` output in the session of 2026-12-07 (council advice: personalize, fix weights, filter in SQL, log interactions; no ML).
Branch: `feature/personalized-recommendations` (based on `recommendation-engine`).

## User journeys
1. As a signed-in listener, I want recommendations shaped by my favorites, so that I find new music close to my taste.
2. As any listener, I want lesser-known songs to rank meaningfully higher within a genre, so that the app surfaces new artists.
3. As a listener, I want to save a recommended song, so that future recommendations learn from it.
4. As the team, we want shown, favorited and played songs logged, so that recommendation quality can be measured before considering ML.

## RED / GREEN log
| Phase | RED commit | RED result | GREEN commit | GREEN result |
|---|---|---|---|---|
| 1 Engine scoring | eeec38c | 28 failed, 26 passed (pytest) | 22d9f96 | 54 passed, src coverage 98% |
| 2 Token auth + /me/favorites | 6363745 | both suites fail: modules missing | a333a5e | 140 passed (jest) |
| 3+4 Personalization, SQL filter, events | a41b729 | 21 failed, 21 passed | 28461dc | 165 passed; then 0e9324a: 166, coverage 93.5% stmts |
| 5 Frontend | 766edcf | 6 failed, 6 passed (vitest) | 69ec095 | 36 passed, lint clean, build ok |

## What the tests guarantee
| # | Guarantee | Test |
|---|---|---|
| 1 | Within a genre, popularity 10 beats popularity 90 by 16 points; genre-only beats an obscure mood-only match | recommendation-engine/tests/test_scoring.py |
| 2 | "hip-hop" = "Hip Hop"; a shared genre word earns 25; unrelated genres are not matched | test_scoring.py |
| 3 | Malformed rows are skipped; at most 2 songs per artist | test_scoring.py, test_api.py |
| 4 | Favorites excluded (int and string ids); genre/mood share, artist and tempo affinity | test_personalization.py |
| 5 | Tokens must be ES256/RS256, right issuer and audience, unexpired, with sub and email; HS256 rejected | backend/tests/supabaseToken.test.js |
| 6 | /me routes require a valid token and act only on the token's user; backend user created on first sign-in | backend/tests/meFavorites.test.js |
| 7 | Guests: one capped candidate query, no profile, no events; signed-in: preferences as defaults, favorites as profile, impressions with positions | backend/tests/recommendationPersonalization.test.js |
| 8 | Failed event logging never fails the request; play events are validated (type, songId, position 0-49) | recommendationPersonalization / recommendationAuth tests |
| 9 | Discover page sends the token, supports Any, saves favorites, reports failures | frontend/UI/src/tests/DiscoverMusic.test.jsx |

## Checked outside the unit tests
- Candidate SELECT and the event INSERT's `unnest` form were run read-only against the Supabase database.

## Known gaps
- Frontend coverage was not measured (`@vitest/coverage-v8` not installed).
- Schema changes in supabase/setup.sql are not yet applied to the live database, so there was no end-to-end run.
- No rate limiting on `POST /api/v1/recommendations/events` (the app has none).
