import { collection, addDoc, updateDoc, doc } from "https://www.gstatic.com/firebasejs/12.9.0/firebase-firestore.js";
import { db } from "./firebase-config.js";

window.db = db;

// Save new menu to Firestore
window.saveMenuToFirestore = async function(item) {
  return await addDoc(collection(db, "products"), item);
};

// Update stock
window.updateStockFirestore = async function(id, stock) {
  return await updateDoc(doc(db, "products", id), { stock });
};
