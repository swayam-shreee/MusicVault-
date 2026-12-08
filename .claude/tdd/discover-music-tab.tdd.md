# TDD evidence: Discover Music sidebar tab

Source plan: inline `/ecc:plan` output in the session of 2026-12-07 (add a sidebar tab, a page heading, and a restyle to the dashboard theme; the recommendation integration already existed).
Branch: `feature/personalized-recommendations`.

## User journeys
1. As a signed-in listener, I want a Discover Music tab in the left navigation, so that I can reach recommendations from the dashboard.
2. As a listener on that tab, I want a clear "Discover Music" heading with Genre and Mood dropdowns and a Generate Recommendations button, so that I can request ranked songs from the recommendation engine.
3. As a listener, I want the tab to look like the rest of the dashboard.

## RED / GREEN log
| Phase | Commit | Command | Result |
|---|---|---|---|
| RED | 0e3fef9 | `npx vitest run src/tests/Sidebar.test.jsx src/tests/DiscoverMusic.test.jsx --environment jsdom` | 5 failed, 12 passed: "Unable to find" the Discover Music button and the h1 |
| GREEN | c1d5625 | `npm test` | 7 files, 41 passed |
| Refactor (CSS only) | f0d6bac | `npm test`, `npm run lint`, `npm run build` | 41 passed, lint clean, build ok |

## What the tests guarantee
| # | Guarantee | Test | Type | Result |
|---|---|---|---|---|
| 1 | The sidebar renders a Discover Music button | `Sidebar.test.jsx: shows a Discover Music navigation button` | unit | PASS |
| 2 | Clicking it calls `onSectionChange("discover")`, which Dashboard maps to `<DiscoverMusic />` | `Sidebar.test.jsx: switches to the discover section…` | unit | PASS |
| 3 | The active tab sets `aria-current="page"`, and other tabs don't | `Sidebar.test.jsx` (two tests) | unit | PASS |
| 4 | The page shows an h1 "Discover Music" | `DiscoverMusic.test.jsx: shows a Discover Music page heading` | unit | PASS |
| 5 | Genre/Mood dropdowns, the Generate button, the API call to `/api/v1/recommendations`, error, empty and favorite states | existing 12 `DiscoverMusic.test.jsx` tests | unit/integration (fetch mocked) | PASS |

## Coverage and known gaps
- No coverage tool is installed in `frontend/UI` (`@vitest/coverage-v8` is absent), so no coverage figure was measured. Every changed line of JSX is exercised by the tests above.
- No test covers the CSS restyle. It was checked with the build only, not visually in a browser.
- No E2E test: the dashboard requires a Supabase login, and the full flow needs the backend, Postgres and the Python engine running.
- Dashboard → DiscoverMusic routing (`activeSection === "discover"`) predates this change and has no Dashboard-level test.
