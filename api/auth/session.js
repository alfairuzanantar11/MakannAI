// api/auth/session.js — Verifies the HttpOnly session cookie and returns active user profile
const { getSession } = require("../_auth");

module.exports = function handler(req, res) {
  if (req.method !== "GET") {
    res.status(405).json({ ok: false, error: "Method Not Allowed" });
    return;
  }

  const session = getSession(req);
  if (!session) {
    res.status(401).json({ ok: false, error: "Not authenticated" });
    return;
  }

  res.status(200).json({
    ok: true,
    user: {
      id: session.id,
      name: session.name,
      email: session.email,
      role: session.role
    }
  });
};
