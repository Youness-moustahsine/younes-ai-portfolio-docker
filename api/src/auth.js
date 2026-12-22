// Connexion à l'espace privé de Younes : identifiants dans .env, session signée dans un cookie HttpOnly
const crypto = require('crypto');

const COOKIE = 'yai_session';
const MAX_AGE = 7 * 24 * 3600; // 7 jours
// Sans SESSION_SECRET, une clé aléatoire est créée à chaque démarrage (il faudra se reconnecter après un redémarrage)
const SECRET = process.env.SESSION_SECRET && !process.env.SESSION_SECRET.startsWith('change_me')
  ? process.env.SESSION_SECRET
  : crypto.randomBytes(32).toString('hex');

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
const sameText = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));

function ownerConfigured() {
  const pw = process.env.OWNER_PASSWORD || '';
  return Boolean(process.env.OWNER_EMAIL) && pw.length >= 8 && !pw.startsWith('change_me');
}

function checkCredentials(email, password) {
  if (!ownerConfigured()) return false;
  const okEmail = sameText(String(email || '').trim().toLowerCase(), process.env.OWNER_EMAIL.trim().toLowerCase());
  const okPass = sameText(password || '', process.env.OWNER_PASSWORD);
  return okEmail && okPass;
}

function sign(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verify(token) {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SECRET).update(data).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const p = JSON.parse(Buffer.from(data, 'base64url').toString());
    return p.exp > Date.now() ? p : null;
  } catch {
    return null;
  }
}

function readCookie(req) {
  const raw = req.headers.cookie || '';
  const m = raw.split(';').map((c) => c.trim()).find((c) => c.startsWith(COOKIE + '='));
  return m ? decodeURIComponent(m.slice(COOKIE.length + 1)) : null;
}

function setSession(req, res) {
  const token = sign({ sub: 'owner', exp: Date.now() + MAX_AGE * 1000 });
  const secure = req.secure ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${MAX_AGE}${secure}`);
}

function clearSession(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`);
}

function isOwner(req) {
  return Boolean(verify(readCookie(req)));
}

function requireOwner(req, res, next) {
  if (!isOwner(req)) return res.status(401).json({ error: 'Connexion requise.' });
  next();
}

module.exports = { ownerConfigured, checkCredentials, setSession, clearSession, isOwner, requireOwner };
