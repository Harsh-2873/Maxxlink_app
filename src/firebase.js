// ---------------------------------------------------------------
// Firebase setup for AutoGear.
//
// STEP 1: Go to https://console.firebase.google.com → Create a project
// STEP 2: In the project, click the "</>" (Web) icon to register a web app
// STEP 3: Copy the config object Firebase gives you and paste it below,
//         replacing the placeholder values.
// STEP 4: Enable Firestore Database (Build → Firestore Database → Create
//         database → Start in TEST MODE for now).
// ---------------------------------------------------------------

import { initializeApp } from "firebase/app";
import { getFirestore, doc, getDoc, setDoc } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBgScfBdO_mwHsm_4H7gZqzn_7xI4qluIE",
  authDomain: "maxxlinkic.firebaseapp.com",
  projectId: "maxxlinkic",
  storageBucket: "maxxlinkic.firebasestorage.app",
  messagingSenderId: "616058328478",
  appId: "1:616058328478:web:f21f07e75160ade757b28f",
  measurementId: "G-5QHGRBYKNF"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Simple key-value wrapper on top of Firestore, so the rest of the app
// doesn't need to know anything about Firestore's document/collection API.
// Every key becomes one document inside the "appdata" collection.
export const storage = {
  async get(key) {
    try {
      const snap = await getDoc(doc(db, "appdata", key));
      if (!snap.exists()) return null;
      return { key, value: snap.data().value };
    } catch (err) {
      console.error("Firebase get error:", err);
      return null;
    }
  },
  async set(key, value) {
    try {
      await setDoc(doc(db, "appdata", key), { value, updatedAt: Date.now() });
      return { key, value };
    } catch (err) {
      console.error("Firebase set error:", err);
      return null;
    }
  },
};
