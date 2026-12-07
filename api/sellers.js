// api/sellers.js — Seller account management (requires authenticated seller session cookie)
const { queryEquals, addDocument } = require("./_firestore");
const { getSession, readJsonBody } = require("./_auth");

module.exports = async function handler(req, res) {
  const method = (req.method || "GET").toUpperCase();
  const session = getSession(req);

  if (!session) {
    res.status(401).json({ ok: false, error: "Authentication required" });
    return;
  }
  if (session.role !== "seller") {
    res.status(403).json({ ok: false, error: "Seller access required" });
    return;
  }

  try {
    if (method === "GET") {
      const docs = await queryEquals("users", "role", "seller");
      const sellers = docs.map(d => ({
        id: d.id,
        name: d.name || "—",
        email: d.email || "—",
        role: d.role || "seller",
        createdAt: d.createdAt || null
      }));
      res.status(200).json({ ok: true, sellers });
      return;
    }

    if (method === "POST") {
      const body = readJsonBody(req);
      const name = String(body.name || "").trim();
      const prefix = String(body.prefix || "").trim().toLowerCase();
      const password = String(body.password || "");
      const email = prefix ? `${prefix}@admin.com` : String(body.email || "").trim().toLowerCase();

      if (!name) { res.status(400).json({ ok: false, error: "Please enter a full name." }); return; }
      if (!email.endsWith("@admin.com")) { res.status(400).json({ ok: false, error: "Seller email must end with @admin.com." }); return; }
      if (password.length < 6) { res.status(400).json({ ok: false, error: "Password must be at least 6 characters." }); return; }

      const localPart = email.split("@")[0];
      if (!/^[a-zA-Z0-9._+-]+$/.test(localPart)) {
        res.status(400).json({ ok: false, error: "Email prefix contains invalid characters." });
        return;
      }

      const existing = await queryEquals("users", "email", email);
      if (existing.length > 0) {
        res.status(409).json({ ok: false, error: `Email ${email} is already registered.` });
        return;
      }

      const created = await addDocument("users", {
        name,
        email,
        password,
        role: "seller",
        createdAt: new Date().toISOString(),
        createdBy: session.email || "seller"
      });

      res.status(201).json({
        ok: true,
        seller: {
          id: created.id,
          name: created.name,
          email: created.email,
          role: "seller",
          createdAt: created.createdAt
        }
      });
      return;
    }

    res.status(405).json({ ok: false, error: "Method Not Allowed" });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || "Sellers API error" });
  }
};
