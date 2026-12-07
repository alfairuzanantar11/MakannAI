// api/_firestore.js — Server-side Firestore REST v1 client (zero external dependencies)
const PROJECT_ID = "wad2026-b6c7c";
const BASE_DOC_URL = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

function toFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (val instanceof Date) return { timestampValue: val.toISOString() };
  if (typeof val === "boolean") return { booleanValue: val };
  if (typeof val === "number") {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === "string") return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(toFirestoreValue) } };
  }
  if (typeof val === "object") {
    const fields = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function fromFirestoreValue(v) {
  if (!v || typeof v !== "object") return null;
  if ("nullValue" in v) return null;
  if ("booleanValue" in v) return v.booleanValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("timestampValue" in v) return v.timestampValue;
  if ("stringValue" in v) return v.stringValue;
  if ("arrayValue" in v) {
    return Array.isArray(v.arrayValue.values) ? v.arrayValue.values.map(fromFirestoreValue) : [];
  }
  if ("mapValue" in v) {
    const out = {};
    const fields = v.mapValue.fields || {};
    for (const [k, fv] of Object.entries(fields)) {
      out[k] = fromFirestoreValue(fv);
    }
    return out;
  }
  return null;
}

function fromFirestoreDoc(doc) {
  if (!doc || !doc.name) return null;
  const parts = doc.name.split("/");
  const id = parts[parts.length - 1];
  const out = { id };
  const fields = doc.fields || {};
  for (const [k, fv] of Object.entries(fields)) {
    out[k] = fromFirestoreValue(fv);
  }
  return out;
}

function toFirestoreFields(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj || {})) {
    if (v !== undefined) fields[k] = toFirestoreValue(v);
  }
  return fields;
}

async function firestoreFetch(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch (e) {
    data = { raw: text };
  }
  if (!res.ok) {
    const msg = data?.error?.message || `Firestore HTTP ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data;
}

async function listCollection(collectionName, pageSize = 200) {
  const data = await firestoreFetch(`${BASE_DOC_URL}/${encodeURIComponent(collectionName)}?pageSize=${pageSize}`);
  return (data?.documents || []).map(fromFirestoreDoc).filter(Boolean);
}

async function getDocument(collectionName, docId) {
  try {
    const data = await firestoreFetch(`${BASE_DOC_URL}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`);
    return fromFirestoreDoc(data);
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

async function addDocument(collectionName, payload) {
  const data = await firestoreFetch(`${BASE_DOC_URL}/${encodeURIComponent(collectionName)}`, {
    method: "POST",
    body: JSON.stringify({ fields: toFirestoreFields(payload) })
  });
  return fromFirestoreDoc(data);
}

async function setDocument(collectionName, docId, payload, merge = false) {
  let url = `${BASE_DOC_URL}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`;
  if (merge) {
    const keys = Object.keys(payload || {}).filter(k => payload[k] !== undefined);
    if (keys.length > 0) {
      const mask = keys.map(k => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join("&");
      url += `?${mask}`;
    }
  }
  const data = await firestoreFetch(url, {
    method: "PATCH",
    body: JSON.stringify({ fields: toFirestoreFields(payload) })
  });
  return fromFirestoreDoc(data);
}

async function updateDocument(collectionName, docId, payload) {
  return setDocument(collectionName, docId, payload, true);
}

async function deleteDocument(collectionName, docId) {
  await firestoreFetch(`${BASE_DOC_URL}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`, {
    method: "DELETE"
  });
  return true;
}

async function queryEquals(collectionName, fieldPath, value) {
  const body = {
    structuredQuery: {
      from: [{ collectionId: collectionName }],
      where: {
        fieldFilter: {
          field: { fieldPath },
          op: "EQUAL",
          value: toFirestoreValue(value)
        }
      }
    }
  };
  const rows = await firestoreFetch(`${BASE_DOC_URL}:runQuery`, {
    method: "POST",
    body: JSON.stringify(body)
  });
  return (Array.isArray(rows) ? rows : [])
    .filter(r => r.document)
    .map(r => fromFirestoreDoc(r.document));
}

module.exports = {
  toFirestoreValue,
  fromFirestoreValue,
  fromFirestoreDoc,
  toFirestoreFields,
  listCollection,
  getDocument,
  addDocument,
  setDocument,
  updateDocument,
  deleteDocument,
  queryEquals
};
