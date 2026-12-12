import {
  User,
  GoogleAuthProvider,
} from 'firebase/auth';
import { firebaseService } from './firebase';
import { ssoService } from './sso';

export const OWNER_EMAIL = 'marcink0408@gmail.com';

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  hasFirebaseConfig: boolean;
}

class AuthService {
  private listeners: Array<(user: User | null) => void> = [];
  private dbListeners: Array<(authenticated: boolean) => void> = [];
  private dbAuthenticated = false;

  get state(): AuthState {
    return {
      user: firebaseService.auth?.currentUser ?? null,
      isAuthenticated: this.isAuthenticated,
      dbAuthenticated: this.dbAuthenticated,
      hasFirebaseConfig: firebaseService.hasConfig,
    };
  }

  private get isAuthenticated(): boolean {
    const user = firebaseService.auth?.currentUser;
    return !!user && user.email === OWNER_EMAIL && user.emailVerified === true;
  }

  get isDbAuthenticated(): boolean {
    return this.dbAuthenticated;
  }

  async signIn(): Promise<User> {
    if (!firebaseService.auth) {
      throw new Error('Firebase Auth nie jest skonfigurowany.');
    }

    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    const result = await firebaseService.signInWithGoogle(provider);
    const user = result;

    if (user.email !== OWNER_EMAIL || user.emailVerified !== true) {
      await firebaseService.signOut();
      throw new Error(
        'Nieuprawnione konto. Tylko właściciel z zweryfikowanym e-mailem może korzystać z ekosystemu.'
      );
    }

    // Ustanów sesję SSO w backendzie i uwierzytelnij projekt monopoly-go-c374f
    try {
      const idToken = await user.getIdToken();
      if (idToken) {
        console.log('[Monopoly] ID token pobrany, rozpoczynam uwierzytelnienie bazy danych...');

        // Ustanów sesję SSO w backendzie przez SsoService (POST /api/session/login z Authorization: Bearer)
        try {
          await ssoService.login(idToken);
          console.log('[Monopoly] Sesja SSO ustanowiona w backendzie');
        } catch (e) {
          console.warn('[Monopoly] Błąd sesji SSO:', (e as Error).message);
        }

        const backendUrl = ssoService.backendUrl;
        console.log('[Monopoly] Backend URL:', backendUrl ? 'ustawiony' : 'BRAKUJE');

        try {
          await firebaseService.authenticateDbProject(idToken, backendUrl);

          // Odśwież ID token w projekcie RTDB, aby custom claim `owner`
          // wystawiony przez backend był aktualny w dbAuth.currentUser.
          const dbUser = firebaseService.dbAuthInstance?.currentUser;
          if (!dbUser) {
            throw new Error('Brak zalogowanego użytkownika w projekcie Realtime Database.');
          }
          const freshIdToken = await dbUser.getIdToken(true);
          const claims = freshIdToken ? this.decodeJwtPayload(freshIdToken) : null;
          if (claims?.owner !== true) {
            // Backend nie przyznał uprawnienia właściciela – nie pozwalaj na dostęp do bazy.
            try { await firebaseService.signOut(); } catch { /* ignore */ }
            this.dbAuthenticated = false;
            this.notifyDbListeners();
            throw new Error('Brak uprawnień właściciela (owner) w projekcie Realtime Database monopoly-go-c374f.');
          }

          this.dbAuthenticated = true;
          console.log('[Monopoly] Uwierzytelnienie bazy danych (monopoly-go-c374f) zakończone sukcesem');
          console.log('[Monopoly] dbAuth.currentUser:', firebaseService.dbAuthInstance?.currentUser ? 'tak' : 'nie');
          console.log('[Monopoly] db owner claim:', claims?.owner === true);
        } catch (e) {
          this.dbAuthenticated = false;
          this.notifyDbListeners();
          console.error('[Monopoly] Błąd uwierzytelnienia bazy danych:', (e as Error).message);
          throw e;
        }
      }
    } catch (e) {
      this.dbAuthenticated = false;
      this.notifyDbListeners();
      console.error('[Monopoly] Błąd podczas inicjalizacji SSO i bazy danych:', (e as Error).message);
      throw e;
    }

    this.notifyDbListeners();
    this.notifyListeners();
    return user;
  }

  async signOut(): Promise<void> {
    try {
      const user = firebaseService.auth?.currentUser;
      const token = user ? await user.getIdToken() : null;
      if (token) {
        try { await ssoService.logout(token); } catch { /* ignore */ }
      }
    } catch { /* ignore */ }

    this.dbAuthenticated = false;
    this.notifyDbListeners();
    await firebaseService.signOut();
    this.notifyListeners();
  }

  onAuthStateChanged(callback: (user: User | null) => void): () => void {
    this.listeners.push(callback);
    const unsubscribe = firebaseService.onAuthStateChanged((user) => {
      callback(user);
    });
    return () => {
      this.listeners = this.listeners.filter((l) => l !== callback);
      unsubscribe();
    };
  }

  notifyListeners() {
    const user = firebaseService.auth?.currentUser ?? null;
    this.listeners.forEach((cb) => cb(user));
  }

  notifyDbListeners() {
    this.dbListeners.forEach((cb) => cb(this.isDbAuthenticated));
  }

  onDbAuthStateChanged(callback: (authenticated: boolean) => void): () => void {
    this.dbListeners.push(callback);
    // Powiadom od razu o aktualnym stanie
    callback(this.isDbAuthenticated);
    const unsubscribe = firebaseService.onAuthStateChanged(() => {
      callback(this.isDbAuthenticated);
    });
    return () => {
      this.dbListeners = this.dbListeners.filter((l) => l !== callback);
      unsubscribe();
    };
  }

  getCurrentUser(): User | null {
    return firebaseService.auth?.currentUser ?? null;
  }

  isOwner(user: User | null): boolean {
    return !!user && user.email === OWNER_EMAIL && user.emailVerified === true;
  }

  // Referencja do instancji Auth w projekcie Realtime Database (monopoly-go-c374f).
  get dbAuth(): Auth | null {
    return firebaseService.dbAuthInstance;
  }

  // Dekoduje payload ID tokena wyłącznie do celów diagnostycznych / odczytu claimów.
  // Nie weryfikuje podpisu i nie loguje pełnego tokena.
  private decodeJwtPayload(token: string): any {
    try {
      const base64 = token.split('.')[1];
      if (!base64) return null;
      const base64Url = base64.replace(/-/g, '+').replace(/_/g, '/');
      const json = decodeURIComponent(
        atob(base64Url)
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      return JSON.parse(json);
    } catch {
      return null;
    }
  }

  // Zwraca true tylko gdy ID token w projekcie RTDB zawiera custom claim owner === true.
  // Wymaga świeżego ID tokena (getIdToken(true)), aby custom claim z custom tokena był aktualny.
  async getDbOwner(): Promise<boolean> {
    const dbUser = this.dbAuth?.currentUser;
    if (!dbUser) return false;
    try {
      const token = await dbUser.getIdToken(true);
      const claims = token ? this.decodeJwtPayload(token) : null;
      return claims?.owner === true;
    } catch {
      return false;
    }
  }
}

export const authService = new AuthService();