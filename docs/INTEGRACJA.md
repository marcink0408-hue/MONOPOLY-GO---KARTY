# MONOPOLY GO – Karty – Dokumentacja integracji z MARCIN PLATFORM

## 1. Cel

Aplikacja Monopoly GO – Karty została zintegrowana z portalem MARCIN PLATFORM poprzez trzy centralne mechanizmy:

- centralny asystent AI,
- globalną wyszukiwarkę,
- system powiadomień.

Integracja zachowuje pełną niezależność obu repozytoriów. Portal nie zawiera kopii aplikacji ani nie modyfikuje jej kodu źródłowego. Komunikacja odbywa się wyłącznie przez mechanizm `postMessage` z ukrytego iframa w portalu do aplikacji, z weryfikacją `origin` i `source`.

## 2. Architektura adaptera

Most integracyjny znajduje się w pliku:

`js/integration/portal-bridge.js`

Jest to moduł ES (`type="module"`) importujący `dbService` z `../services/database.js` i udostępniający funkcje:

- `initPortalBridge()` – inicjalizuje nasłuchiwanie wiadomości `postMessage` z portalu,
- `isPortalBridgeActive()` – zwraca `true` jeśli most jest aktywny,
- eksportuje stałe: `APP_ID`, `APP_NAME`, `APP_URL`, `PORTAL_ORIGIN`, `MESSAGE_TYPE_REQUEST`, `MESSAGE_TYPE_RESPONSE`, `INTEGRATION_COLLECTIONS`.

Most jest inicjalizowany automatycznie po załadowaniu modułu (blok `if (typeof window !== "undefined") { initPortalBridge(); }`).

Stałe kluczowe:

| Stała | Wartość |
|-------|---------|
| `APP_ID` | `monopoly-go-karty` |

## 3. Kontrakt komunikacyjny (postMessage)

Komunikacja między portalem a aplikacją odbywa się przez ukryty iframe w portalu (`portal/src/js/monopoly-go-karty-integration.js`) i most w aplikacji (`js/integration/portal-bridge.js`).

### Wiadomość żądania (z portalu do aplikacji)

```json
{
  "type": "MONOPOLY_GO_KARTY_INTEGRATION_REQUEST",
  "id": "mgk_<timestamp>_<random>",
  "action": "ping | ai_context | search | notifications | get_record",
  "payload": { "query": "...", "limit": 10, "collection": "...", "id": "..." },
  "timestamp": "2026-12-11T..."
}
```

### Wiadomość odpowiedzi (z aplikacji do portalu)

```json
{
  "type": "MONOPOLY_GO_KARTY_INTEGRATION_RESPONSE",
  "requestId": "<id żądania>",
  "success": true,
  "data": { ... },
  "error": null,
  "timestamp": "2026-12-11T..."
}
```

### Zasady bezpieczeństwa komunikacji

- Wiadomości są przyjmowane wyłącznie z `PORTAL_ORIGIN` (`https://marcink0408-hue.github.io`).
- Wymagany jest niepusty `event.source`.
- Każda wiadomość musi mieć pole `type` równe `MESSAGE_TYPE_REQUEST`, niepusty `id` (string) oraz `action` (string).
- Odpowiedzi są wysyłane z powrotem przez `source.postMessage(response, PORTAL_ORIGIN)`.
- **Żadne tokeny uwierzytelniające, klucze API ani ustawienia techniczne nie są przekazywane przez ten kanał.**
- Aplikacja nie zakłada dostępu do JavaScript innego dokumentu ani innego originu.

### Obsługiwane akcje

## 4. Kontekst AI (centralny asystent)

Adapter udostępnia asystentowi AI rzeczywiste dane kolekcji użytkownika, ograniczone do danych właściciela (uwierzytelnionego przez Firebase Auth). Nie przesyła całej bazy danych – jedynie zagregowane statystyki i ograniczoną listę pozycji pasujących do zapytania.

### Zakres udostępnianych danych AI

- liczba posiadanych kart,
- liczba brakujących kart,
- liczba duplikatów (karty powielone) oraz łączna liczba sztuk duplikatów,
- postęp albumów/zestawów (posiadane z całkowitej, procent ukończenia, ukończone i w toku),
- karty potrzebne do ukończenia zestawów (brakujące w niekompletnych albumach),
- karty dostępne do wymiany (duplikaty z liczbą sztuk),
- historia wymian (ostatnie 10, z partnerem, typem, datą, statusem),
- statystyki kolekcji (łącznie kart, posiadane, brakujące, duplikaty, albumy, wymiany),
- karty pasujące do zapytania użytkownika (filtrowane po nazwie, typie, rzadkości).

### Zasady bezpieczeństwa i prawdziwości AI

- Dane pochodzą wyłącznie z bazy Firestore uwierzytelnionego właściciela.

## 5. Globalna wyszukiwarka

Adapter rejestruje się jako provider wyszukiwania w portalu. Wyszukiwarka umożliwia odnajdywanie rzeczywistych danych:

- nazwy kart,
- albumy i zestawy,
- wymiany (historia),
- brakujące karty,
- duplikaty,
- karty dostępne do wymiany.

Każdy wynik wyszukiwania zawiera:

| Pole | Opis |
|------|------|
| `id` | Identyfikator rekordu |
| `title` | Nazwa (karta, album, wymiana) |
| `description` | Krótki opis |
| `type` | Typ wyniku: `card`, `album`, `trade` |
| `source` | `Monopoly GO – Karty` |

## 6. System powiadomień

Adapter udostępnia powiadomienia dotyczące wyłącznie zdarzeń rzeczywiście obsługiwanych przez aplikację:

| Kategoria | Opis | Warunek |
|-----------|------|---------|
| `album_completed` | Zestaw ukończony | Wszystkie karty w albumie posiadane |
| `album_progress` | Postęp albumu | Powyżej 50% kart posiadanych |
| `new_duplicate` | Nowy duplikat karty | Karta ma `duplicates > 0` |
| `trade_available` | Karta dostępna do wymiany | Karta ma `duplicates >= 1` |
| `missing_card` | Ostatnia brakująca karta | W albumie pozostaje jedna brakująca karta |

Każde powiadomienie zawiera:

| Pole | Opis |
|------|------|
| `id` | Unikalny identyfikator powiadomienia |
| `title` | Tytuł |
| `content` | Krótka treść |
| `date` | Data zdarzenia (ISO) |
| `category` | Kategoria (z tabeli powyżej) |
| `source` | `Monopoly GO – Karty` |

## 7. Dostępne typy danych

### Karta (kolekcja `cards`)

| Pole | Typ | Opis |
|------|-----|------|
| `id` | string | Identyfikator karty |
| `name` / `cardName` | string | Nazwa karty |
| `set` / `album` / `collection` | string | Zestaw/album |
| `stickerType` / `type` | string | Typ naklejki (zwykła/złota/rzadka) |
| `rarity` / `starLevel` / `stars` | string/number | Rzadkość (gwiazdki) |
| `owned` / `status` | bool/string | Status posiadania |
| `duplicates` | number | Liczba duplikatów |
| `createdAt` / `updatedAt` | string | Daty |

### Album/Zestaw (kolekcja `collections`)

| Pole | Typ | Opis |
|------|-----|------|
| `id` | string | Identyfikator albumu |
| `name` / `title` | string | Nazwa albumu |
| `set` / `theme` / `description` | string | Opis zestawu |
| `cards` | array | Lista kart w albumie |
| `createdAt` / `updatedAt` | string | Daty |

### Wymiana (kolekcja `trades`)

| Pole | Typ | Opis |

## 8. Zasady bezpieczeństwa

- Komunikacja tylko z zaufanego originu (`PORTAL_ORIGIN`).
- Weryfikacja `event.source` przed przetworzeniem wiadomości.
- Brak przekazywania tokenów uwierzytelniających, kluczy API ani haseł przez `postMessage`.
- Odczyt danych wyłącznie dla uwierzytelnionego właściciela (reguły Firebase RTDB).
- Brak automatycznych operacji zmieniających dane użytkownika.
- Brak fikcyjnych danych ani demonstracyjnych wyników.
- Brak płatnych usług i kluczy API w publicznym frontendu.

## 9. Ograniczenia integracji

- Prawdziwy model AI nie jest jeszcze skonfigurowany (używany jest `DemoProvider` w portalu). Adapter aplikacji jest gotowy, ale asystent działa jako szkielet architektoniczny.
- Aplikacja nie ma własnego systemu logowania – dziedziczy uwierzytelnienie z portalu MARCIN PLATFORM (Firebase Auth, projekt `marcin-dom`).
- Dane aplikacji znajdują się w osobnym projekcie Firebase (`monopoly-go-c374f`), wymagającym wymiany ID tokena na Custom Token (mechanizm SSO już istnieje w aplikacji).
- Integracja oferuje wyłącznie odczyt danych (brak zapisu/modyfikacji przez portal).
- Adresy wdrożeniowe (GitHub Pages) muszą być ustawione ręcznie w rejestrze aplikacji po wdrożeniu.

## 10. Rejestracja w portalu

Aplikacja jest zarejestrowana w `marcin-platform/portal/src/js/app-registry.js` jako `monopoly-go-karty` z flagami:

- `aiIntegration: true`
- `searchAdapter: true`
- `notificationAdapter: true`

Funkcje są oznaczone jako aktywne wyłącznie w zakresie rzeczywiście zaimplementowanym (adapter postMessage istnieje i jest zarejestrowany w portalu).

|------|-----|------|
| `id` | string | Identyfikator wymiany |
| `type` / `title` | string | Typ wymiany |
| `partner` | string | Partner wymiany |
| `status` | string | Status wymiany |
| `cards` | array | Karty w wymianie |
| `createdAt` / `date` | string | Data |

| `recordId` | Identyfikator powiązanego rekordu (karty lub albumu) |
| `url` | Adres prowadzący do modułu w aplikacji |
| `read` | Czy przeczytane (`false` domyślnie) |

Powiadomienia są generowane na podstawie bieżącego stanu bazy przy każdym żądaniu `notifications`, co eliminuje problem wielokrotnego generowania tego samego powiadomienia przy każdym odświeżeniu. Maksymalna liczba powiadomień to 30, sortowane malejąco po dacie.

Wykorzystywane są istniejące mechanizmy przechowywania danych (Firebase RTDB). Nie tworzy się nowej bazy.

| `url` | Bezpośredni adres do modułu w aplikacji (np. `#collection#<id>`, `#albums#<id>`, `#trades#<id>`) |
| `icon` | Emoji (`🃏`, `📘`, `🔄`) |
| `date` | Data aktualizacji/utworzenia rekordu |

### Wydajność

Wyszukiwanie nie pobiera całej bazy przy każdym znaku – dane są pobierane raz (z kolekcji `cards`, `collections`, `trades`) i filtrowane po stronie aplikacji w odpowiedzi na zapytanie portalu. Limit wyników jest ograniczony do 20.

- Nie przesyła się całej bazy danych, jeśli wystarczy ograniczony kontekst.
- Nie przekazuje się tokenów, kluczy API ani ustawień technicznych.
- Nie wymyśla się kart, albumów, statystyk ani możliwości wymiany.
- Nie deklaruje się wykonania operacji, jeśli asystent jedynie przekazał informację.
- Nie wykonuje się automatycznie wymian ani innych operacji zmieniających dane.
- Portal nadal używa `DemoProvider` – rzeczywisty adapter aplikacji jest przygotowany, ale nie deklaruje się, że prawdziwy model AI już działa.


| Akcja | Opis | Payload | Odpowiedź |
|-------|------|---------|-----------|
| `ping` | Sprawdzenie dostępności mostu | `{}` | `{ appId, appName, version, status, collections, url }` |
| `ai_context` | Kontekst dla asystenta AI | `{ query, limit } | `{ success, data: <tekst kontekstu> }` |
| `search` | Wyszukiwanie rekordów | `{ query, limit } | `{ success, data: [SearchResult] }` |
| `notifications` | Pobranie powiadomień | `{}` | `{ success, data: [NotificationItem] }` |
| `get_record` | Pobranie pojedynczego rekordu | `{ collection, id } | `{ success, data: <rekord> }` |

### Obsługa błędów

Każda akcja jest otoczona blokiem `try/catch`. W przypadku błędu wysyłana jest odpowiedź z `success: false` oraz polem `error` zawierającym komunikat. Błędy nie przerywają działania mostu.

| `APP_NAME` | `Monopoly GO – Karty` |
| `APP_URL` | `https://marcink0408-hue.github.io/MONOPOLY-GO---KARTY/` |
| `PORTAL_ORIGIN` | `https://marcink0408-hue.github.io` |
| `MESSAGE_TYPE_REQUEST` | `MONOPOLY_GO_KARTY_INTEGRATION_REQUEST` |
| `MESSAGE_TYPE_RESPONSE` | `MONOPOLY_GO_KARTY_INTEGRATION_RESPONSE` |
| `INTEGRATION_COLLECTIONS` | `["cards", "collections", "trades"]` |

Kolekcje udostępniane przez integrację (tylko odczyt):

| Kolekcja | Opis |
|----------|------|
| `cards` | Karty z kolekcji (nazwa, zestaw, posiadanie, duplikaty, rzadkość, typ) |
| `collections` | Albumy i zestawy kart (nazwa, lista kart, postęp) |
| `trades` | Historia wymian (partner, typ, data, status, karty) |
