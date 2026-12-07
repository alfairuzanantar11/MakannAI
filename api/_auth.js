// api/_auth.js — Signed HttpOnly session cookie management (makan_sid)
const crypto = require("crypto");

const COOKIE_NAME = "makan_sid";
const SESSION_TTL_SEC = 60 * 60 * 24; // 24 hours

function getSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  // Deterministic fallback across serverless cold starts when env var is unset
  return crypto.createHash("sha256").update("wad2026-b6c7c:makan-ai-session-v1").digest("hex");
}

function b64urlEncode(input) {
  return Buffer.from(input).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function b64urlDecode(str) {
  let s = str.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  return Buffer.from(s, "base64").toString("utf8");
}

function signToken(payloadObj) {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload = {
    sid: crypto.randomBytes(16).toString("hex"),
    ...payloadObj,
    iat: nowSec,
    exp: nowSec + SESSION_TTL_SEC
  };
  const encoded = b64urlEncode(JSON.stringify(payload));
  const sig = crypto.createHmac("sha256", getSecret()).update(encoded).digest();
  return `${encoded}.${b64urlEncode(sig)}`;
}

function verifyToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = b64urlEncode(crypto.createHmac("sha256", getSecret()).update(encoded).digest());
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(b64urlDecode(encoded));
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp < nowSec) return null;
    return payload;
  } catch (e) {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers?.cookie || "";
  const map = {};
  header.split(";").forEach((part) => {
    const idx = part.indexOf("=");
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) map[key] = decodeURIComponent(val);
  });
  return map;
}

function isHttpsRequest(req) {
  const proto = req.headers?.["x-forwarded-proto"] || "";
  return proto.split(",")[0].trim().toLowerCase() === "https";
}

function setSessionCookie(req, res, user) {
  const token = signToken({
    id: user.id || "",
    name: user.name || "",
    email: user.email || "",
    role: user.role || "buyer"
  });
  const attrs = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    `Max-Age=${SESSION_TTL_SEC}`,
    "HttpOnly",
    "SameSite=Lax"
  ];
  if (isHttpsRequest(req)) attrs.push("Secure");
  res.setHeader("Set-Cookie", attrs.join("; "));
  return token;
}

function clearSessionCookie(req, res) {
  const attrs = [
    `${COOKIE_NAME}=`,
    "Path=/",
    "Max-Age=0",
    "HttpOnly",
    "SameSite=Lax"
  ];
  if (isHttpsRequest(req)) attrs.push("Secure");
  res.setHeader("Set-Cookie", attrs.join("; "));
}

function getSession(req) {
  const cookies = parseCookies(req);
  const rawToken = cookies[COOKIE_NAME];
  return verifyToken(rawToken);
}

function readJsonBody(req) {
  if (!req || req.body === undefined || req.body === null) return {};
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch (e) {
      return {};
    }
  }
  return typeof req.body === "object" ? req.body : {};
}

module.exports = {
  COOKIE_NAME,
  signToken,
  verifyToken,
  parseCookies,
  setSessionCookie,
  clearSessionCookie,
  getSession,
  readJsonBody
};
