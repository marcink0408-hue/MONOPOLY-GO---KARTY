import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  Auth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  signInWithCustomToken,
  User,
} from 'firebase/auth';
import {
  getDatabase,
  Database,
  ref as rtdbRef,
  push,
  remove,
  onValue,
  update,
} from 'firebase/database';

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
}

class FirebaseService {
  private app: FirebaseApp | null = null;
  private authInstance: Auth | null = null;
  private dbInstance: Database | null = null;
  private dbApp: FirebaseApp | null = null;
  private dbAuth: Auth | null = null;

  hasConfig = false;

  init(config: FirebaseConfig) {
    if (!config.apiKey || !config.authDomain || !config.projectId || !config.appId) {
      this.hasConfig = false;
      return;
    }

    this.hasConfig = true;

    // Inicjalizacja aplikacji Firebase (tylko jeśli jeszcze nie istnieje)
    const existing = getApps().find((a) => a.name === '[DEFAULT]');
    this.app = existing || initializeApp(config);
    this.authInstance = getAuth(this.app);
  }

  get appInstance(): FirebaseApp | null {
    return this.app;
  }

  get auth(): Auth | null {
    return this.authInstance;
  }

  get database(): Database | null {
    return this.dbInstance;
  }

  // Uwierzytelnienie w drugim projekcie Firebase (monopoly-go-c374f)
  async authenticateDbProject(idToken: string, backendUrl: string): Promise<void> {
    if (!backendUrl) return;

    let csrfToken: string | null = null;
    try {
      const cres = await fetch(`${backendUrl}/api/session/csrf-token`, {
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      if (cres.ok) {
        const cdata = await cres.json();
        csrfToken = (cdata as { csrfToken?: string }).csrfToken || null;
      }
    } catch { /* ignore */ }

    const res = await fetch(`${backendUrl}/api/session/custom-token`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
      },
      body: JSON.stringify({ idToken, projectId: 'monopoly-go-c374f' }),
    });

    if (!res.ok) throw new Error('Custom token nie został wystawiony');
    const data = await res.json();
    if (!data || !data.customToken) throw new Error('Brak custom tokena w odpowiedzi');

    const firebaseConfig = this.app?.options;
    if (!firebaseConfig) throw new Error('Firebase config nie jest zainicjalizowany');

    const dbConfig = {
      apiKey: firebaseConfig.apiKey as string,
      authDomain: firebaseConfig.authDomain as string,
      databaseURL: '', // uzupełnić ręcznie
      projectId: 'monopoly-go-c374f',
      appId: firebaseConfig.appId as string,
    };

    this.dbApp = initializeApp(dbConfig, 'monopoly-db');
    this.dbAuth = getAuth(this.dbApp);
    await signInWithCustomToken(this.dbAuth, data.customToken);
  }

  get dbAppInstance(): FirebaseApp | null {
    return this.dbApp;
  }

  get dbAuthInstance(): Auth | null {
    return this.dbAuth;
  }

  async signInWithGoogle(provider: GoogleAuthProvider): Promise<User> {
    if (!this.authInstance) throw new Error('Firebase Auth nie jest skonfigurowany.');
    provider.setCustomParameters({ prompt: 'select_account' });
    const result = await signInWithPopup(this.authInstance, provider);
    return result.user;
  }

  async signOut(): Promise<void> {
    if (this.authInstance) await signOut(this.authInstance);
    if (this.dbAuth) {
      try { await signOut(this.dbAuth); } catch { /* ignore */ }
    }
    this.dbApp = null;
    this.dbAuth = null;
  }

  onAuthStateChanged(callback: (user: User | null) => void) {
    if (!this.authInstance) return () => {};
    return onAuthStateChanged(this.authInstance, callback);
  }

  initDatabase(app: FirebaseApp, databaseURL?: string) {
    if (databaseURL && !databaseURL.includes('__')) {
      this.dbInstance = getDatabase(app, databaseURL);
    } else if (this.app) {
      this.dbInstance = getDatabase(this.app);
    }
    return this.dbInstance;
  }

  // Re-eksport funkcji RTDB dla wygody
  rtdbRef = rtdbRef;
  rtdbPush = push;
  rtdbRemove = remove;
  rtdbOnValue = onValue;
  rtdbUpdate = update;
}

export const firebaseService = new FirebaseService();