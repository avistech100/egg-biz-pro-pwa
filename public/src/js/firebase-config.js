// Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyAjeaSl4jrniEkyzM0-VPJWIk-jePLTOMo",
  authDomain: "eggbusinesspwa-a310d.firebaseapp.com",
  projectId: "eggbusinesspwa-a310d",
  storageBucket: "eggbusinesspwa-a310d.firebasestorage.app",
  messagingSenderId: "392101222622",
  appId: "1:392101222622:web:758b8523367495785a0a4f",
  measurementId: "G-DBZM2N5PMW"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);

// Initialize services
const auth = firebase.auth();
const db = firebase.firestore();

// Enable offline persistence
db.enablePersistence()
  .catch((err) => {
    console.error("Firebase offline persistence error:", err);
  });

// Global variables
let authManager = null;
let dbManager = null;
let offlineSyncManager = null;