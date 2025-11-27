import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.3/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.3/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAuqu0S1VJiGbqGuSIviC_4SQxiUUIh1Fo",
  authDomain: "gerenciador-definitivo.firebaseapp.com",
  projectId: "gerenciador-definitivo",
  storageBucket: "gerenciador-definitivo.firebasestorage.app",
  messagingSenderId: "572144971974",
  appId: "1:572144971974:web:86e9a13c94465566cd67c7"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
