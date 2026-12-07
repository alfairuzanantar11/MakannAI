// api/activity.js — Vercel Serverless Function for clear HTTP activity logs in OWASP ZAP
module.exports = function handler(req, res) {
  const method = (req.method || "GET").toUpperCase();

  if (method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  const allowed = ["GET", "POST", "PUT", "PATCH", "DELETE"];
  if (!allowed.includes(method)) {
    res.status(405).json({ ok: false, error: "Method Not Allowed" });
    return;
  }

  const query = req.query && typeof req.query === "object" ? req.query : {};
  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch (e) {
      body = {};
    }
  }
  body = body && typeof body === "object" ? body : {};

  // For GET (and bodyless DELETE), pull details from query params
  const extraQuery = Object.assign({}, query);
  delete extraQuery.action;

  const rawDetails = method === "GET"
    ? extraQuery
    : (body.details || extraQuery);

  const sanitizedDetails = Object.assign({}, rawDetails || {});
  delete sanitizedDetails.password;
  delete sanitizedDetails.confirmPassword;

  const action = String(query.action || body.action || "unknown");

  res.status(200).json({
    ok: true,
    method,
    action,
    page: body.page || query.page || null,
    actor: body.actor || (query.actorEmail ? { email: query.actorEmail, role: query.actorRole || "" } : null),
    details: sanitizedDetails,
    recordedAt: new Date().toISOString()
  });
};
