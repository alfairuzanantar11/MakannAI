// api/activity.js — Vercel Serverless Function for clear activity audit trail in HTTP logs / OWASP ZAP
module.exports = function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "Method Not Allowed" });
    return;
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch (e) {
      body = {};
    }
  }
  body = body && typeof body === "object" ? body : {};

  // Strip sensitive credential fields if ever sent accidentally
  const sanitizedDetails = Object.assign({}, body.details || {});
  delete sanitizedDetails.password;
  delete sanitizedDetails.confirmPassword;

  const action = String((req.query && req.query.action) || body.action || "unknown");

  res.status(200).json({
    ok: true,
    action,
    page: body.page || null,
    actor: body.actor || null,
    details: sanitizedDetails,
    recordedAt: new Date().toISOString()
  });
};
