// api/auth/login.js — Authenticates against Firestore users and sets HttpOnly session cookie
const { queryEquals, addDocument } = require("../_firestore");
const { setSessionCookie, readJsonBody } = require("../_auth");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "Method Not Allowed" });
    return;
  }

  try {
    const body = readJsonBody(req);
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const inferredRole = email.endsWith("@admin.com") ? "seller" : "buyer";

    if (!email || !password) {
      res.status(400).json({ ok: false, error: "Email and password are required." });
      return;
    }

    const matches = await queryEquals("users", "email", email);

    if (matches.length === 0) {
      // Auto-seed default admin if logging in with default credentials and no seller exists
      if (email === "admin@admin.com" && password === "admin") {
        const sellers = await queryEquals("users", "role", "seller");
        if (sellers.length === 0) {
          const created = await addDocument("users", {
            name: "Admin Utama",
            email: "admin@admin.com",
            password: "admin",
            role: "seller",
            createdAt: new Date().toISOString()
          });
          const user = {
            id: created.id,
            name: created.name,
            email: created.email,
            role: "seller"
          };
          setSessionCookie(req, res, user);
          res.status(200).json({ ok: true, user });
          return;
        }
      }

      res.status(401).json({
        ok: false,
        code: "account_not_found",
        role: inferredRole,
        error: inferredRole === "seller"
          ? "Seller account not found. Please contact the administrator."
          : "Account not found. Please click \"Create Account\" to sign up."
      });
      return;
    }

    const userDoc = matches[0];
    if (userDoc.password !== password) {
      res.status(401).json({
        ok: false,
        code: "wrong_password",
        error: "Incorrect password. Please try again."
      });
      return;
    }

    const user = {
      id: userDoc.id,
      name: userDoc.name || email.split("@")[0],
      email: userDoc.email,
      role: userDoc.role || inferredRole
    };

    setSessionCookie(req, res, user);
    res.status(200).json({ ok: true, user });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || "Login failed" });
  }
};
