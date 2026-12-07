// api/chats.js — Server-side buyer-seller chat threads (collection "chats")
const { listCollection, getDocument, setDocument, updateDocument } = require("./_firestore");
const { getSession, readJsonBody } = require("./_auth");

function keyForEmail(email) {
  return String(email || "").toLowerCase().trim().replace(/\//g, "_");
}

module.exports = async function handler(req, res) {
  const method = (req.method || "GET").toUpperCase();
  const session = getSession(req);
  if (!session) {
    res.status(401).json({ ok: false, error: "Authentication required" });
    return;
  }

  try {
    const myKey = keyForEmail(session.email || session.id || session.name);

    if (method === "GET") {
      const requestedKey = String((req.query && req.query.key) || "").trim();
      if (requestedKey) {
        if (session.role !== "seller" && requestedKey !== myKey) {
          res.status(403).json({ ok: false, error: "Forbidden" });
          return;
        }
        const chat = await getDocument("chats", requestedKey);
        res.status(200).json({ ok: true, chat: chat || { id: requestedKey, messages: [] } });
        return;
      }

      if (session.role !== "seller") {
        const chat = await getDocument("chats", myKey);
        res.status(200).json({ ok: true, chat: chat || { id: myKey, messages: [] } });
        return;
      }

      const chats = await listCollection("chats");
      res.status(200).json({ ok: true, chats });
      return;
    }

    const body = readJsonBody(req);

    if (method === "POST") {
      const text = String(body.text || "").trim();
      if (!text) {
        res.status(400).json({ ok: false, error: "Message cannot be empty" });
        return;
      }

      const isSeller = session.role === "seller";
      const targetKey = isSeller
        ? String((req.query && req.query.key) || body.key || "").trim()
        : myKey;

      if (!targetKey) {
        res.status(400).json({ ok: false, error: "Chat key is required" });
        return;
      }

      const existing = await getDocument("chats", targetKey);
      const msgs = Array.isArray(existing?.messages) ? existing.messages.slice() : [];
      const now = Date.now();
      msgs.push({ sender: isSeller ? "seller" : "buyer", text, time: now });

      const payload = {
        buyerKey: targetKey,
        lastMessageAt: now,
        messages: msgs
      };
      if (!isSeller) {
        payload.buyerName = session.name || session.email.split("@")[0] || "Buyer";
        payload.buyerEmail = session.email;
      } else {
        if (body.buyerName) payload.buyerName = String(body.buyerName);
        if (body.buyerEmail) payload.buyerEmail = String(body.buyerEmail);
      }

      const updated = await setDocument("chats", targetKey, payload, true);
      res.status(200).json({ ok: true, chat: updated });
      return;
    }

    if (method === "PUT") {
      if (session.role !== "seller") {
        res.status(403).json({ ok: false, error: "Seller access required" });
        return;
      }

      const now = Date.now();
      if (body.markAllRead) {
        const chats = await listCollection("chats");
        await Promise.all(
          chats.map(c => updateDocument("chats", c.id, { sellerReadAt: now }))
        );
        res.status(200).json({ ok: true, sellerReadAt: now });
        return;
      }

      const key = String((req.query && req.query.key) || body.key || "").trim();
      if (!key) {
        res.status(400).json({ ok: false, error: "Chat key is required" });
        return;
      }
      await setDocument("chats", key, { sellerReadAt: now }, true);
      res.status(200).json({ ok: true, sellerReadAt: now });
      return;
    }

    res.status(405).json({ ok: false, error: "Method Not Allowed" });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || "Chats API error" });
  }
};
