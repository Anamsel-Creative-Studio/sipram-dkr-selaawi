// api/admin-login.js
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { email, password } = req.body || {};

  const adminEmail = process.env.ADMIN_LOGIN_EMAIL;
  const adminPassword = process.env.ADMIN_LOGIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    return res.status(500).json({ error: "Kredensial admin belum diatur di Vercel." });
  }

  if (email === adminEmail && password === adminPassword) {
    return res.status(200).json({
      ok: true,
      user: { email: adminEmail, role: "admin" },
    });
  }

  return res.status(401).json({ error: "Email atau kata sandi admin salah." });
}
