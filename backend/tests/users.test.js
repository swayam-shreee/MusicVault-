const request = require("supertest");
const app = require("../src/app");
const pool = require("../src/config/database");

// Controller/service tests isolate authentication; see accountFavorites.test.js for real middleware tests.
jest.mock("../src/authentication/requireAccount", () => (req, res, next) => next());

jest.mock("../src/config/database", () => ({
  query: jest.fn(),
}));

afterEach(() => {
  jest.clearAllMocks();
});

describe("User API", () => {
  test("GET /api/v1/users/:userId/profile returns profile", async () => {
    pool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          email: "user@example.com",
          display_name: "Test User",
        },
      ],
    });

    const response = await request(app).get("/api/v1/users/1/profile");

    expect(response.status).toBe(200);
    expect(response.body.profile.id).toBe(1);
    expect(response.body.profile.display_name).toBe("Test User");
  });

  test("PUT /api/v1/users/:userId/profile updates profile", async () => {
    pool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          email: "user@example.com",
          display_name: "Updated User",
        },
      ],
    });

    const response = await request(app)
      .put("/api/v1/users/1/profile")
      .send({
        displayName: "Updated User",
      });

    expect(response.status).toBe(200);
    expect(response.body.profile.display_name).toBe("Updated User");
  });

  test("GET /api/v1/users/:userId/preferences returns preferences", async () => {
    pool.query.mockResolvedValueOnce({
      rows: [
        {
          user_id: 1,
          favorite_genres: ["Pop", "Rock"],
          favorite_moods: ["Happy"],
        },
      ],
    });

    const response = await request(app).get(
      "/api/v1/users/1/preferences"
    );

    expect(response.status).toBe(200);
    expect(response.body.preferences.favorite_genres).toEqual([
      "Pop",
      "Rock",
    ]);
  });

  test("PUT /api/v1/users/:userId/preferences saves preferences", async () => {
    pool.query.mockResolvedValueOnce({
      rows: [
        {
          user_id: 1,
          favorite_genres: ["Pop"],
          favorite_moods: ["Chill"],
        },
      ],
    });

    const response = await request(app)
      .put("/api/v1/users/1/preferences")
      .send({
        favoriteGenres: ["Pop"],
        favoriteMoods: ["Chill"],
      });

    expect(response.status).toBe(200);
    expect(response.body.preferences.favorite_moods).toEqual([
      "Chill",
    ]);
  });

  test("POST /api/v1/users/:userId/favorites adds favorite song", async () => {
    pool.query.mockResolvedValueOnce({
      rows: [
        {
          user_id: 1,
          song_id: 5,
        },
      ],
    });

    const response = await request(app)
      .post("/api/v1/users/1/favorites")
      .send({
        songId: 5,
      });

    expect(response.status).toBe(201);
    expect(response.body.favorite.song_id).toBe(5);
  });

  test("GET /api/v1/users/:userId/favorites returns favorite songs", async () => {
    pool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 5,
          title: "Favorite Song",
          artist: "Test Artist",
          album: "Test Album",
          genre: "Pop",
          mood: "Happy",
          tempo: 120,
          audio_url: "/audio/favorite.mp3",
        },
      ],
    });

    const response = await request(app).get(
      "/api/v1/users/1/favorites"
    );

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(1);
    expect(response.body.songs[0].title).toBe("Favorite Song");
  });
});

describe("DELETE favorite song", () => {
  test("successfully removes a favorite song", async () => {
    pool.query.mockResolvedValueOnce({ rowCount: 1 });
    const response = await request(app).delete("/api/v1/users/1/favorites/5");
    expect(response.status).toBe(204);
    expect(response.text).toBe("");
    expect(pool.query).toHaveBeenCalledTimes(1);
    expect(pool.query).toHaveBeenCalledWith(
      expect.stringMatching(/DELETE FROM favorite_songs\s+WHERE user_id = \$1 AND song_id = \$2/),
      ["1", "5"]
    );
  });

  test("returns 404 when the favorite does not exist", async () => {
    pool.query.mockResolvedValueOnce({ rowCount: 0 });
    const response = await request(app).delete("/api/v1/users/1/favorites/999");
    expect(response.status).toBe(404);
    expect(response.body.error).toBe("Favorite song not found");
  });

  test.each([
    ["abc", "5"], ["1", "abc"], ["0", "5"], ["1", "0"],
    ["-1", "5"], ["1", "-5"], ["1.5", "5"], ["1", "2.5"],
    ["9223372036854775808", "5"], ["1", "9223372036854775808"],
  ])("rejects invalid IDs: userId=%s, songId=%s", async (userId, songId) => {
    const response = await request(app).delete(`/api/v1/users/${userId}/favorites/${songId}`);
    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Invalid user ID or song ID");
    expect(pool.query).not.toHaveBeenCalled();
  });

  test("returns 500 when the database fails", async () => {
    pool.query.mockRejectedValueOnce(new Error("Database connection failed"));
    const response = await request(app).delete("/api/v1/users/1/favorites/5");
    expect(response.status).toBe(500);
    expect(response.body.error).toBe("Internal server error");
  });

  test("returns 404 when removing the same favorite twice", async () => {
    pool.query.mockResolvedValueOnce({ rowCount: 1 }).mockResolvedValueOnce({ rowCount: 0 });
    const firstResponse = await request(app).delete("/api/v1/users/1/favorites/5");
    const secondResponse = await request(app).delete("/api/v1/users/1/favorites/5");
    expect(firstResponse.status).toBe(204);
    expect(secondResponse.status).toBe(404);
  });
});
