// api/products.js — Server-side CRUD for menu catalog & inventory
const { listCollection, addDocument, updateDocument, deleteDocument } = require("./_firestore");
const { getSession, readJsonBody } = require("./_auth");

module.exports = async function handler(req, res) {
  const method = (req.method || "GET").toUpperCase();

  try {
    if (method === "GET") {
      const session = getSession(req);
      if (!session) {
        res.status(401).json({ ok: false, error: "Authentication required" });
        return;
      }
      const items = await listCollection("products");
      res.status(200).json({ ok: true, items });
      return;
    }

    const session = getSession(req);
    if (!session) {
      res.status(401).json({ ok: false, error: "Authentication required" });
      return;
    }
    if (session.role !== "seller") {
      res.status(403).json({ ok: false, error: "Seller access required" });
      return;
    }

    const body = readJsonBody(req);

    if (method === "POST") {
      const name = String(body.name || "").trim();
      const price = parseInt(body.price, 10);
      const stock = parseInt(body.stock, 10);
      const emoji = String(body.emoji || "🍛").trim() || "🍛";
      const tags = Array.isArray(body.tags)
        ? body.tags.map(t => String(t).trim()).filter(Boolean)
        : String(body.tags || "").split(",").map(t => t.trim()).filter(Boolean);

      if (!name || isNaN(price) || price < 0 || isNaN(stock) || stock < 0) {
        res.status(400).json({ ok: false, error: "Invalid menu fields" });
        return;
      }

      const item = await addDocument("products", {
        name,
        price,
        stock,
        emoji,
        tags,
        ...(body.category ? { category: String(body.category) } : {}),
        ...(body.image ? { image: String(body.image) } : {}),
        createdAt: Date.now()
      });
      res.status(201).json({ ok: true, item });
      return;
    }

    if (method === "PUT") {
      const id = String((req.query && req.query.id) || body.id || "").trim();
      if (!id) {
        res.status(400).json({ ok: false, error: "Product id is required" });
        return;
      }

      const patch = {};
      if (body.name !== undefined) {
        const n = String(body.name).trim();
        if (!n) { res.status(400).json({ ok: false, error: "Name cannot be empty" }); return; }
        patch.name = n;
      }
      if (body.price !== undefined) {
        const p = parseInt(body.price, 10);
        if (isNaN(p) || p < 0) { res.status(400).json({ ok: false, error: "Invalid price" }); return; }
        patch.price = p;
      }
      if (body.stock !== undefined) {
        const s = parseInt(body.stock, 10);
        if (isNaN(s) || s < 0) { res.status(400).json({ ok: false, error: "Invalid stock" }); return; }
        patch.stock = s;
      }
      if (body.emoji !== undefined) patch.emoji = String(body.emoji).trim() || "🍽️";
      if (body.tags !== undefined) {
        patch.tags = Array.isArray(body.tags)
          ? body.tags.map(t => String(t).trim()).filter(Boolean)
          : String(body.tags).split(",").map(t => t.trim()).filter(Boolean);
      }

      const item = await updateDocument("products", id, patch);
      res.status(200).json({ ok: true, item });
      return;
    }

    if (method === "DELETE") {
      const id = String((req.query && req.query.id) || body.id || "").trim();
      if (!id) {
        res.status(400).json({ ok: false, error: "Product id is required" });
        return;
      }
      await deleteDocument("products", id);
      res.status(200).json({ ok: true, deletedId: id });
      return;
    }

    res.status(405).json({ ok: false, error: "Method Not Allowed" });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || "Products API error" });
  }
};
