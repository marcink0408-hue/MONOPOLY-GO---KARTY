import {
  User,
  GoogleAuthProvider,
} from 'firebase/auth';
import { firebaseService } from './firebase';

export const OWNER_EMAIL = 'marcink0408@gmail.com';

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  hasFirebaseConfig: boolean;
}

class AuthService {
  private listeners: Array<(user: User | null) => void> = [];

  get state(): AuthState {
    return {
      user: firebaseService.auth?.currentUser ?? null,
      isAuthenticated: this.isAuthenticated,
      hasFirebaseConfig: firebaseService.hasConfig,
    };
  }

  private get isAuthenticated(): boolean {
    const user = firebaseService.auth?.currentUser;
    return !!user && user.email === OWNER_EMAIL && user.email_verified === true;
  }

  async signIn(): Promise<User> {
    if (!firebaseService.auth) {
      throw new Error('Firebase Auth nie jest skonfigurowany.');
    }

    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    const result = await firebaseService.signInWithGoogle(provider);
    const user = result;

    if (user.email !== OWNER_EMAIL || user.email_verified !== true) {
      await firebaseService.signOut();
      throw new Error(
        'Nieuprawnione konto. Tylko właściciel z zweryfikowanym e-mailem może korzystać z ekosystemu.'
      );
    }

    // Ustanów sesję SSO w backendzie
    try {
      const idToken = await user.getIdToken();
      if (idToken) {
        // window.MONOPOLY_SSO będzie dostępne przez globalne okno
        if ((window as any).MONOPOLY_SSO?.login) {
          await (window as any).MONOPOLY_SSO.login(idToken);
        }
        // Uwierzytelnienie w projekcie monopoly-go-c374f
        try {
          await firebaseService.authenticateDbProject(
            idToken,
            (window as any).MONOPOLY_SSO?.backendUrl || ''
          );
        } catch (e) {
          console.warn('[Monopoly] Uwierzytelnienie bazy danych:', (e as Error).message);
        }
      }
    } catch {
      // Ignoruj błędy SSO - nie blokują logowania
    }

    this.notifyListeners();
    return user;
  }

  async signOut(): Promise<void> {
    try {
      const user = firebaseService.auth?.currentUser;
      const token = user ? await user.getIdToken() : null;
      if (token && (window as any).MONOPOLY_SSO?.logout) {
        try { await (window as any).MONOPOLY_SSO.logout(token); } catch { /* ignore */ }
      }
    } catch { /* ignore */ }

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

  getCurrentUser(): User | null {
    return firebaseService.auth?.currentUser ?? null;
  }

  isOwner(user: User | null): boolean {
    return !!user && user.email === OWNER_EMAIL && user.email_verified === true;
  }
}

export const authService = new AuthService();