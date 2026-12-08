// api/chats.js — Server-side buyer-seller chat threads (collection "chats")
const { listCollection, getDocument, setDocument, updateDocument } = require("./_firestore");
const { getSession, readJsonBody } = require("./_auth");

function keyForEmail(email) {
  return String(email || "").toLowerCase().trim().replace(/[^a-z0-9@._-]/g, "_");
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
    if (!myKey) {
      res.status(400).json({ ok: false, error: "Invalid user session identifier" });
      return;
    }

    if (method === "GET") {
      const requestedKey = keyForEmail((req.query && req.query.key) || "");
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

    if (method !== "POST" && method !== "PUT") {
      res.status(405).json({ ok: false, error: "Method Not Allowed" });
      return;
    }

    let body;
    try {
      body = readJsonBody(req);
    } catch {
      res.status(400).json({ ok: false, error: "Malformed JSON request body" });
      return;
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      res.status(400).json({ ok: false, error: "Request body must be a valid JSON object" });
      return;
    }

    if (method === "POST") {
      if (typeof body.text !== "string") {
        res.status(400).json({ ok: false, error: "Message text must be a string" });
        return;
      }

      const text = body.text.trim();
      if (!text || text.length > 2000) {
        res.status(400).json({ ok: false, error: "Message must be between 1 and 2000 characters" });
        return;
      }

      const isSeller = session.role === "seller";
      const targetKey = isSeller
        ? keyForEmail((req.query && req.query.key) || body.key || "")
        : myKey;

      if (!targetKey) {
        res.status(400).json({ ok: false, error: "Valid chat key is required" });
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
        payload.buyerName = session.name || (session.email ? session.email.split("@")[0] : "Buyer");
        payload.buyerEmail = session.email || "";
      } else {
        if (typeof body.buyerName === "string") payload.buyerName = body.buyerName.trim();
        if (typeof body.buyerEmail === "string") payload.buyerEmail = body.buyerEmail.trim();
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
      if (body.markAllRead === true) {
        const chats = await listCollection("chats");
        await Promise.all(
          chats.map(c => updateDocument("chats", c.id, { sellerReadAt: now }))
        );
        res.status(200).json({ ok: true, sellerReadAt: now });
        return;
      }

      const key = keyForEmail((req.query && req.query.key) || body.key || "");
      if (!key) {
        res.status(400).json({ ok: false, error: "Valid chat key is required" });
        return;
      }
      await setDocument("chats", key, { sellerReadAt: now }, true);
      res.status(200).json({ ok: true, sellerReadAt: now });
      return;
    }
  } catch (err) {
    console.error("[/api/chats] Internal error:", err);
    res.status(400).json({ ok: false, error: "Invalid chat request" });
  }
};