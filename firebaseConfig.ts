import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

// Configuration provided by the user
const firebaseConfig = {
    apiKey: "AIzaSyAc9DNJW5LlEOCNnhkgkW_FJSScd_oWFhc",
    authDomain: "account-book-be-2569.firebaseapp.com",
    projectId: "account-book-be-2569",
    storageBucket: "account-book-be-2569.firebasestorage.app",
    messagingSenderId: "429031348058",
    appId: "1:429031348058:web:6cfcface363c178483c563",
    measurementId: "G-3DCHVQEW92"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);