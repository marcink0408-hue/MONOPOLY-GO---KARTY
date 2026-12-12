# Zmiana backendu SSO – custom claim `owner` dla projektu `monopoly-go-c374f`

## Gdzie zastosować

Kod poniżej należy wdrożyć w **repozytorium backendu SSO** (`marcin-platform-sso`, hostowane pod `https://marcin-platform-sso.onrender.com`). Nie jest to część niniejszego repozytorium frontendowego (`MONOPOLY-GO---KARTY`), dlatego nie znajduje się w jego drzewie plików. Zmianę należy wprowadzić w repozytorium backendu i ponownie wdrożyć na Render.

## Dlaczego

Obecne reguły RTDB opierają się na `auth.token.email === 'marcink0408@gmail.com' && auth.token.email_verified === true`. Firebase Custom Token wystawiany przez backend nie gwarantuje obecności tych standardowych pól w `auth.token` po `signInWithCustomToken`, co powoduje `PERMISSION_DENIED` mimo poprawnego uwierzytelnienia (`dbAuthenticated: true`).

Rozwiązanie: backend samodzielnie weryfikuje Google ID token, potwierdza tożsamość właściciela (`marcink0408@gmail.com`, zweryfikowany e-mail) i wystawia Custom Token z dedykowanym custom claimem `owner: true`. Reguły RTDB sprawdzają wyłącznie `auth.token.owner === true`.

## Wymagane zmienne środowiskowe backendu (nie trafiają do frontendu)

- `FIREBASE_SERVICE_ACCOUNT_MARCIN_DOM` – poświadczenia service account projektu `marcin-dom` (do weryfikacji Google ID tokena).
- `FIREBASE_SERVICE_ACCOUNT_MONOPOLY_DB` – poświadczenia service account projektu `monopoly-go-c374f` (do wystawienia Custom Token).
- `OWNER_EMAIL` = `marcink0408@gmail.com`.


## Kompletny kod punktu końcowego `/api/session/custom-token`

Przykład w Node.js/Express (Firebase Admin SDK):

```javascript
const admin = require('firebase-admin');

// Inicjalizacja aplikacji Admin SDK dla projektu marcin-dom (weryfikacja ID tokena Google).
let adminAppAuth;
try {
  const marcinDomCred = admin.credential.cert(
    JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_MARCIN_DOM)
  );
  const marcinDomApp = admin.initializeApp(
    { credential: marcinDomCred, projectId: 'marcin-dom' },
    'marcin-dom-admin'
  );
  adminAppAuth = marcinDomApp.auth();
} catch (e) {
  console.error('[SSO Backend] Brak poświadczeń marcin-dom:', e.message);
}

// Inicjalizacja aplikacji Admin SDK dla projektu monopoly-go-c374f (wystawienie Custom Token).
let adminDbAuth;
try {
  const monopolyDbCred = admin.credential.cert(
    JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_MONOPOLY_DB)
  );
  const monopolyDbApp = admin.initializeApp(
    { credential: monopolyDbCred, projectId: 'monopoly-go-c374f' },
    'monopoly-db-admin'
  );
  adminDbAuth = monopolyDbApp.auth();
} catch (e) {
  console.error('[SSO Backend] Brak poświadczeń monopoly-go-c374f:', e.message);
}

const OWNER_EMAIL = 'marcink0408@gmail.com';

// POST /api/session/custom-token
// Nagłówek: Authorization: Bearer <Google ID token z projektu marcin-dom>
// Body: { idToken, projectId: 'monopoly-go-c374f' }
app.post('/api/session/custom-token', async (req, res) => {
  try {
    const authHeader = req.headers.authorization || '';
    const idToken = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7)
      : null;
    const { projectId } = req.body;

    if (!idToken) {
      return res.status(401).json({ error: 'Brak Google ID tokena.' });
    }
    if (projectId !== 'monopoly-go-c374f') {
      return res.status(403).json({ error: 'Niedozwolony projekt docelowy.' });
    }
    if (!adminAppAuth || !adminDbAuth) {
      return res.status(500).json({ error: 'Backend SSO nie jest skonfigurowany (brak poświadczeń Admin SDK).' });
    }

    // 1. Weryfikacja Google ID tokena w projekcie marcin-dom.
    let decoded;
    try {
      decoded = await adminAppAuth.verifyIdToken(idToken);
    } catch (err) {
      console.error('[SSO Backend] Błąd weryfikacji ID tokena:', err.message);
      return res.status(401).json({ error: 'Nieprawidłowy Google ID token.' });
    }

    // 2. Weryfikacja tożsamości właściciela po stronie serwera.
    // Nie ufamy polu email przesłanemu przez frontend – używamy wyłącznie zweryfikowanego tokena.
    if (decoded.email !== OWNER_EMAIL) {
      return res.status(403).json({ error: 'Adres e-mail nie należy do właściciela.' });
    }
    if (decoded.email_verified !== true) {
      return res.status(403).json({ error: 'Adres e-mail nie został zweryfikowany.' });
    }

    // 3. Wystawienie Custom Token z dedykowanym custom claimiem owner: true.
    const customToken = await adminDbAuth.createCustomToken(decoded.uid, {
      owner: true,
    });

    return res.json({ customToken });
  } catch (err) {
    console.error('[SSO Backend] Błąd wystawiania Custom Token:', err.message);
    return res.status(500).json({ error: 'Wystawienie Custom Token nie powiodło się.' });
  }
});
```

### Uwagi do wdrożenia backendu

- Service account JSON przechowuj wyłącznie w zmiennych środowiskowych Render (nie w kodzie, nie w repozytorium).
- Endpoint wymaga istniejącej sesji SSO / CSRF (zgodnie z obecną architekturą: `/api/session/csrf-token` przed `/api/session/custom-token`).

## Po wdrożeniu backendu

1. Użytkownik loguje się Google w `marcin-dom` (bez zmian).
2. Frontend pobiera Google ID token i wywołuje `/api/session/custom-token`.
3. Backend weryfikuje token, potwierdza `marcink0408@gmail.com` + `email_verified`, wystawia Custom Token z `owner: true`.
4. Frontend wywołuje `signInWithCustomToken(dbAuth, customToken)`.
5. Frontend odświeża ID token (`getIdToken(true)`) i sprawdza claim `owner`.
6. Reguły RTDB `auth.token.owner === true` przyznają dostęp do `marvel_album` i `kalkulator_emerytalny_warianty`.
7. Użytkownicy niebędący właścicielem nie otrzymują claimu `owner` i dostają `PERMISSION_DENIED`.

## Reguly RTDB (plik `database.rules.json` w tym repozytorium)

```json
{
  "rules": {
    "marvel_album": {
      ".read": "auth != null && auth.token.owner === true",
      ".write": "auth != null && auth.token.owner === true"
    },
    "kalkulator_emerytalny_warianty": {
      ".read": "auth != null && auth.token.owner === true",
      ".write": "auth != null && auth.token.owner === true"
    }
  }
}
```

Reguły należy zastosować w projekcie Firebase `monopoly-go-c374f` (Firebase Console → Realtime Database → Reguły, lub `firebase database:rules:set`). Nie otwieraj bazy dla wszystkich zalogowanych ani nie używaj samego `auth != null`.
- Po wdrożeniu zmiany, Custom Token będzie zawierał claim `owner: true`, który trafia do Firebase ID Token w projekcie `monopoly-go-c374f` i jest dostępny w regułach RTDB jako `auth.token.owner`.
