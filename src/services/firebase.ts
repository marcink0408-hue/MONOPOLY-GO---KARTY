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

export interface FirebaseDbConfig {
  apiKey: string;
  authDomain: string;
  databaseURL?: string;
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
  hasDbConfig = false;

  // Inicjalizuje domyślną aplikację Firebase (projekt marcin-dom) do Authentication.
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

  // Inicjalizuje osobną instancję Firebase (projekt monopoly-go-c374f) do Realtime Database.
  initDatabase(dbConfig: FirebaseDbConfig) {
    if (
      !dbConfig.apiKey ||
      !dbConfig.authDomain ||
      !dbConfig.databaseURL ||
      !dbConfig.projectId ||
      !dbConfig.appId
    ) {
      this.hasDbConfig = false;
      return;
    }

    this.hasDbConfig = true;

    const existing = getApps().find((a) => a.name === 'monopoly-db');
    this.dbApp = existing || initializeApp(dbConfig, 'monopoly-db');

    // Realtime Database jest inicjalizowana raz – na aplikacji Firebase 'monopoly-db'.
    // getDatabase wywoływane jest tylko z aplikacją, bez drugiego argumentu databaseURL,
    // aby uniknąć konfliktu „Database initialized multiple times”.
    if (!this.dbInstance) {
      this.dbInstance = getDatabase(this.dbApp);
    }

    if (!this.dbAuth) {
      this.dbAuth = getAuth(this.dbApp);
    }
    return this.dbInstance;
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

  get hasDatabaseConfig(): boolean {
    return this.hasDbConfig;
  }

  // Uwierzytelnienie w drugim projekcie Firebase (monopoly-go-c374f) przez Custom Token.
  async authenticateDbProject(idToken: string, backendUrl: string): Promise<void> {
    if (!backendUrl) throw new Error('Backend SSO nie jest skonfigurowany. Brak adresu URL backendu.');

    // Jeśli referencja do instancji bazy została wyczyszczona (np. po wylogowaniu),
    // odzyskaj ją z istniejącej aplikacji Firebase 'monopoly-db' zarejestrowanej w getApps().
    // Nie wywołuj getDatabase ponownie – wystarczy odzyskać istniejące referencje.
    if (!this.dbAuth || !this.dbInstance) {
      const existingDbApp = getApps().find((a) => a.name === 'monopoly-db');
      if (existingDbApp) {
        this.dbApp = existingDbApp;
        if (!this.dbInstance) {
          this.dbInstance = getDatabase(this.dbApp);
        }
        if (!this.dbAuth) {
          this.dbAuth = getAuth(this.dbApp);
        }
        this.hasDbConfig = true;
        console.log('[Monopoly] Odzyskano instancję bazy danych monopoly-go-c374f z getApps()');
      } else {
        throw new Error(
          'Baza danych nie jest zainicjalizowana. Brak aplikacji Firebase "monopoly-db". Sprawdź, czy zmienne środowiskowe VITE_FIREBASE_DB_* są ustawione i czy initDatabase zostało wywołane.'
        );
      }
    }

    if (!this.dbAuth) throw new Error('Baza danych nie jest zainicjalizowana.');
    if (!this.dbInstance) throw new Error('Instancja Realtime Database nie jest dostępna.');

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
        'Authorization': 'Bearer ' + idToken,
        ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
      },
      body: JSON.stringify({ idToken, projectId: 'monopoly-go-c374f' }),
    });

    if (!res.ok) throw new Error('Custom token nie został wystawiony');
    const data = await res.json();
    if (!data || !data.customToken) throw new Error('Brak custom tokena w odpowiedzi');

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
    // Nie niszcz referencji do aplikacji Firebase 'monopoly-db' ani Realtime Database.
    // Przy ponownym logowaniu aplikacja nadal istnieje w getApps() i wystarczy odzyskać referencje.
  }

  onAuthStateChanged(callback: (user: User | null) => void) {
    if (!this.authInstance) return () => {};
    return onAuthStateChanged(this.authInstance, callback);
  }

  // Re-eksport funkcji RTDB dla wygody
  rtdbRef = rtdbRef;
  rtdbPush = push;
  rtdbRemove = remove;
  rtdbOnValue = onValue;
  rtdbUpdate = update;
}

export const firebaseService = new FirebaseService();