import {
  ref as rtdbRef,
  push,
  remove,
  onValue,
  update,
  DataSnapshot,
} from 'firebase/database';
import { firebaseService } from './firebase';

export const DB_PATH = 'marvel_album';

export interface AlbumEntry {
  id?: string;
  account: string;
  albumId: number;
  card: string;
  owned: boolean;
  dup: number;
  date: string;
}

// ---------- typy diagnostyczne RTDB ----------
export type RtdbErrorKind =
  | 'no_data'
  | 'access_denied'
  | 'network_error'
  | 'no_response'
  | 'unknown';

export interface RtdbDiagnostic {
  kind: RtdbErrorKind;
  code: string | null;
  message: string | null;
  details: string;
  path: string;
  timestamp: string;
}

function nowIso(): string {
  return new Date().toISOString();
}

function classifyError(
  err: any,
  path: string,
  hadSnapshot: boolean
): RtdbDiagnostic {
  const code = err?.code ?? err?.['code'] ?? null;
  const message = err?.message ?? String(err ?? 'błąd nieznany');
  const lower = (message + ' ' + (code ?? '')).toLowerCase();

  if (hadSnapshot) {
    return {
      kind: 'no_data',
      code: code || 'no_data',
      message: 'Ścieżka istnieje, ale nie zawiera danych.',
      details: `Odczyt ścieżki ${path} zakończył się pustą migawką (brak danych).`,
      path,
      timestamp: nowIso(),
    };
  }

  if (
    lower.includes('permission denied') ||
    lower.includes('authentication failed') ||
    lower.includes('unauthenticated') ||
    code === 'PERMISSION_DENIED'
  ) {
    return {
      kind: 'access_denied',
      code: code || 'PERMISSION_DENIED',
      message: 'Brak uprawnień do odczytu tej ścieżki w Realtime Database.',
      details: `Odczyt ${path} odrzucony przez reguły bezpieczeństwa RTDB lub brak ważnego uwierzytelnienia.`,
      path,
      timestamp: nowIso(),
    };
  }

  if (
    lower.includes('network') ||
    lower.includes('fetch') ||
    lower.includes('offline') ||
    lower.includes('econnrefused') ||
    lower.includes('ehostunreach') ||
    code === 'NETWORK_ERROR'
  ) {
    return {
      kind: 'network_error',
      code: code || 'NETWORK_ERROR',
      message: 'Błąd sieci podczas odczytu z Realtime Database.',
      details: `Brak połączenia z instancją RTDB dla ścieżki ${path}. Sprawdź połączenie internetowe i dostępność bazy.`,
      path,
      timestamp: nowIso(),
    };
  }

  return {
    kind: 'unknown',
    code: code || 'UNKNOWN_ERROR',
    message: message || 'Nieznany błąd odczytu Realtime Database.',
    details: `Nieoczekiwany błąd przy odczycie ${path}: ${message}.`,
    path,
    timestamp: nowIso(),
  };
}

function buildTimeoutDiagnostic(path: string): RtdbDiagnostic {
  return {
    kind: 'no_response',
    code: 'NO_RESPONSE',
    message: 'Brak odpowiedzi z Realtime Database w wyznaczonym czasie.',
    details: `Przekroczono czas oczekiwania na dane ze ścieżki ${path}. Brak połączenia lub instancja nie odpowiada.`,
    path,
    timestamp: nowIso(),
  };
}

/**
 * Pobiera dane raz z wskazanej ścieżki RTDB.
 * collection - nazwa kolekcji/ścieżki
 * id - opcjonalny identyfikator rekordu; jeśli "all" lub nie podany, pobiera całą kolekcję
 * Rzuca RtdbDiagnostic zamiast tłumić błędy pustym tablicą.
 */
export async function getOnce(collection: string, id?: string | null): Promise<any[]> {
  const db = firebaseService.database;
  if (!db) {
    const diag: RtdbDiagnostic = {
      kind: 'access_denied',
      code: 'NO_DATABASE_INSTANCE',
      message: 'Instancja Realtime Database nie jest zainicjalizowana.',
      details: `firebaseService.database jest null dla ścieżki ${collection}. Sprawdź, czy initDatabase zostało wywołane z poprawnymi zmiennymi VITE_FIREBASE_DB_*.`,
      path: collection,
      timestamp: nowIso(),
    };
    throw diag;
  }

  const path = id && id !== 'all' ? `${collection}/${id}` : collection;

  return new Promise<any[]>((resolve, reject) => {
    let settled = false;

    const unsubscribe = onValue(
      rtdbRef(db, path),
      (snapshot) => {
        if (settled) return;
        settled = true;

        try {
          const val = snapshot.val();
          if (!val) {
            const diag: RtdbDiagnostic = {
              kind: 'no_data',
              code: 'NO_DATA',
              message: 'Ścieżka istnieje, ale nie zawiera danych.',
              details: `getOnce na ${path} zwróciło pustą migawkę (brak danych).`,
              path,
              timestamp: nowIso(),
            };
            resolve([]);
          } else {
            if (typeof val === 'object' && !Array.isArray(val)) {
              resolve(Object.keys(val).map((k) => ({ ...val[k], id: k })));
            } else {
              resolve(Array.isArray(val) ? val : [val]);
            }
          }
        } catch (err) {
          reject(classifyError(err, path, true));
        }

        unsubscribe();
      },
      // Trzeci argument onValue to cancelCallback (function), a nie obiekt options.
      // Poprzednia implementacja przekazywała { onlyOnce: true }, co tłumiło błędy nasłuchiwania.
      (error) => {
        if (settled) return;
        settled = true;

        const diag = classifyError(error, path, false);
        console.error(`[database.getOnce] Błąd RTDB:`, JSON.stringify(diag));
        try { unsubscribe(); } catch { /* ignore */ }
        reject(diag);
      }
    );

    setTimeout(() => {
      if (settled) return;
      settled = true;

      const diag = buildTimeoutDiagnostic(path);
      console.warn(`[database.getOnce] Timeout:`, JSON.stringify(diag));
      try { unsubscribe(); } catch { /* ignore */ }
      reject(diag);
    }, 10000);
  });
}

/**
 * Zapisuje nowy wpis w kolekcji.
 */
export async function pushEntry(collection: string, data: any): Promise<string> {
  const db = firebaseService.database;
  if (!db) throw new Error('Baza danych nie jest zainicjalizowana');

  const newRef = push(rtdbRef(db, collection));
  await newRef.set(data);
  return newRef.key!;
}

/**
 * Aktualizuje istniejący wpis po kluczu.
 */
export async function updateEntry(collection: string, key: string, data: any): Promise<void> {
  const db = firebaseService.database;
  if (!db) throw new Error('Baza danych nie jest zainicjalizowana');

  await update(rtdbRef(db, `${collection}/${key}`), data);
}

/**
 * Usuwa wpis po kluczu.
 */
export async function removeEntry(collection: string, key: string): Promise<void> {
  const db = firebaseService.database;
  if (!db) throw new Error('Baza danych nie jest zainicjalizowana');

  await remove(rtdbRef(db, `${collection}/${key}`));
}

/**
 * Subskrybuje zmiany w kolekcji (nasłuchiwanie na żywo).
 * callback otrzymuje tablicę wpisów przy każdej zmianie.
 * onError jest wywoływany gdy RTDB zgłosi błąd nasłuchiwania (np. brak uprawnień, brak sieci).
 */
export function subscribeToCollection(
  collection: string,
  callback: (entries: any[]) => void,
  onError?: (diag: RtdbDiagnostic) => void
): () => void {
  const db = firebaseService.database;
  if (!db) {
    if (onError) {
      const diag: RtdbDiagnostic = {
        kind: 'access_denied',
        code: 'NO_DATABASE_INSTANCE',
        message: 'Instancja Realtime Database nie jest zainicjalizowana.',
        details: `Brak instancji RTDB dla ścieżki ${collection}.`,
        path: collection,
        timestamp: nowIso(),
      };
      onError(diag);
    }
    return () => {};
  }

  const unsubscribe = onValue(
    rtdbRef(db, collection),
    (snapshot) => {
      const val = snapshot.val();
      if (!val) {
        callback([]);
        return;
      }
      const entries = Object.keys(val).map((k) => ({ ...val[k], id: k }));
      callback(entries);
    },
    // Trzeci argument to cancelCallback (function) – obsługuje błędy nasłuchiwania RTDB.
    (error) => {
      const diag = classifyError(error, collection, false);
      console.error(`[database.subscribeToCollection] Błąd RTDB:`, JSON.stringify(diag));
      if (onError) onError(diag);
    }
  );

  return unsubscribe;
}

export { rtdbRef, push, remove, onValue, update };
export { firebaseService };
export type { RtdbErrorKind, RtdbDiagnostic };