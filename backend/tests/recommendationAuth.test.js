const request = require("supertest");

jest.mock("../src/config/database", () => ({
  query: jest.fn(),
}));

jest.mock("../src/authentication/supabaseToken", () => ({
  verifyAccessToken: jest.fn(),
}));

jest.mock("../src/services/recommendationService", () => ({
  getRecommendations: jest.fn(),
}));

const app = require("../src/app");
const pool = require("../src/config/database");
const { verifyAccessToken } = require("../src/authentication/supabaseToken");
const recommendationService = require("../src/services/recommendationService");

const AUTH_HEADER = "Bearer valid-token";
const BACKEND_USER_ID = "42";

function mockSignedIn() {
  verifyAccessToken.mockResolvedValue({
    authUserId: "8a6f0b5e-1c2d-4e3f-9a8b-7c6d5e4f3a2b",
    email: "listener@example.com",
  });
  pool.query.mockResolvedValueOnce({ rows: [{ id: BACKEND_USER_ID }] });
}

beforeEach(() => {
  jest.resetAllMocks();
  recommendationService.getRecommendations.mockResolvedValue([]);
});

describe("GET /api/v1/recommendations identity", () => {
  test("passes the signed-in user and request id to the service", async () => {
    mockSignedIn();

    const response = await request(app)
      .get("/api/v1/recommendations?genre=rock")
      .set("Authorization", AUTH_HEADER);

    expect(response.status).toBe(200);
    expect(recommendationService.getRecommendations).toHaveBeenCalledWith(
      expect.objectContaining({
        genre: "rock",
        userId: BACKEND_USER_ID,
        requestId: expect.any(String),
      })
    );
  });

  test("serves guests without a user id", async () => {
    const response = await request(app).get("/api/v1/recommendations");

    expect(response.status).toBe(200);
    expect(recommendationService.getRecommendations.mock.calls[0][0].userId).toBeUndefined();
  });

  test("rejects an invalid token instead of silently serving a guest", async () => {
    verifyAccessToken.mockRejectedValue(
      Object.assign(new Error("Invalid or expired token"), { status: 401 })
    );

    const response = await request(app)
      .get("/api/v1/recommendations")
      .set("Authorization", AUTH_HEADER);

    expect(response.status).toBe(401);
    expect(recommendationService.getRecommendations).not.toHaveBeenCalled();
  });
});

describe("POST /api/v1/recommendations/events", () => {
  test("requires sign-in", async () => {
    const response = await request(app)
      .post("/api/v1/recommendations/events")
      .send({ songId: 3, eventType: "play" });

    expect(response.status).toBe(401);
  });

  test("records a play for the signed-in user", async () => {
    mockSignedIn();
    pool.query.mockResolvedValueOnce({ rows: [] });

    const response = await request(app)
      .post("/api/v1/recommendations/events")
      .set("Authorization", AUTH_HEADER)
      .send({ songId: 3, eventType: "play", position: 2 });

    expect(response.status).toBe(204);
    const [sql, params] = pool.query.mock.calls[1];
    expect(sql).toMatch(/INSERT INTO recommendation_events/);
    expect(params).toEqual([BACKEND_USER_ID, "play", expect.any(String), ["3"], [2]]);
  });

  test("records a play without a position", async () => {
    mockSignedIn();
    pool.query.mockResolvedValueOnce({ rows: [] });

    const response = await request(app)
      .post("/api/v1/recommendations/events")
      .set("Authorization", AUTH_HEADER)
      .send({ songId: "3", eventType: "play" });

    expect(response.status).toBe(204);
    expect(pool.query.mock.calls[1][1][4]).toEqual([null]);
  });

  test.each([
    ["an event type clients may not send", { songId: 3, eventType: "impression" }],
    ["an unknown event type", { songId: 3, eventType: "like-bomb" }],
    ["a missing song id", { eventType: "play" }],
    ["a negative position", { songId: 3, eventType: "play", position: -1 }],
    ["a position past the result limit", { songId: 3, eventType: "play", position: 50 }],
    ["a non-integer position", { songId: 3, eventType: "play", position: "first" }],
  ])("rejects %s with 400", async (_label, body) => {
    mockSignedIn();

    const response = await request(app)
      .post("/api/v1/recommendations/events")
      .set("Authorization", AUTH_HEADER)
      .send(body);

    expect(response.status).toBe(400);
    expect(pool.query).toHaveBeenCalledTimes(1);
  });

  test("returns 404 for a song that does not exist", async () => {
    mockSignedIn();
    pool.query.mockRejectedValueOnce(
      Object.assign(new Error("violates foreign key"), { code: "23503" })
    );

    const response = await request(app)
      .post("/api/v1/recommendations/events")
      .set("Authorization", AUTH_HEADER)
      .send({ songId: 999, eventType: "play" });

    expect(response.status).toBe(404);
    expect(response.body.error).toBe("Song not found");
  });
});
