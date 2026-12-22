// Tiny stand-in for Supabase's public API, for browser tests only:
//   /rest/v1/*  -> PostgREST        /auth/v1/token (password grant), /auth/v1/user, /auth/v1/logout
// Demo users are the seed accounts (<handle>@skillsync.demo / Password123!).
const http = require('node:http');
const crypto = require('node:crypto');

const [, , PORT, PGRST, SECRET] = process.argv;
const HANDLES = ['aarav', 'priya', 'rohan', 'ananya', 'karthik', 'sneha', 'vikram', 'meera', 'arjun', 'divya', 'imran', 'tanvi'];
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const sign = (claims) => {
  const h = b64({ alg: 'HS256', typ: 'JWT' }), p = b64(claims);
  return `${h}.${p}.${crypto.createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url')}`;
};
const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const userObj = (n) => ({ id: uid(n), aud: 'authenticated', role: 'authenticated', email: `${HANDLES[n - 1]}@skillsync.demo`,
  email_confirmed_at: new Date().toISOString(), app_metadata: { provider: 'email' }, user_metadata: {}, created_at: new Date().toISOString() });
const decode = (t) => { try { return JSON.parse(Buffer.from(t.split('.')[1], 'base64url')); } catch { return null; } };

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json', ...cors }); res.end(JSON.stringify(body)); };

http.createServer((req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/rest/v1')) {
    const up = http.request(PGRST + req.url.replace(/^\/rest\/v1/, ''), { method: req.method, headers: req.headers }, (r) => {
      res.writeHead(r.statusCode, { ...r.headers, ...cors }); r.pipe(res);
    });
    return req.pipe(up);
  }
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    if (url.pathname === '/auth/v1/token') {
      const { email, password } = JSON.parse(body || '{}');
      const n = HANDLES.findIndex((h) => `${h}@skillsync.demo` === (email || '').toLowerCase()) + 1;
      if (!n || password !== 'Password123!') return json(res, 400, { error: 'invalid_grant', error_description: 'Invalid login credentials', msg: 'Invalid login credentials' });
      const exp = Math.floor(Date.now() / 1000) + 3600;
      const access_token = sign({ sub: uid(n), role: 'authenticated', aud: 'authenticated', email: userObj(n).email, exp });
      return json(res, 200, { access_token, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r-' + n, user: userObj(n) });
    }
    if (url.pathname === '/auth/v1/user') {
      const c = decode((req.headers.authorization || '').replace('Bearer ', ''));
      if (!c) return json(res, 401, { msg: 'invalid JWT' });
      return json(res, 200, userObj(HANDLES.findIndex((_, i) => uid(i + 1) === c.sub) + 1));
    }
    if (url.pathname === '/auth/v1/logout') { res.writeHead(204, cors); return res.end(); }
    json(res, 404, { msg: 'not implemented in test gateway' });
  });
}).listen(Number(PORT), '127.0.0.1');
