const request = require("supertest");

jest.mock("../src/config/database", () => ({
  query: jest.fn(),
}));

jest.mock("../src/authentication/supabaseToken", () => ({
  verifyAccessToken: jest.fn(),
}));

const app = require("../src/app");
const pool = require("../src/config/database");
const { verifyAccessToken } = require("../src/authentication/supabaseToken");

const AUTH_USER_ID = "8a6f0b5e-1c2d-4e3f-9a8b-7c6d5e4f3a2b";
const BACKEND_USER_ID = "42";
const AUTH_HEADER = "Bearer valid-token";

function mockSignedIn() {
  verifyAccessToken.mockResolvedValue({
    authUserId: AUTH_USER_ID,
    email: "listener@example.com",
  });
  // Existing backend user found on first lookup.
  pool.query.mockResolvedValueOnce({ rows: [{ id: BACKEND_USER_ID }] });
}

function unauthorized(message) {
  return Object.assign(new Error(message), { status: 401 });
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe("Authentication on /api/v1/me", () => {
  test("rejects requests without a token", async () => {
    const response = await request(app).get("/api/v1/me/favorites");

    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Authentication required");
    expect(pool.query).not.toHaveBeenCalled();
  });

  test("rejects a non-Bearer authorization header", async () => {
    const response = await request(app)
      .get("/api/v1/me/favorites")
      .set("Authorization", "Basic abc");

    expect(response.status).toBe(401);
    expect(verifyAccessToken).not.toHaveBeenCalled();
  });

  test("rejects an invalid token with the verifier's 401", async () => {
    verifyAccessToken.mockRejectedValue(unauthorized("Invalid or expired token"));

    const response = await request(app)
      .get("/api/v1/me/favorites")
      .set("Authorization", AUTH_HEADER);

    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Invalid or expired token");
    expect(response.body.requestId).toBeDefined();
  });

  test("creates the backend user on first sign-in", async () => {
    verifyAccessToken.mockResolvedValue({
      authUserId: AUTH_USER_ID,
      email: "new@example.com",
    });
    pool.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: "7" }] })
      .mockResolvedValueOnce({ rows: [] });

    const response = await request(app)
      .get("/api/v1/me/favorites")
      .set("Authorization", AUTH_HEADER);

    expect(response.status).toBe(200);
    expect(pool.query.mock.calls[1][0]).toMatch(/INSERT INTO users/);
    expect(pool.query.mock.calls[1][1]).toEqual([AUTH_USER_ID, "new@example.com"]);
    expect(pool.query.mock.calls[2][1]).toEqual(["7"]);
  });

  test("masks database failures during user lookup as 500", async () => {
    verifyAccessToken.mockResolvedValue({ authUserId: AUTH_USER_ID, email: "a@b.co" });
    pool.query.mockRejectedValueOnce(new Error("connection refused"));
    jest.spyOn(console, "error").mockImplementation(() => {});

    const response = await request(app)
      .get("/api/v1/me/favorites")
      .set("Authorization", AUTH_HEADER);

    expect(response.status).toBe(500);
    expect(response.body.error).toBe("Internal server error");
  });
});

describe("/api/v1/me/favorites", () => {
  test("GET lists the signed-in user's favorites only", async () => {
    mockSignedIn();
    pool.query.mockResolvedValueOnce({
      rows: [{ id: "5", title: "Hidden Gem", artist: "Indie Act" }],
    });

    const response = await request(app)
      .get("/api/v1/me/favorites")
      .set("Authorization", AUTH_HEADER);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      songs: [{ id: "5", title: "Hidden Gem", artist: "Indie Act" }],
      total: 1,
    });
    expect(pool.query.mock.calls[1][1]).toEqual([BACKEND_USER_ID]);
  });

  test("POST adds a favorite for the signed-in user", async () => {
    mockSignedIn();
    pool.query
      .mockResolvedValueOnce({ rows: [{ user_id: BACKEND_USER_ID, song_id: "5" }] })
      .mockResolvedValueOnce({ rows: [] });

    const response = await request(app)
      .post("/api/v1/me/favorites")
      .set("Authorization", AUTH_HEADER)
      .send({ songId: 5 });

    expect(response.status).toBe(201);
    expect(response.body.favorite).toEqual({ user_id: BACKEND_USER_ID, song_id: "5" });
    expect(pool.query.mock.calls[1][1]).toEqual([BACKEND_USER_ID, "5"]);
  });

  test("POST logs a favorite event for the recommendation feedback loop", async () => {
    mockSignedIn();
    pool.query
      .mockResolvedValueOnce({ rows: [{ user_id: BACKEND_USER_ID, song_id: "5" }] })
      .mockResolvedValueOnce({ rows: [] });

    await request(app)
      .post("/api/v1/me/favorites")
      .set("Authorization", AUTH_HEADER)
      .send({ songId: 5 });

    const [sql, params] = pool.query.mock.calls[2];
    expect(sql).toMatch(/INSERT INTO recommendation_events/);
    expect(params).toEqual([BACKEND_USER_ID, "favorite", expect.any(String), ["5"], [null]]);
  });

  test("POST still succeeds when logging the favorite event fails", async () => {
    mockSignedIn();
    pool.query
      .mockResolvedValueOnce({ rows: [{ user_id: BACKEND_USER_ID, song_id: "5" }] })
      .mockRejectedValueOnce(new Error("relation does not exist"));
    jest.spyOn(console, "error").mockImplementation(() => {});

    const response = await request(app)
      .post("/api/v1/me/favorites")
      .set("Authorization", AUTH_HEADER)
      .send({ songId: 5 });

    expect(response.status).toBe(201);
  });

  test.each([["abc"], [-1], [0], [1.5], [null], [undefined], ["12345678901234567890"]])(
    "POST rejects songId %p with 400",
    async (songId) => {
      mockSignedIn();

      const response = await request(app)
        .post("/api/v1/me/favorites")
        .set("Authorization", AUTH_HEADER)
        .send({ songId });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe("songId must be a positive integer");
      expect(pool.query).toHaveBeenCalledTimes(1);
    }
  );

  test("POST returns 404 for a song that does not exist", async () => {
    mockSignedIn();
    pool.query.mockRejectedValueOnce(
      Object.assign(new Error("violates foreign key"), { code: "23503" })
    );

    const response = await request(app)
      .post("/api/v1/me/favorites")
      .set("Authorization", AUTH_HEADER)
      .send({ songId: "999" });

    expect(response.status).toBe(404);
    expect(response.body.error).toBe("Song not found");
  });

  test("DELETE removes a favorite for the signed-in user", async () => {
    mockSignedIn();
    pool.query.mockResolvedValueOnce({ rowCount: 1, rows: [] });

    const response = await request(app)
      .delete("/api/v1/me/favorites/5")
      .set("Authorization", AUTH_HEADER);

    expect(response.status).toBe(204);
    expect(pool.query.mock.calls[1][0]).toMatch(/DELETE FROM favorite_songs/);
    expect(pool.query.mock.calls[1][1]).toEqual([BACKEND_USER_ID, "5"]);
  });

  test("DELETE rejects an invalid song id with 400", async () => {
    mockSignedIn();

    const response = await request(app)
      .delete("/api/v1/me/favorites/abc")
      .set("Authorization", AUTH_HEADER);

    expect(response.status).toBe(400);
  });
});
