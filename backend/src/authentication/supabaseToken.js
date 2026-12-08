const { createRemoteJWKSet, jwtVerify, errors } = require("jose");

// Supabase signs access tokens with asymmetric keys published at its JWKS
// endpoint. Shared-secret algorithms (HS256) are deliberately not accepted.
const ALLOWED_ALGORITHMS = ["ES256", "RS256"];
const AUDIENCE = "authenticated";

function unauthorized() {
  const error = new Error("Invalid or expired token");
  error.status = 401;
  return error;
}

function isRejectedToken(error) {
  // A JWKS timeout is our infrastructure failing, not a bad token.
  return error instanceof errors.JOSEError && !(error instanceof errors.JWKSTimeout);
}

function createTokenVerifier({ issuer, getKey }) {
  return async function verify(token) {
    let payload;

    try {
      ({ payload } = await jwtVerify(token, getKey, {
        issuer,
        audience: AUDIENCE,
        algorithms: ALLOWED_ALGORITHMS,
      }));
    } catch (error) {
      throw isRejectedToken(error) ? unauthorized() : error;
    }

    const { sub, email } = payload;

    if (typeof sub !== "string" || !sub || typeof email !== "string" || !email) {
      throw unauthorized();
    }

    return { authUserId: sub, email };
  };
}

let defaultVerifier = null;

function getDefaultVerifier() {
  const supabaseUrl = process.env.SUPABASE_URL;

  if (!supabaseUrl) {
    throw new Error("SUPABASE_URL is not configured");
  }

  if (!defaultVerifier || defaultVerifier.supabaseUrl !== supabaseUrl) {
    const issuer = `${supabaseUrl.replace(/\/+$/, "")}/auth/v1`;

    defaultVerifier = {
      supabaseUrl,
      verify: createTokenVerifier({
        issuer,
        getKey: createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`)),
      }),
    };
  }

  return defaultVerifier.verify;
}

async function verifyAccessToken(token) {
  return getDefaultVerifier()(token);
}

module.exports = {
  createTokenVerifier,
  verifyAccessToken,
};
