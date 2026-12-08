const { verifyAccessToken } = require("../authentication/supabaseToken");
const userService = require("../services/userService");

const BEARER_PATTERN = /^Bearer\s+(\S+)$/i;

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

// Sets req.user = { id, authUserId } when a valid Supabase access token is
// sent. Requests without an Authorization header continue as guests; a header
// that is present but invalid is rejected with 401.
async function optionalAuth(req, res, next) {
  const header = req.get("authorization");

  if (!header) {
    return next();
  }

  const match = BEARER_PATTERN.exec(header);

  if (!match) {
    return next(httpError(401, "Invalid authorization header"));
  }

  try {
    const { authUserId, email } = await verifyAccessToken(match[1]);
    const userId = await userService.findOrCreateUserByAuthId(authUserId, email);

    req.user = { id: userId, authUserId };
    next();
  } catch (error) {
    next(error);
  }
}

function requireAuth(req, res, next) {
  optionalAuth(req, res, (error) => {
    if (error) {
      return next(error);
    }

    if (!req.user) {
      return next(httpError(401, "Authentication required"));
    }

    next();
  });
}

module.exports = {
  optionalAuth,
  requireAuth,
};
