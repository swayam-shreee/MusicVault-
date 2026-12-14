const request = require("supertest");

jest.mock("../src/services/spotifyService", () => ({
  exchangeCodeForTokens: jest.fn(),
  getTop100Tracks: jest.fn()
}));

const {
  exchangeCodeForTokens,
  getTop100Tracks
} = require("../src/services/spotifyService");

const app = require("../src/app");

describe("Spotify callback redirects back to the frontend", () => {
  const originalFrontendUrl = process.env.FRONTEND_URL;

  beforeEach(() => {
    process.env.SPOTIFY_CLIENT_ID = "test-client-id";
    process.env.SPOTIFY_CLIENT_SECRET = "test-client-secret";
    process.env.SPOTIFY_REDIRECT_URI =
      "http://127.0.0.1:3001/api/auth/spotify/callback";
    process.env.FRONTEND_URL = "http://127.0.0.1:5173";

    exchangeCodeForTokens.mockReset();
    getTop100Tracks.mockReset();
  });

  afterAll(() => {
    if (originalFrontendUrl === undefined) {
      delete process.env.FRONTEND_URL;
    } else {
      process.env.FRONTEND_URL = originalFrontendUrl;
    }
  });

  async function beginSpotifyAuth(agent) {
    const response = await agent.get("/api/auth/spotify").expect(302);

    return new URL(response.headers.location).searchParams.get("state");
  }

  test("a successful login redirects to the app as connected", async () => {
    const agent = request.agent(app);
    const state = await beginSpotifyAuth(agent);

    exchangeCodeForTokens.mockResolvedValue({
      access_token: "fake-access-token",
      refresh_token: "fake-refresh-token",
      expires_in: 3600
    });

    const response = await agent
      .get("/api/auth/spotify/callback")
      .query({ code: "spotify-test-code", state })
      .expect(302);

    const target = new URL(response.headers.location);

    expect(target.origin).toBe("http://127.0.0.1:5173");
    expect(target.searchParams.get("spotify")).toBe("connected");

    // Tokens must never travel in the redirect URL.
    expect(response.headers.location).not.toContain("fake-access-token");
    expect(response.headers.location).not.toContain("fake-refresh-token");
  });

  test("the session keeps the token after the redirect", async () => {
    const agent = request.agent(app);
    const state = await beginSpotifyAuth(agent);

    exchangeCodeForTokens.mockResolvedValue({
      access_token: "fake-access-token",
      refresh_token: "fake-refresh-token",
      expires_in: 3600
    });

    getTop100Tracks.mockResolvedValue([
      { id: "t1", name: "Test Song", artists: [{ name: "Test Artist" }] }
    ]);

    await agent
      .get("/api/auth/spotify/callback")
      .query({ code: "spotify-test-code", state })
      .expect(302);

    const response = await agent
      .get("/api/spotify/top-tracks")
      .expect(200);

    expect(getTop100Tracks).toHaveBeenCalledWith("fake-access-token");
    expect(response.body.success).toBe(true);
    expect(response.body.count).toBe(1);
  });

  test("a denied authorization redirects with an error reason", async () => {
    const agent = request.agent(app);
    const state = await beginSpotifyAuth(agent);

    const response = await agent
      .get("/api/auth/spotify/callback")
      .query({ error: "access_denied", state })
      .expect(302);

    const target = new URL(response.headers.location);

    expect(target.searchParams.get("spotify")).toBe("error");
    expect(target.searchParams.get("reason")).toBe("SPOTIFY_AUTH_DENIED");
    expect(exchangeCodeForTokens).not.toHaveBeenCalled();
  });

  test("a failed token exchange redirects without leaking details", async () => {
    const agent = request.agent(app);
    const state = await beginSpotifyAuth(agent);

    exchangeCodeForTokens.mockRejectedValue(
      new Error("secret-spotify-api-error")
    );

    const response = await agent
      .get("/api/auth/spotify/callback")
      .query({ code: "bad-code", state })
      .expect(302);

    const target = new URL(response.headers.location);

    expect(target.searchParams.get("reason"))
      .toBe("SPOTIFY_TOKEN_EXCHANGE_FAILED");
    expect(response.headers.location).not.toContain("secret-spotify-api-error");
  });

  test("SECURITY: an invalid state is still rejected with a 400", async () => {
    const agent = request.agent(app);

    await beginSpotifyAuth(agent);

    const response = await agent
      .get("/api/auth/spotify/callback")
      .query({ code: "forged-code", state: "incorrect-oauth-state" })
      .expect(400);

    expect(response.body.error).toBe("SPOTIFY_INVALID_STATE");
    expect(exchangeCodeForTokens).not.toHaveBeenCalled();
  });

  test("the callback returns JSON when FRONTEND_URL is not set", async () => {
    delete process.env.FRONTEND_URL;

    const agent = request.agent(app);
    const state = await beginSpotifyAuth(agent);

    exchangeCodeForTokens.mockResolvedValue({
      access_token: "fake-access-token",
      refresh_token: "fake-refresh-token",
      expires_in: 3600
    });

    const response = await agent
      .get("/api/auth/spotify/callback")
      .query({ code: "spotify-test-code", state })
      .expect(200);

    expect(response.body.success).toBe(true);
  });
});

describe("CORS for the frontend", () => {
  test("a known frontend origin may send the session cookie", async () => {
    const response = await request(app)
      .get("/api/v1/health")
      .set("Origin", "http://127.0.0.1:5173")
      .expect(200);

    expect(response.headers["access-control-allow-origin"])
      .toBe("http://127.0.0.1:5173");
    expect(response.headers["access-control-allow-credentials"])
      .toBe("true");
  });

  test("other origins keep open CORS without credentials", async () => {
    const response = await request(app)
      .get("/api/v1/health")
      .set("Origin", "http://example.com")
      .expect(200);

    expect(response.headers["access-control-allow-origin"]).toBe("*");
    expect(response.headers["access-control-allow-credentials"])
      .toBeUndefined();
  });

  test("a configured CORS_ORIGINS entry is allowed", async () => {
    process.env.CORS_ORIGINS = "http://demo.local:8080";

    const response = await request(app)
      .get("/api/v1/health")
      .set("Origin", "http://demo.local:8080")
      .expect(200);

    delete process.env.CORS_ORIGINS;

    expect(response.headers["access-control-allow-origin"])
      .toBe("http://demo.local:8080");
    expect(response.headers["access-control-allow-credentials"])
      .toBe("true");
  });
});
