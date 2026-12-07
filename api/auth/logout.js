// api/auth/logout.js — Clears the HttpOnly session cookie
const { clearSessionCookie } = require("../_auth");

module.exports = function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "Method Not Allowed" });
    return;
  }
  clearSessionCookie(req, res);
  res.status(200).json({ ok: true });
};
