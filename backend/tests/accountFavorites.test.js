const request = require('supertest');
const app = require('../src/app');
const pool = require('../src/config/database');
jest.mock('../src/config/database', () => ({ query: jest.fn() }));
const originalFetch = global.fetch;
const oldUrl = process.env.SUPABASE_URL;
const oldKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const token = 'test-token';
beforeEach(() => {
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_PUBLISHABLE_KEY = 'test-key';
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ id: '123e4567-e89b-12d3-a456-426614174000', email: 'test@example.com', email_confirmed_at: '2026-01-01' }) });
  pool.query.mockReset();
});
afterAll(() => {
  global.fetch = originalFetch;
  if (oldUrl === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = oldUrl;
  if (oldKey === undefined) delete process.env.SUPABASE_PUBLISHABLE_KEY; else process.env.SUPABASE_PUBLISHABLE_KEY = oldKey;
});
const base = '/api/v1/users';
test('rejects missing token without querying the database', async () => {
  expect((await request(app).get(`${base}/me/favorites`)).status).toBe(401);
  expect(pool.query).not.toHaveBeenCalled();
});
test('rejects invalid token', async () => {
  global.fetch.mockResolvedValueOnce({ ok: false, status: 401 });
  expect((await request(app).get(`${base}/me/favorites`).set('Authorization', `Bearer ${token}`)).status).toBe(401);
  expect(pool.query).not.toHaveBeenCalled();
});
test('lists favorites for the verified account', async () => {
  pool.query.mockResolvedValueOnce({ rows: [{ id: '42' }] }).mockResolvedValueOnce({ rows: [{ id: '5', title: 'Song' }] });
  const res = await request(app).get(`${base}/me/favorites`).set('Authorization', `Bearer ${token}`);
  expect(res.status).toBe(200);
  expect(res.body.songs).toEqual([{ id: '5', title: 'Song' }]);
  expect(pool.query).toHaveBeenLastCalledWith(expect.stringContaining('WHERE f.user_id = $1'), ['42']);
});
test('cannot delete another account favorite', async () => {
  pool.query.mockResolvedValueOnce({ rows: [{ id: '42' }] });
  expect((await request(app).delete(`${base}/43/favorites/5`).set('Authorization', `Bearer ${token}`)).status).toBe(403);
  expect(pool.query).toHaveBeenCalledTimes(1);
});
test('adds and removes favorites for the verified account', async () => {
  pool.query.mockResolvedValueOnce({ rows: [{ id: '42' }] }).mockResolvedValueOnce({ rows: [{ user_id: '42', song_id: '5' }] });
  expect((await request(app).post(`${base}/me/favorites`).set('Authorization', `Bearer ${token}`).send({ songId: '5' })).status).toBe(201);
  expect(pool.query).toHaveBeenLastCalledWith(expect.stringContaining('INSERT INTO favorite_songs'), ['42', '5']);
  pool.query.mockResolvedValueOnce({ rows: [{ id: '42' }] }).mockResolvedValueOnce({ rowCount: 1 });
  expect((await request(app).delete(`${base}/me/favorites/5`).set('Authorization', `Bearer ${token}`)).status).toBe(204);
  expect(pool.query).toHaveBeenLastCalledWith(expect.stringContaining('DELETE FROM favorite_songs'), ['42', '5']);
});
test('does not attach an existing legacy account by email alone', async () => {
  pool.query.mockRejectedValueOnce(Object.assign(new Error('duplicate'), { code: '23505' }));
  expect((await request(app).get(`${base}/me/favorites`).set('Authorization', `Bearer ${token}`)).status).toBe(409);
});
