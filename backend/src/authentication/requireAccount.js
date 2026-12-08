const pool = require('../config/database');

// Verify the access token with Supabase Auth; never trust a browser-supplied ID.
async function requireAccount(req, res, next) {
  const match = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') || '');
  if (!match) return res.status(401).json({ error: 'Sign in required' });

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    return res.status(503).json({ error: 'Authentication service not configured' });
  }

  try {
    const auth = await fetch(`${url.replace(/\/$/, '')}/auth/v1/user`, {
      headers: { apikey: key, Authorization: `Bearer ${match[1]}` },
      signal: AbortSignal.timeout(10000),
    });
    if (auth.status === 401 || auth.status === 403) {
      return res.status(401).json({ error: 'Invalid or expired session' });
    }
    if (!auth.ok) return res.status(503).json({ error: 'Authentication service unavailable' });
    const user = await auth.json();
    if (!user.id || !user.email || !user.email_confirmed_at) {
      return res.status(403).json({ error: 'A verified email account is required' });
    }

    // Provision a backend account using the verified UUID. Never silently claim
    // an existing legacy account just because its email matches.
    const result = await pool.query(`
      INSERT INTO users (auth_user_id, email, display_name)
      VALUES ($1, $2, $3)
      ON CONFLICT (auth_user_id) DO UPDATE SET auth_user_id = EXCLUDED.auth_user_id
      RETURNING id
    `, [user.id, user.email, user.user_metadata?.username || null]);
    const id = String(result.rows[0].id);
    if (req.params.userId !== 'me' && req.params.userId !== id) {
      return res.status(403).json({ error: 'Access to another account is forbidden' });
    }
    req.params.userId = id;
    return next();
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ error: 'Existing backend account needs administrator linking' });
    }
    if (error.name === 'TimeoutError' || error.name === 'AbortError' || error instanceof TypeError) {
      return res.status(503).json({ error: 'Authentication service unavailable' });
    }
    return next(error);
  }
}

module.exports = requireAccount;
