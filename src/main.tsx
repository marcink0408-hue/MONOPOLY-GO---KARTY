import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './styles/index.css';
import { firebaseService } from './services/firebase';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const dbConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_DB_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_DB_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_DB_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_DB_APP_ID,
};

// Domyślna aplikacja Firebase (marcin-dom) – centralne Authentication (Google SSO).
if (
  firebaseConfig.apiKey &&
  firebaseConfig.authDomain &&
  firebaseConfig.projectId &&
  firebaseConfig.appId
) {
  firebaseService.init(firebaseConfig);
}

// Osobna instancja Firebase (monopoly-go-c374f) – Realtime Database.
// Uwierzytelnienie w tej instancji następuje przez Custom Token po zalogowaniu w marcin-dom.
if (
  dbConfig.apiKey &&
  dbConfig.authDomain &&
  dbConfig.databaseURL &&
  dbConfig.projectId &&
  dbConfig.appId
) {
  firebaseService.initDatabase(dbConfig);
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);