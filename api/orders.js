// api/orders.js — Server-side orders creation, stock deduction, tracking, and seller updates
const { listCollection, getDocument, addDocument, updateDocument } = require("./_firestore");
const { getSession, readJsonBody } = require("./_auth");

function toMillis(ts) {
  if (!ts) return 0;
  if (typeof ts === "number") return ts;
  if (typeof ts === "string") {
    const ms = Date.parse(ts);
    return isNaN(ms) ? 0 : ms;
  }
  if (ts.seconds) return ts.seconds * 1000;
  return 0;
}

module.exports = async function handler(req, res) {
  const method = (req.method || "GET").toUpperCase();
  const session = getSession(req);
  if (!session) {
    res.status(401).json({ ok: false, error: "Authentication required" });
    return;
  }

  try {
    if (method === "GET") {
      const orderId = String((req.query && req.query.id) || "").trim();
      if (orderId) {
        const order = await getDocument("orders", orderId);
        if (!order) {
          res.status(404).json({ ok: false, error: "Order not found" });
          return;
        }
        const ownerEmail = String(order.customerEmail || "").toLowerCase().trim();
        if (session.role !== "seller" && ownerEmail && ownerEmail !== session.email.toLowerCase()) {
          res.status(403).json({ ok: false, error: "Forbidden" });
          return;
        }
        res.status(200).json({ ok: true, order });
        return;
      }

      let orders = await listCollection("orders");
      if (session.role !== "seller") {
        const myEmail = session.email.toLowerCase().trim();
        orders = orders.filter(o => String(o.customerEmail || "").toLowerCase().trim() === myEmail);
      }

      orders.sort((a, b) => toMillis(b.timestamp) - toMillis(a.timestamp));

      const limit = parseInt((req.query && req.query.limit) || "0", 10);
      if (limit > 0) orders = orders.slice(0, limit);

      res.status(200).json({ ok: true, orders });
      return;
    }

    const body = readJsonBody(req);

    if (method === "POST") {
      const requestedItems = Array.isArray(body.items) ? body.items : [];
      if (requestedItems.length === 0) {
        res.status(400).json({ ok: false, error: "Cart is empty" });
        return;
      }

      // Validate stock & calculate authoritative prices from Firestore products
      const verifiedItems = [];
      const stockUpdates = [];

      for (const reqItem of requestedItems) {
        const id = String(reqItem.id || "").trim();
        const qty = parseInt(reqItem.quantity, 10);
        if (!id || isNaN(qty) || qty <= 0) {
          res.status(400).json({ ok: false, error: "Invalid cart item" });
          return;
        }

        const prod = await getDocument("products", id);
        if (!prod) {
          res.status(404).json({ ok: false, error: `Menu item "${reqItem.name || id}" no longer exists` });
          return;
        }

        if (prod.stock !== undefined && prod.stock !== null && qty > prod.stock) {
          res.status(409).json({
            ok: false,
            code: "insufficient_stock",
            itemName: prod.name,
            available: prod.stock,
            error: `Sorry, ${prod.name} only has ${prod.stock} left in stock.`
          });
          return;
        }

        verifiedItems.push({
          id: prod.id,
          name: prod.name,
          price: Number(prod.price) || 0,
          quantity: qty,
          emoji: prod.emoji || reqItem.emoji || "🍽️",
          image: prod.image || reqItem.image || null
        });

        if (prod.stock !== undefined && prod.stock !== null) {
          stockUpdates.push({ id: prod.id, newStock: prod.stock - qty });
        }
      }

      for (const upd of stockUpdates) {
        await updateDocument("products", upd.id, { stock: upd.newStock });
      }

      const totalPrice = verifiedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
      const orderPayload = {
        items: verifiedItems,
        totalPrice,
        method: String(body.method || "QRIS"),
        location: body.location && typeof body.location === "object"
          ? body.location
          : { address: "Location not specified" },
        status: "Processing",
        statusHistory: [{ status: "Processing", time: Date.now() }],
        timestamp: new Date(),
        customerName: session.name || session.email.split("@")[0],
        customerEmail: session.email,
        customerId: session.id || "",
        notes: String(body.notes || "")
      };

      const created = await addDocument("orders", orderPayload);
      res.status(201).json({ ok: true, order: created });
      return;
    }

    if (method === "PUT") {
      if (session.role !== "seller") {
        res.status(403).json({ ok: false, error: "Seller access required" });
        return;
      }

      const id = String((req.query && req.query.id) || body.id || "").trim();
      if (!id) {
        res.status(400).json({ ok: false, error: "Order id is required" });
        return;
      }

      const existing = await getDocument("orders", id);
      if (!existing) {
        res.status(404).json({ ok: false, error: "Order not found" });
        return;
      }

      const patch = {};
      if (body.status !== undefined) {
        const status = String(body.status);
        const history = Array.isArray(existing.statusHistory) ? existing.statusHistory.slice() : [];
        history.push({ status, time: Date.now() });
        patch.status = status;
        patch.statusHistory = history;
        if (status === "On the Way" && existing.driverLat === undefined) {
          patch.driverLat = -6.2849;
          patch.driverLng = 107.1706;
        }
      }

      if (typeof body.driverLat === "number" && typeof body.driverLng === "number") {
        patch.driverLat = body.driverLat;
        patch.driverLng = body.driverLng;
      }

      const updated = await updateDocument("orders", id, patch);
      res.status(200).json({ ok: true, order: updated });
      return;
    }

    res.status(405).json({ ok: false, error: "Method Not Allowed" });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || "Orders API error" });
  }
};
