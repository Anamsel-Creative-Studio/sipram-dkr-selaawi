import crypto from 'node:crypto';

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

const ALL_MANAGED_MENUS = [
  'administrasi',
  'organisasi',
  'pengembangan',
  'inventaris',
  'agenda',
  'keuangan',
  'kelola-aplikasi',
];

function readEnv(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function timingSafeTextEqual(a, b) {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getSessionSecret() {
  const configured = readEnv(process.env.SESSION_SECRET);
  if (configured.length >= 16) return configured;
  return crypto.randomBytes(32).toString('hex');
}

function signAdminSessionToken(email, username) {
  const payload = {
    uid: 'env-admin',
    sub: username,
    email,
    role: 'Admin Utama',
    accountType: 'admin_utama',
    permissions: { canCreate: true, canEdit: true, canDelete: true },
    allowedMenus: ALL_MANAGED_MENUS,
    jti: crypto.randomUUID(),
    exp: Date.now() + SESSION_TTL_MS,
    isEnvAdmin: true,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${sig}`;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    if (typeof res.setHeader === 'function') {
      res.setHeader('Allow', 'POST');
    }
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const inputEmail = readEnv(body.email || body.identifier || body.username).toLowerCase();
  const inputPassword = typeof body.password === 'string' ? body.password : '';

  if (!inputEmail || !inputPassword) {
    return res.status(400).json({ ok: false, error: 'Email dan kata sandi admin wajib diisi.' });
  }

  const adminEmail = (
    readEnv(process.env.ADMIN_LOGIN_EMAIL) || readEnv(process.env.ADMIN_USERNAME)
  ).toLowerCase();
  const adminPassword =
    readEnv(process.env.ADMIN_LOGIN_PASSWORD) || readEnv(process.env.ADMIN_PASSCODE);

  if (!adminEmail || !adminPassword) {
    return res.status(500).json({
      ok: false,
      error:
        'Kredensial admin belum diatur di server. Tambahkan ADMIN_LOGIN_EMAIL dan ADMIN_LOGIN_PASSWORD di Environment Variables.',
    });
  }

  const emailMatches = timingSafeTextEqual(inputEmail, adminEmail);
  const passMatches = timingSafeTextEqual(inputPassword, adminPassword);

  if (!emailMatches || !passMatches) {
    return res.status(401).json({ ok: false, error: 'Email atau kata sandi admin salah.' });
  }

  const username = 'Administrator';
  const token = signAdminSessionToken(adminEmail, username);

  return res.status(200).json({
    ok: true,
    token,
    username,
    email: adminEmail,
    user: { email: adminEmail, username, role: 'admin' },
  });
}
