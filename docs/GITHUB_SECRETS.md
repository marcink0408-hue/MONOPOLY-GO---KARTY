# Sekrety GitHub – MONOPOLY-GO---KARTY

Poniższa tabela zawiera pełną listę sekretów GitHub wymaganych do poprawnego budowania i wdrażania aplikacji na GitHub Pages. Wartości sekretów nie są tutaj ujawniane.

## Architektura

| Projekt Firebase | Przeznaczenie |
|---|---|
| `marcin-dom` | Centralne uwierzytelnianie Google (Auth), wspólna sesja użytkownika |
| `monopoly-go-c374f` | Realtime Database aplikacji Monopoly GO (dostęp przez Custom Token) |

## Tabela sekretów

| Nazwa sekretu GitHub | Projekt Firebase | Przeznaczenie | Skąd pobrać wartość |
|---|---|---|---|
| `VITE_FIREBASE_API_KEY` | `marcin-dom` | Klucz API Firebase Auth (marcin-dom) | Firebase Console → marcin-dom → Ustawienia projektu → Ogólne → Twoje aplikacje → Config → `apiKey` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `marcin-dom` | Domena uwierzytelniania (marcin-dom) | Firebase Console → marcin-dom → Ustawienia projektu → Ogólne → Twoje aplikacje → Config → `authDomain` |
| `VITE_FIREBASE_PROJECT_ID` | `marcin-dom` | Identyfikator projektu Firebase Auth | Firebase Console → marcin-dom → Ustawienia projektu → Ogólne → `projectId` |
| `VITE_FIREBASE_APP_ID` | `marcin-dom` | Identyfikator aplikacji Firebase (marcin-dom) | Firebase Console → marcin-dom → Ustawienia projektu → Ogólne → Twoje aplikacje → Config → `appId` |
| `VITE_FIREBASE_DB_API_KEY` | `monopoly-go-c374f` | Klucz API Firebase dla bazy danych (monopoly-go-c374f) | Firebase Console → monopoly-go-c374f → Ustawienia projektu → Ogólne → Twoje aplikacje → Config → `apiKey` |
| `VITE_FIREBASE_DB_AUTH_DOMAIN` | `monopoly-go-c374f` | Domena uwierzytelniania dla bazy danych | Firebase Console → monopoly-go-c374f → Ustawienia projektu → Ogólne → Twoje aplikacje → Config → `authDomain` |
| `VITE_FIREBASE_DB_PROJECT_ID` | `monopoly-go-c374f` | Identyfikator projektu bazy danych | Firebase Console → monopoly-go-c374f → Ustawienia projektu → Ogólne → `projectId` |
| `VITE_FIREBASE_DB_APP_ID` | `monopoly-go-c374f` | Identyfikator aplikacji Firebase dla bazy danych | Firebase Console → monopoly-go-c374f → Ustawienia projektu → Ogólne → Twoje aplikacje → Config → `appId` |
| `VITE_FIREBASE_DATABASE_URL` | `monopoly-go-c374f` | Adres URL Realtime Database | Firebase Console → monopoly-go-c374f → Build → Realtime Database → adres URL bazy |
| `VITE_OWNER_EMAIL` | — | Adres e-mail właściciela (jedyny dozwolony do logowania) | Ustawienie własne: `marcink0408@gmail.com` |
| `VITE_SSO_BACKEND_URL` | — | Adres centralnego backendu sesji SSO | Wdrożony backend SSO, np. `https://marcin-platform-sso.onrender.com` |

## Uwagi

- Sekrety z prefiksem `VITE_` są wstrzykiwane do procesu budowania Vite jako zmienne środowiskowe (`import.meta.env.VITE_*`).
- Nie umieszczaj kluczy prywatnych Firebase Admin SDK w frontendzie ani w repozytorium. Custom Token jest wymieniany wyłącznie po stronie klienta przez backendu SSO (`/api/session/custom-token`).
- Przed pierwszym wdrożeniem dodaj wszystkie powyższe sekrety w ustawieniach repozytorium na GitHubie: **Settings → Secrets and variables → Actions**.