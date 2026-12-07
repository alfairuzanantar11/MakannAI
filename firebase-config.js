// ============================================================
//  firebase-config.js — Shared Firebase Configuration
//  Project: wad2026-b6c7c
// ============================================================
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/12.9.0/firebase-app.js";
import { initializeFirestore, getFirestore } from "https://www.gstatic.com/firebasejs/12.9.0/firebase-firestore.js";

export const firebaseConfig = {
  apiKey:            "AIzaSyDiUn1geiAd8FHNQtR6L6VcR-hzc_1Ux44",
  authDomain:        "wad2026-b6c7c.firebaseapp.com",
  projectId:         "wad2026-b6c7c",
  storageBucket:     "wad2026-b6c7c.firebasestorage.app",
  messagingSenderId: "1077286369453",
  appId:             "1:1077286369453:web:0bd30f4678a99090dbee24"
};

export const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Force HTTP long-polling so Firestore reads/writes/listeners work reliably
// through intercepting HTTP/HTTPS proxies such as OWASP ZAP.
let firestoreInstance;
try {
  firestoreInstance = initializeFirestore(app, {
    experimentalForceLongPolling: true
  });
} catch (e) {
  firestoreInstance = getFirestore(app);
}

export const db = firestoreInstance;
