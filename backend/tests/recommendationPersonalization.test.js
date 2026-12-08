jest.mock("../src/config/database", () => ({
  query: jest.fn(),
}));

const pool = require("../src/config/database");
const recommendationService = require("../src/services/recommendationService");

const USER_ID = "42";
const REQUEST_ID = "req-123";

const CANDIDATES = [
  { id: "3", title: "Rock Horizon", artist: "Granite Owls", genre: "rock", mood: "calm", tempo: 96, popularity: 18 },
  { id: "9", title: "Cartwheel", artist: "Kiko Bloom", genre: "pop", mood: "happy", tempo: 124, popularity: 8 },
];

const FAVORITES = [
  { id: "5", title: "Blue Evening", artist: "Tomas Reyes Trio", genre: "jazz", mood: "calm", tempo: 84 },
];

function engineReturns(recommendations) {
  global.fetch.mockResolvedValue({
    ok: true,
    json: async () => ({ recommendations, total: recommendations.length }),
  });
}

function engineBody() {
  return JSON.parse(global.fetch.mock.calls[0][1].body);
}

function mockSignedInQueries({ preferences = null, favorites = FAVORITES } = {}) {
  pool.query
    .mockResolvedValueOnce({ rows: preferences ? [preferences] : [] })
    .mockResolvedValueOnce({ rows: favorites })
    .mockResolvedValueOnce({ rows: CANDIDATES })
    .mockResolvedValueOnce({ rows: [] });
}

describe("Recommendation personalization", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.resetAllMocks();
    global.fetch = jest.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  describe("guests", () => {
    test("run one capped candidate query, send no profile and log no events", async () => {
      pool.query.mockResolvedValueOnce({ rows: CANDIDATES });
      engineReturns(CANDIDATES);

      await recommendationService.getRecommendations({ genre: "rock" });

      expect(pool.query).toHaveBeenCalledTimes(1);
      const [sql, params] = pool.query.mock.calls[0];
      expect(sql).toMatch(/LIMIT \$\d+/);
      expect(params).toContain(500);
      expect(engineBody().profile).toBeUndefined();
    });

    test("filter candidates by normalized genre words and mood in SQL", async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });
      engineReturns([]);

      await recommendationService.getRecommendations({ genre: " Hip-Hop ", mood: "Calm" });

      const [sql, params] = pool.query.mock.calls[0];
      expect(sql).toMatch(/WHERE/);
      expect(sql).toMatch(/&&/);
      expect(params).toEqual(expect.arrayContaining([["hip", "hop"], "calm"]));
    });

    test("skip the WHERE clause when no genre or mood is requested", async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });
      engineReturns([]);

      await recommendationService.getRecommendations();

      expect(pool.query.mock.calls[0][0]).not.toMatch(/WHERE/);
    });

    test("prefer lesser-known songs when the candidate cap applies", async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });
      engineReturns([]);

      await recommendationService.getRecommendations();

      expect(pool.query.mock.calls[0][0]).toMatch(/ORDER BY popularity ASC NULLS LAST/);
    });
  });

  describe("signed-in users", () => {
    test("send favorites as the profile and log impressions with positions", async () => {
      mockSignedInQueries();
      engineReturns(CANDIDATES);

      const results = await recommendationService.getRecommendations({
        genre: "rock",
        userId: USER_ID,
        requestId: REQUEST_ID,
      });

      expect(results).toHaveLength(2);
      expect(pool.query.mock.calls[0][1]).toEqual([USER_ID]);
      expect(pool.query.mock.calls[1][1]).toEqual([USER_ID]);
      expect(engineBody().profile).toEqual({ favorites: FAVORITES });

      const [eventSql, eventParams] = pool.query.mock.calls[3];
      expect(eventSql).toMatch(/INSERT INTO recommendation_events/);
      expect(eventParams).toEqual([USER_ID, "impression", REQUEST_ID, ["3", "9"], [0, 1]]);
    });

    test("default genre and mood to the first saved preferences", async () => {
      mockSignedInQueries({
        preferences: { favorite_genres: ["jazz", "folk"], favorite_moods: ["calm"] },
      });
      engineReturns([]);

      await recommendationService.getRecommendations({ userId: USER_ID });

      expect(engineBody().genre).toBe("jazz");
      expect(engineBody().mood).toBe("calm");
    });

    test("let an explicit genre override saved preferences", async () => {
      mockSignedInQueries({
        preferences: { favorite_genres: ["jazz"], favorite_moods: ["calm"] },
      });
      engineReturns([]);

      await recommendationService.getRecommendations({ genre: "rock", userId: USER_ID });

      expect(engineBody().genre).toBe("rock");
      expect(engineBody().mood).toBe("calm");
    });

    test("leave filters empty when the user has no saved preferences", async () => {
      mockSignedInQueries();
      engineReturns([]);

      await recommendationService.getRecommendations({ userId: USER_ID });

      expect(engineBody().genre).toBeUndefined();
      expect(engineBody().mood).toBeUndefined();
    });

    test("skip the event insert when there is nothing to log", async () => {
      mockSignedInQueries();
      engineReturns([]);

      await recommendationService.getRecommendations({ userId: USER_ID });

      expect(pool.query).toHaveBeenCalledTimes(3);
    });

    test("still return recommendations when logging impressions fails", async () => {
      pool.query
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: CANDIDATES })
        .mockRejectedValueOnce(new Error("relation does not exist"));
      engineReturns(CANDIDATES);
      const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});

      const results = await recommendationService.getRecommendations({
        userId: USER_ID,
        requestId: REQUEST_ID,
      });

      expect(results).toHaveLength(2);
      expect(consoleError).toHaveBeenCalledWith(
        "Failed to record recommendation events",
        expect.objectContaining({ eventType: "impression", requestId: REQUEST_ID })
      );
    });
  });
});
