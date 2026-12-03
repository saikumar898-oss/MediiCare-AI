import { initializeApp, getApp, getApps } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getFunctions } from "firebase/functions";

const env = (typeof import.meta !== 'undefined' && import.meta.env) ? import.meta.env : (typeof process !== 'undefined' && process.env) ? process.env : {};

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || "",
  authDomain:
    env.VITE_FIREBASE_AUTH_DOMAIN ||
    "medicare-7348a.firebaseapp.com",
  projectId:
    env.VITE_FIREBASE_PROJECT_ID ||
    "medicare-7348a",
  storageBucket:
    env.VITE_FIREBASE_STORAGE_BUCKET ||
    "medicare-7348a.firebasestorage.app",
  messagingSenderId:
    env.VITE_FIREBASE_MESSAGING_SENDER_ID ||
    "750642024354",
  appId:
    env.VITE_FIREBASE_APP_ID ||
    "1:750642024354:web:eeab95e0f7b28227966cfb",
  measurementId:
    env.VITE_FIREBASE_MEASUREMENT_ID ||
    "G-0LRQ4BY0EH",
};

// Check configuration before initializing Firebase.
export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.apiKey.trim() !== "" &&
    firebaseConfig.apiKey !== "YOUR_API_KEY" &&
    !firebaseConfig.apiKey.includes("YOUR_") &&
    !firebaseConfig.apiKey.includes("PASTE_")
);

let app = null;
let auth = null;
let db = null;
let storage = null;
let functions = null;
let googleProvider = null;

if (isFirebaseConfigured) {
  try {
    app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    storage = getStorage(app);
    functions = getFunctions(app);
    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({
      prompt: "select_account",
    });
    console.info("[Firebase] App, Auth, Firestore (db), Storage, and Functions successfully initialized.");
  } catch (err) {
    console.warn("[Firebase] Initialization error:", err.message);
  }
}

export { app, auth, db, storage, functions, googleProvider };