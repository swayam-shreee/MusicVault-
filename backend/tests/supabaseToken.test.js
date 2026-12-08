const {
  SignJWT,
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
} = require("jose");

const {
  createTokenVerifier,
  verifyAccessToken,
} = require("../src/authentication/supabaseToken");

const ISSUER = "https://example.supabase.co/auth/v1";
const AUTH_USER_ID = "8a6f0b5e-1c2d-4e3f-9a8b-7c6d5e4f3a2b";

let privateKey;
let verify;

beforeAll(async () => {
  const keys = await generateKeyPair("ES256");
  privateKey = keys.privateKey;

  const publicJwk = {
    ...(await exportJWK(keys.publicKey)),
    kid: "test-key",
    alg: "ES256",
  };

  verify = createTokenVerifier({
    issuer: ISSUER,
    getKey: createLocalJWKSet({ keys: [publicJwk] }),
  });
});

function signToken({
  subject = AUTH_USER_ID,
  email = "listener@example.com",
  issuer = ISSUER,
  audience = "authenticated",
  expiresIn = "1h",
} = {}) {
  const jwt = new SignJWT(email ? { email } : {})
    .setProtectedHeader({ alg: "ES256", kid: "test-key" })
    .setIssuer(issuer)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime(expiresIn);

  return (subject ? jwt.setSubject(subject) : jwt).sign(privateKey);
}

describe("Supabase access token verification", () => {
  test("returns the auth user id and email for a valid token", async () => {
    const token = await signToken();

    await expect(verify(token)).resolves.toEqual({
      authUserId: AUTH_USER_ID,
      email: "listener@example.com",
    });
  });

  test.each([
    ["an expired token", { expiresIn: "-1m" }],
    ["a token from another issuer", { issuer: "https://evil.example/auth/v1" }],
    ["a token for another audience", { audience: "anon" }],
    ["a token without a subject", { subject: null }],
    ["a token without an email", { email: null }],
  ])("rejects %s with status 401", async (_label, options) => {
    const token = await signToken(options);

    await expect(verify(token)).rejects.toMatchObject({ status: 401 });
  });

  test("rejects a token signed with a shared secret (HS256)", async () => {
    const token = await new SignJWT({ email: "x@example.com" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(AUTH_USER_ID)
      .setIssuer(ISSUER)
      .setAudience("authenticated")
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("a-shared-secret-of-enough-length!!"));

    await expect(verify(token)).rejects.toMatchObject({ status: 401 });
  });

  test("rejects garbage with status 401", async () => {
    await expect(verify("not-a-jwt")).rejects.toMatchObject({ status: 401 });
  });

  test("default verifier rejects a malformed token before fetching keys", async () => {
    const original = process.env.SUPABASE_URL;
    process.env.SUPABASE_URL = "https://example.supabase.co/";

    try {
      await expect(verifyAccessToken("not-a-jwt")).rejects.toMatchObject({ status: 401 });
    } finally {
      if (original === undefined) {
        delete process.env.SUPABASE_URL;
      } else {
        process.env.SUPABASE_URL = original;
      }
    }
  });

  test("fails as a server error when SUPABASE_URL is not configured", async () => {
    const original = process.env.SUPABASE_URL;
    delete process.env.SUPABASE_URL;

    try {
      const error = await verifyAccessToken("any").catch((err) => err);

      expect(error).toBeInstanceOf(Error);
      expect(error.status).toBeUndefined();
      expect(error.message).toMatch(/SUPABASE_URL/);
    } finally {
      if (original !== undefined) {
        process.env.SUPABASE_URL = original;
      }
    }
  });
});
