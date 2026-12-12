import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useAuth } from './hooks/useAuth';
import { useOCR } from './hooks/useOCR';
import { LoginScreen } from './components/LoginScreen';
import { AccountBar } from './components/AccountBar';
import { StatusIndicator } from './components/StatusIndicator';
import { AlbumPage } from './pages/AlbumPage';
import { MissingPage } from './pages/MissingPage';
import { BlitzPage } from './pages/BlitzPage';
import { Modal } from './components/Modal';
import { OCRModal } from './components/OCRModal';
import { Toast } from './components/Toast';
import { ACCOUNT_NAMES } from './data/accounts';
import { initPortalBridge } from './integration/portal-bridge';
import { firebaseService } from './services/firebase';
import { DB_PATH, subscribeToCollection, type RtdbDiagnostic } from './services/database';
import { SetCardModal } from './components/SetCardModal';
import { calculateChance } from './utils/stats';
import './styles/index.css';

export function App() {
  const { user, isAuthenticated, dbAuthenticated, hasFirebaseConfig, signIn, signOut } = useAuth();
  const [online, setOnline] = useState(false);
  const [entries, setEntries] = useState<any[]>([]);
  const [entriesLoading, setEntriesLoading] = useState(false);
  const [entriesError, setEntriesError] = useState<string | null>(null);
  const [currentAccount, setCurrentAccount] = useState<string>('acc_0');
  const [status, setStatus] = useState<{ state: 'loading' | 'online' | 'offline' | 'error'; text: string }>({
    state: 'loading',
    text: 'ĹÄ…czenie z chmurÄ…...',
  });
  const [activeTab, setActiveTab] = useState<'album' | 'missing' | 'blitz'>('album');
  const firstResponseRef = useRef(false);
  const subscriptionIdRef = useRef(0);
  const [modalSet, setModalSet] = useState<any>(null);
  const [ocrResult, setOcrResult] = useState<any>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('marvel_current_account');
      if (saved) setCurrentAccount(saved);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    initPortalBridge();
  }, []);

  useEffect(() => {
    console.log('[Monopoly] useEffect DB:', {
      isAuthenticated,
      dbAuthenticated,
      hasDatabase: !!firebaseService.database,
      dbAuthCurrentUser: firebaseService.dbAuthInstance?.currentUser ? 'tak' : 'nie',
    });

    if (!firebaseService.database) {
      setStatus({ state: 'offline', text: 'Baza danych nie jest skonfigurowana' });
      return;
    }
    if (!isAuthenticated) {
      setStatus({ state: 'loading', text: 'Oczekiwanie na logowanie...' });
      return;
    }
    if (!dbAuthenticated) {
      setStatus({ state: 'loading', text: 'Uwierzytelnianie bazy danych...' });
      return;
    }

    // Unikalny identyfikator tej instancji subskrypcji – chroni przed wyścigiem
    // między starym a nowym useEffect (np. StrictMode lub ponowne uruchomienie efektu).
    const mySubscriptionId = ++subscriptionIdRef.current;

    setEntriesLoading(true);
    setEntriesError(null);

    console.log('[Monopoly] RTDB subskrypcja #' + mySubscriptionId + ': rozpoczynam subskrypcję:', DB_PATH);
    const unsubscribe = subscribeToCollection(DB_PATH, (vals: any[]) => {
      // Jeśli to nie jest aktywna instancja subskrypcji, zignoruj dane.
      if (mySubscriptionId !== subscriptionIdRef.current) {
        return;
      }
      if (!firstResponseRef.current) {
        firstResponseRef.current = true;
        console.log('[Monopoly] RTDB subskrypcja #' + mySubscriptionId + ': pierwsza odpowiedź otrzymana (' + vals.length + ' rekordów)');
      } else {
        console.log('[Monopoly] RTDB subskrypcja #' + mySubscriptionId + ': kolejna aktualizacja (' + vals.length + ' rekordów)');
      }
      setEntries(vals);
      setEntriesLoading(false);
      setEntriesError(null);
      setOnline(true);
      setStatus({ state: 'online', text: 'PołÄ…czono z chmurÄ… · dane na żywo' });
    }, (diag: RtdbDiagnostic) => {
      // Jeśli to nie jest aktywna instancja subskrypcji, zignoruj błąd.
      if (mySubscriptionId !== subscriptionIdRef.current) {
        return;
      }
      // Jeśli dane już przyszły, ignoruj późniejsze błędy (w tym timeout).
      if (firstResponseRef.current) {
        return;
      }
      setEntriesLoading(false);
      setOnline(false);
      switch (diag.kind) {
        case 'access_denied':
          setEntriesError('Brak uprawnień: ' + diag.message);
          setStatus({ state: 'error', text: 'Brak uprawnień do bazy danych' });
          break;
        case 'network_error':
          setEntriesError('Błąd sieci: ' + diag.message);
          setStatus({ state: 'error', text: 'Błąd połączenia z bazą' });
          break;
        case 'no_response':
          setEntriesError('Brak odpowiedzi: ' + diag.message);
          setStatus({ state: 'error', text: 'Brak odpowiedzi z bazy' });
          break;
        case 'no_data':
          setEntriesError('Brak danych: ' + diag.message);
          setStatus({ state: 'error', text: 'Ścieżka danych jest pusta' });
          break;
        default:
          setEntriesError('Błąd bazy danych: ' + diag.message);
          setStatus({ state: 'error', text: 'Błąd odczytu bazy danych' });
      }
      console.error('[Monopoly] Błąd RTDB (' + diag.kind + '):', diag.code, diag.details);
    });

    // Timeout wykrywa brak odpowiedzi tylko gdy nie otrzymano jeszcze żadnych danych.
    const timeout = setTimeout(() => {
      // Jeśli ta instancja subskrypcji nie jest już aktywna, przerwij.
      if (mySubscriptionId !== subscriptionIdRef.current) {
        return;
      }
      if (!firstResponseRef.current && !entriesError) {
        console.warn('[Monopoly] RTDB subskrypcja #' + mySubscriptionId + ': brak odpowiedzi po upływie czasu oczekiwania');
        setEntriesError('Brak odpowiedzi z bazy w wyznaczonym czasie – sprawdź połączenie internetowe i dostępność Realtime Database');
        setStatus({ state: 'error', text: 'Brak odpowiedzi z bazy' });
      }
    }, 5000);

    console.log('[Monopoly] RTDB subskrypcja #' + mySubscriptionId + ': timeout uruchomiony (5000 ms)');
    return () => {
      console.log('[Monopoly] RTDB subskrypcja #' + mySubscriptionId + ': cleanup (anulowanie subskrypcji i timera)');
      unsubscribe();
      clearTimeout(timeout);
      // Nie resetujemy firstResponseRef tutaj – należy do komponentu.
    };
  }, [isAuthenticated, dbAuthenticated]);

  const stats = useMemo(() => {
    return ACCOUNT_NAMES.map((name, i) => {
      const id = 'acc_' + i;
      return calculateChance(id, entries);
    });
  }, [entries]);

  const { scanFiles, handleFileInput, statusText } = useOCR((result) => {
    setOcrResult(result);
  });

  const openModal = useCallback((set: any) => {
    setModalSet(set);
  }, []);

  const closeModal = useCallback(() => {
    setModalSet(null);
  }, []);

  const cycleCard = useCallback(async (albumId: number, card: string) => {
    if (!isAuthenticated) {
      alert('Wymagane zalogowanie');
      return;
    }
    if (!online) {
      alert('Brak poĹ‚Ä…czenia z chmurÄ…');
      return;
    }
    try {
      const entry = entries.find((e) => e.account === currentAccount && e.albumId === albumId && e.card === card);
      if (!entry?.owned) {
        if (entry?.id) {
          await firebaseService.rtdbUpdate(
            firebaseService.rtdbRef(firebaseService.database!, DB_PATH + '/' + entry.id),
            { owned: true, dup: 0 }
          );
        } else {
          await firebaseService.rtdbPush(firebaseService.rtdbRef(firebaseService.database!, DB_PATH), {
            account: currentAccount,
            albumId,
            card,
            owned: true,
            dup: 0,
            date: new Date().toISOString(),
          });
        }
      } else if (entry.dup === 0) {
        await firebaseService.rtdbUpdate(
          firebaseService.rtdbRef(firebaseService.database!, DB_PATH + '/' + entry.id),
          { dup: 1 }
        );
      } else {
        await firebaseService.rtdbRemove(
          firebaseService.rtdbRef(firebaseService.database!, DB_PATH + '/' + entry.id)
        );
      }
    } catch (err: any) {
      alert('BĹ‚Ä…d: ' + err.message);
    }
  }, [currentAccount, entries, isAuthenticated, online, firebaseService]);

  return (
    <div className="app-shell">
      {!hasFirebaseConfig && (
        <div
          id="configError"
          style={{
            display: 'flex',
            position: 'fixed',
            inset: 0,
            background: 'var(--ms-bg-body)',
            zIndex: 9999,
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: 'var(--ms-spacing-xl)',
          }}
        >
          <div style={{ fontSize: '3rem', color: 'var(--ms-error)', marginBottom: 'var(--ms-spacing-md)' }}>âš </div>
          <h2 className="card-title" style={{ color: 'var(--ms-error)' }}>
            Brak konfiguracji Firebase
          </h2>
          <p style={{ marginBottom: 'var(--ms-spacing-md)' }}>
            Aplikacja wymaga skonfigurowania Firebase Auth (wspĂłlne SSO MARCIN PLATFORM).
          </p>
          <p style={{ fontSize: 'var(--ms-font-size-xs)', color: 'var(--ms-text-muted)', marginBottom: 'var(--ms-spacing-lg)' }}>
            Ustaw zmienne __FIREBASE_API_KEY__, __FIREBASE_AUTH_DOMAIN__, __FIREBASE_PROJECT_ID__, __FIREBASE_APP_ID__.
          </p>
        </div>
      )}
      {!isAuthenticated && hasFirebaseConfig && (
        <LoginScreen onLogin={signIn} showConfigError={!hasFirebaseConfig} />
      )}
      {isAuthenticated && (
        <>
          <div
            style={{
              position: 'fixed',
              top: 'var(--ms-spacing-sm)',
              right: 'var(--ms-spacing-sm)',
              zIndex: 1000,
              display: 'flex',
              gap: 'var(--ms-spacing-sm)',
              alignItems: 'center',
            }}
          >
            <span
              id="authUserDisplay"
              style={{
                fontSize: 'var(--ms-font-size-xs)',
                color: 'var(--ms-text-muted)',
                display: 'inline',
              }}
            >
              {user?.displayName || user?.email || 'UĹĽytkownik'}
            </span>
            <button
              type="button"
              id="monopolyLogoutBtn"
              className="btn btn-danger btn-sm"
              onClick={signOut}
            >
              Wyloguj
            </button>
          </div>
          <div className="container">
            <header>
              <h1>đźŽ˛ MARVEL ALBUM TRACKER</h1>
              <p>Monopoly GO! Â· ĹšledĹş braki Â· Wymieniaj siÄ™ Â· Blitze</p>
              <StatusIndicator state={status.state} text={status.text} />
            {entriesError && (
              <div
                style={{
                  padding: 'var(--ms-spacing-md)',
                  background: 'var(--ms-error-bg, #ffe6e6)',
                  color: 'var(--ms-error, #c00)',
                  borderRadius: 'var(--ms-radius)',
                  marginBottom: 'var(--ms-spacing-md)',
                  fontSize: 'var(--ms-font-size-sm)',
                }}
              >
                âš  {entriesError}
              </div>
            )}
            </header>
            <AccountBar
              currentAccount={currentAccount}
              stats={stats}
              onSelectAccount={(id) => {
                setCurrentAccount(id);
                localStorage.setItem('marvel_current_account', id);
              }}
            />
            <div className="tabs">
              <button
                className={`tab-btn ${activeTab === 'album' ? 'active' : ''}`}
                onClick={() => setActiveTab('album')}
              >
                đź“š Album
              </button>
              <button
                className={`tab-btn ${activeTab === 'missing' ? 'active' : ''}`}
                onClick={() => setActiveTab('missing')}
              >
                đź”„ Wymiany
              </button>
              <button
                className={`tab-btn ${activeTab === 'blitz' ? 'active' : ''}`}
                onClick={() => setActiveTab('blitz')}
              >
                â­ ZĹ‚ote Blitze
              </button>
            </div>
            <div id="ocrActionBar" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, flexWrap: 'wrap', margin: '-8px 0 18px' }}>
              <button
                type="button"
                className="filter-btn"
                id="btnScanOcr"
                style={{ borderColor: 'var(--mg-gold)', color: 'var(--mg-gold)' }}
                onClick={() => document.getElementById('ocrFileInput')?.click()}
              >
                đź“¸ Skanuj zrzut ekranu
              </button>
              <input
                type="file"
                id="ocrFileInput"
                accept="image/*"
                style={{ display: 'none' }}
                multiple
                onChange={handleFileInput}
              />
              <span id="ocrStatusText" style={{ fontSize: '0.82rem', color: 'var(--ms-text-muted)' }}>
                {statusText}
              </span>
            </div>
            {activeTab === 'album' && (
              <AlbumPage currentAccount={currentAccount} entries={entries} onOpenModal={openModal} />
            )}
            {activeTab === 'missing' && (
              <MissingPage currentAccount={currentAccount} entries={entries} />
            )}
            {activeTab === 'blitz' && (
              <BlitzPage currentAccount={currentAccount} entries={entries} />
            )}
          </div>
          <Modal isOpen={!!modalSet} onClose={closeModal}>
            {modalSet && (
              <SetCardModal set={modalSet} entries={entries} currentAccount={currentAccount} cycleCard={cycleCard} onClose={closeModal} />
            )}
          </Modal>
          <OCRModal
            isOpen={!!ocrResult}
            onClose={() => setOcrResult(null)}
            result={ocrResult}
          />
          <Toast />
        </>
      )}
    </div>
  );
}
