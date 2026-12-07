// api/auth/register.js — Registers a buyer account in Firestore and sets HttpOnly session cookie
const { queryEquals, addDocument } = require("../_firestore");
const { setSessionCookie, readJsonBody } = require("../_auth");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "Method Not Allowed" });
    return;
  }

  try {
    const body = readJsonBody(req);
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (email.endsWith("@admin.com")) {
      res.status(403).json({
        ok: false,
        error: "Seller accounts (@admin.com) can only be created from inside the Seller Dashboard."
      });
      return;
    }
    if (!name) {
      res.status(400).json({ ok: false, error: "Please enter your full name." });
      return;
    }
    if (!email || !email.includes("@")) {
      res.status(400).json({ ok: false, error: "Please enter a valid email address." });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ ok: false, error: "Password minimal 6 karakter." });
      return;
    }

    const existing = await queryEquals("users", "email", email);
    if (existing.length > 0) {
      res.status(409).json({ ok: false, error: "This email is already registered. Please Sign In." });
      return;
    }

    const created = await addDocument("users", {
      name,
      email,
      password,
      role: "buyer",
      createdAt: new Date().toISOString()
    });

    const user = {
      id: created.id,
      name,
      email,
      role: "buyer"
    };

    setSessionCookie(req, res, user);
    res.status(201).json({ ok: true, user });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || "Registration failed" });
  }
};
