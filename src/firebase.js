import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  "apiKey": "AIzaSyBIRkttTI1mTO8UNk46B-S95vhC0qPVfNU",
  "authDomain": "pixel-vault-98098.firebaseapp.com",
  "projectId": "pixel-vault-98098",
  "storageBucket": "pixel-vault-98098.firebasestorage.app",
  "messagingSenderId": "850440641722",
  "appId": "1:850440641722:android:64594ffaa286159fb47683"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
