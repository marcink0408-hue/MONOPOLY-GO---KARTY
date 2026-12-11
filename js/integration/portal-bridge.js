/**
 * MONOPOLY GO – Karty – most integracyjny z MARCIN PLATFORM (postMessage).
 * Nasłuchuje wiadomości z portalu i odpowiada na nie używając istniejących
 * mechanizmów aplikacji (Firebase, dbService). Nie przekazuje tokenów ani kluczy API.
 *
 * Komunikacja odbywa się przez postMessage z walidacją origin/source.
 * Wszystkie dane pochodzą z rzeczywistej bazy Firestore aplikacji.
 */

import { dbService } from "../services/database.js";

const PORTAL_ORIGIN = "https://marcink0408-hue.github.io";
const MESSAGE_TYPE_REQUEST = "MONOPOLY_GO_KARTY_INTEGRATION_REQUEST";
const MESSAGE_TYPE_RESPONSE = "MONOPOLY_GO_KARTY_INTEGRATION_RESPONSE";

const APP_ID = "monopoly-go-karty";
const APP_NAME = "Monopoly GO – Karty";
const APP_URL = "https://marcink0408-hue.github.io/MONOPOLY-GO---KARTY/";
const MAX_NOTIFICATIONS = 30;
const MAX_SEARCH_RESULTS = 20;

// Kolekcje udostępniane przez integrację (tylko odczyt, bez ustawień z kluczami AI)
const INTEGRATION_COLLECTIONS = ["cards", "collections", "trades"];

// Adresy do poszczególnych modułów w aplikacji (dla linków w wynikach powiadomień/wyszukiwarki)
const MODULE_URLS = {
  cards: "#collection",
  collections: "#albums",
  trades: "#trades",
};

function cardTypeLabel(card) {
  if (!card) return "Karta";
  const sticker = (card.stickerType || card.type || "").toString().toLowerCase();
  if (sticker.includes("gold") || sticker.includes("złota")) return "Karta złota";
  if (sticker.includes("rare") || sticker.includes("rzadka")) return "Karta rzadka";
  return "Karta";
}

function cardRarityLabel(card) {
  if (!card) return "";
  const r = (card.rarity || card.starLevel || card.stars || "").toString();
  if (r) return r + "★";
  return "";
}

function makeCardSnippet(card) {
  if (!card) return "";
  const parts = [
    card.set || card.album || card.collection || "",
    card.stickerType || card.type || "",
    card.rarity || card.starLevel || "",
  ].filter(Boolean);
  return parts.join(" – ").trim();
}

function recordUrl(module, id) {
  const path = MODULE_URLS[module] || "#collection";
  return `${APP_URL}${path}#${id}`;
}

function isTrustedSource(event) {
  if (!event || event.origin !== PORTAL_ORIGIN) return false;
  if (!event.source) return false;
  return true;
}

function makeResponse(requestId, success, data, error) {
  return {
    type: MESSAGE_TYPE_RESPONSE,
    requestId,
    success,
    data,
    error,
    timestamp: new Date().toISOString(),
  };
}

function sendResponse(source, response) {
  if (!source) return;
  try {
    source.postMessage(response, PORTAL_ORIGIN);
  } catch {
    /* ignore */
  }
}

/**
 * Pobiera kontekst AI dla asystenta – rzeczywiste statystyki kolekcji,
 * ograniczone do danych właściciela, bez tokenów ani ustawień technicznych.
 */
async function fetchAIContext(query, limit) {
  const maxLimit = Math.min(limit || 10, 50);
  const qLower = (query || "").toLowerCase();

  try {
    const cards = (await dbService.getOnce("cards", "all")) || [];
    const collections = (await dbService.getOnce("collections", "all")) || [];
    const trades = (await dbService.getOnce("trades", "all")) || [];

    const ownedCards = cards.filter((c) => c.owned === true || c.status === "owned");
    const missingCards = cards.filter((c) => c.missing === true || c.status === "missing");
    const duplicateCards = cards.filter((c) => (c.duplicates || 0) > 0);
    const totalDuplicates = duplicateCards.reduce((sum, c) => sum + (c.duplicates || 0), 0);

    // Postęp albumów/zestawów
    const albumProgress = collections.map((album) => {
      const albumCards = album.cards || [];
      const total = albumCards.length || 0;
      const owned = albumCards.filter((c) => c.owned === true || c.status === "owned").length;
      const pct = total > 0 ? Math.round((owned / total) * 100) : 0;
      return {
        id: album.id,
        name: album.name || album.title || "Bez nazwy",
        total,
        owned,
        missing: total - owned,
        progress: pct,
        completed: pct >= 100,
      };
    });

    const completedAlbums = albumProgress.filter((a) => a.completed).length;
    const inProgressAlbums = albumProgress.filter((a) => !a.completed && a.owned > 0).length;

    // Karty potrzebne do ukończenia zestawów (brakujące w niekompletnych albumach)
    const neededCards = [];
    collections.forEach((album) => {
      (album.cards || []).forEach((c) => {
        if ((c.owned !== true && c.status !== "owned") || c.missing === true) {
          neededCards.push({
            id: c.id || cardId(album, c),
            name: c.name || "Karta",
            album: album.name || album.title || "Zestaw",
            set: c.set || "",
            rarity: c.rarity || "",
          });
        }
      });
    });

    // Karty dostępne do wymiany (duplikaty)
    const tradeAvailable = duplicateCards.map((c) => ({
      id: c.id,
      name: c.name || "Karta",
      set: c.set || "",
      rarity: c.rarity || "",
      duplicates: c.duplicates || 0,
    }));

    const recentTrades = trades
      .slice()
      .sort((a, b) => {
        const da = new Date(a.createdAt || a.date || 0).getTime();
        const db = new Date(b.createdAt || b.date || 0).getTime();
        return db - da;
      })
      .slice(0, 10)
      .map((t) => ({
        id: t.id,
        type: t.type || "wymiana",
        cards: t.cards || [],
        date: t.createdAt || t.date || "",
        partner: t.partner || "",
        status: t.status || "",
      }));

    const stats = {
      totalCards: cards.length,
      ownedCards: ownedCards.length,
      missingCards: missingCards.length,
      duplicateCards: duplicateCards.length,
      totalDuplicates,
      totalAlbums: collections.length,
      completedAlbums,
      inProgressAlbums,
      totalTrades: trades.length,
    };

    const lines = [];
    lines.push("MONOPOLY GO – KARTY – dane kolekcji (aktualne dla właściciela):");
    lines.push("- Łącznie kart: " + stats.totalCards);
    lines.push("- Posiadane karty: " + stats.ownedCards);
    lines.push("- Brakujące karty: " + stats.missingCards);
    lines.push("- Karty powielone (duplikaty): " + stats.duplicateCards + " (" + stats.totalDuplicates + " sztuk)");
    lines.push("- Albumy/zestawy: " + stats.totalAlbums);
    lines.push("- Ukończone albumy: " + stats.completedAlbums);
    lines.push("- Albumy w toku: " + stats.inProgressAlbums);
    lines.push("- Historia wymian: " + stats.totalTrades);
    lines.push("");

    if (neededCards.length) {
      lines.push("Karty potrzebne do ukończenia zestawów (pierwsze " + Math.min(neededCards.length, maxLimit) + "):");
      neededCards.slice(0, maxLimit).forEach((c) => {
        lines.push("- " + c.name + " (" + c.album + ")" + (c.rarity ? " [" + c.rarity + "]" : ""));
      });
      lines.push("");
    }

    if (tradeAvailable.length) {
      lines.push("Karty dostępne do wymiany (duplikaty):");
      tradeAvailable.slice(0, maxLimit).forEach((c) => {
        lines.push("- " + c.name + " ×" + c.duplicates + (c.rarity ? " [" + c.rarity + "]" : ""));
      });
      lines.push("");
    }

    if (recentTrades.length) {
      lines.push("Ostatnie wymiany:");
      recentTrades.slice(0, 5).forEach((t) => {
        lines.push("- " + (t.partner || "Nieznany") + " – " + t.type + " (" + t.date + ")");
      });
    }

    if (qLower) {
      const matchCards = cards.filter((c) =>
        String(c.name || c.cardName || "").toLowerCase().includes(qLower)
      );
      if (matchCards.length) {
        lines.push("");
        lines.push("Karty pasujące do zapytania:");
        matchCards.slice(0, maxLimit).forEach((c) => {
          lines.push("- " + (c.name || c.cardName || "Karta") + " – " + cardTypeLabel(c) + " " + cardRarityLabel(c));

async function searchRecords(query, limit) {
  const maxLimit = Math.min(limit || 10, 50);
  const qLower = (query || "").toLowerCase();
  const results = [];

  try {
    const cards = (await dbService.getOnce("cards", "all")) || [];
    const collections = (await dbService.getOnce("collections", "all")) || [];
    const trades = (await dbService.getOnce("trades", "all")) || [];

    // Karty
    cards.forEach((c) => {
      const name = c.name || c.cardName || "Karta";
      const searchable = [name, c.set, c.album, c.collection, c.stickerType, c.type, c.rarity, c.starLevel]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!qLower || searchable.includes(qLower)) {
        results.push({
          id: c.id,
          title: name,
          description: makeCardSnippet(c) || "Karta z kolekcji Monopoly GO",
          type: "card",
          source: APP_NAME,
          url: recordUrl("cards", c.id),
          icon: "🃏",
          date: c.updatedAt || c.createdAt || "",
        });
      }
    });

    // Albumy / zestawy
    collections.forEach((album) => {
      const name = album.name || album.title || "Zestaw";
      const searchable = [name, album.set, album.theme, album.description].filter(Boolean).join(" ").toLowerCase();
      const total = (album.cards || []).length;
      const owned = (album.cards || []).filter((c) => c.owned === true || c.status === "owned").length;
      if (!qLower || searchable.includes(qLower)) {
        results.push({
          id: album.id,
          title: name,
          description: "Zestaw kart – posiadane " + owned + " z " + total + " kart",
          type: "album",
          source: APP_NAME,
          url: recordUrl("collections", album.id),
          icon: "📘",
          date: album.updatedAt || album.createdAt || "",
        });
      }
    });

    // Wymiany (historia)
    trades.forEach((t) => {
      const name = t.type || t.title || "Wymiana";
      const searchable = [name, t.partner, t.status, t.cards].filter(Boolean).join(" ").toLowerCase();
      if (!qLower || searchable.includes(qLower)) {
        results.push({
          id: t.id,
          title: name,
          description: "Wymiana z " + (t.partner || "nieznanym") + " – " + (t.status || ""),
          type: "trade",
          source: APP_NAME,
          url: recordUrl("trades", t.id),
          icon: "🔄",
          date: t.createdAt || t.date || "",
        });
      }
    });

    results.sort((a, b) => (b.date || "").localeCompare(a.date || ""));

async function fetchNotifications() {
  const notifications = [];
  const now = new Date();
  const thirtyDaysLater = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  try {
    const cards = (await dbService.getOnce("cards", "all")) || [];
    const collections = (await dbService.getOnce("collections", "all")) || [];
    const trades = (await dbService.getOnce("trades", "all")) || [];

    // 1. Ukończenie zestawu/albumu
    collections.forEach((album) => {
      const name = album.name || album.title || "Zestaw";
      const albumCards = album.cards || [];
      const total = albumCards.length;
      const owned = albumCards.filter((c) => c.owned === true || c.status === "owned").length;
      if (total > 0 && owned === total) {
        notifications.push({
          id: "album-completed-" + album.id,
          title: "Zestaw ukończony: " + name,
          content: "Ukończyłeś zbiór \"" + name + "\" (" + owned + "/" + total + " kart).",
          date: album.updatedAt || album.createdAt || new Date().toISOString(),
          category: "album_completed",
          source: APP_NAME,
          recordId: album.id,
          url: recordUrl("collections", album.id),
          read: false,
        });
      }
    });

    // 2. Postęp albumu – znaczące zmiany (powyżej 50% lub co 25%)
    collections.forEach((album) => {
      const name = album.name || album.title || "Zestaw";
      const albumCards = album.cards || [];
      const total = albumCards.length;
      const owned = albumCards.filter((c) => c.owned === true || c.status === "owned").length;
      const pct = total > 0 ? Math.round((owned / total) * 100) : 0;
      if (total > 0 && pct >= 50 && pct < 100) {
        notifications.push({
          id: "album-progress-" + album.id,
          title: "Postęp albumu: " + name,
          content: "Zebrano " + owned + " z " + total + " kart (" + pct + ").",
          date: album.updatedAt || album.createdAt || new Date().toISOString(),
          category: "album_progress",
          source: APP_NAME,
          recordId: album.id,
          url: recordUrl("collections", album.id),
          read: false,
        });
      }
    });

    // 3. Nowe duplikaty (karty powielone)
    cards.forEach((c) => {
      const dups = c.duplicates || 0;
      if (dups > 0) {
        notifications.push({
          id: "duplicate-" + c.id,
          title: "Duplikat karty: " + (c.name || c.cardName || "Karta"),
          content: "Posiadasz " + dups + " dodatnią kopię karty \"" + (c.name || c.cardName || "Karta") + "\" (" + cardTypeLabel(c) + " " + cardRarityLabel(c) + ").",
          date: c.updatedAt || c.createdAt || new Date().toISOString(),
          category: "new_duplicate",
          source: APP_NAME,
          recordId: c.id,
          url: recordUrl("cards", c.id),
          read: false,
        });
      }
    });

    // 4. Karty dostępne do wymiany (duplikaty powyżej 1)
    cards.forEach((c) => {
      const dups = c.duplicates || 0;
      if (dups >= 1) {
        notifications.push({
          id: "trade-available-" + c.id,
          title: "Karta dostępna do wymiany: " + (c.name || c.cardName || "Karta"),
          content: "Masz " + dups + " duplikat(ów) do wymiany w zestawie \"" + (c.set || c.album || "brak") + "\".",
          date: c.updatedAt || c.createdAt || new Date().toISOString(),
          category: "trade_available",
          source: APP_NAME,
          recordId: c.id,
          url: recordUrl("cards", c.id),
          read: false,
        });
      }
    });

    // 5. Brakujące karty do ukończenia zestawu (ostatnie brakujące)
    collections.forEach((album) => {
      const name = album.name || album.title || "Zestaw";
      const missing = (album.cards || []).filter((c) => c.owned !== true && c.status !== "owned");
      if (missing.length === 1 && (album.cards || []).length > 0) {
        const c = missing[0];
        notifications.push({
          id: "missing-last-" + album.id + "-" + (c.id || c.name),
          title: "Pozostała jedna karta: " + name,
          content: "Do ukończenia zestawu \"" + name + "\" brakuje tylko karty \"" + (c.name || c.cardName || "Karta") + "\".",
          date: new Date().toISOString(),
          category: "missing_card",
          source: APP_NAME,
          recordId: c.id || album.id,
          url: recordUrl("collections", album.id),
          read: false,
        });
      }
    });

    // Unikalne po id
    const seen = new Set();
    const uniqueNotifications = notifications.filter((n) => {
      if (seen.has(n.id)) return false;
      seen.add(n.id);
      return true;

async function handleRequest(req, source) {
  const { id, action, payload } = req;
  const respond = (success, data, error) => sendResponse(source, makeResponse(id, success, data, error));

  try {
    switch (action) {
      case "ping":
        respond(true, {
          appId: APP_ID,
          appName: APP_NAME,
          version: "1.0.0",
          status: "ok",
          collections: INTEGRATION_COLLECTIONS,
          url: APP_URL,
        });
        break;

      case "ai_context": {
        const result = await fetchAIContext(payload.query || "", Math.min(payload.limit || 10, 50));
        respond(result.success, result.data, result.error);
        break;
      }

      case "search": {
        const result = await searchRecords(payload.query || "", Math.min(payload.limit || 10, 50));
        respond(result.success, result.data, result.error);
        break;
      }

      case "notifications": {
        const result = await fetchNotifications();
        respond(result.success, result.data, result.error);
        break;
      }

      case "get_record": {
        if (!payload.collection || !payload.id) {
          respond(false, undefined, "Wymagane: collection i id");
          break;
        }
        const result = await getRecord(payload.collection, payload.id);
        respond(result.success, result.data, result.error);
        break;
      }

      default:
        respond(false, undefined, "Nieznana akcja: " + action);
        break;
    }
  } catch (e) {
    respond(false, undefined, e.message || "Błąd wewnętrzny");
  }
}

export function initPortalBridge() {
  if (typeof window === "undefined") return;
  window.addEventListener("message", async (event) => {
    if (!isTrustedSource(event)) return;
    const data = event.data;
    if (!data || data.type !== MESSAGE_TYPE_REQUEST) return;
    if (!data.id || typeof data.id !== "string") return;
    if (!data.action || typeof data.action !== "string") return;
    await handleRequest(data, event.source);
  });
  console.log("[MONOPOLY_GO_KARTY] Most integracyjny zainicjalizowany (appId: " + APP_ID + ")");
}

export function isPortalBridgeActive() {
  return typeof window !== "undefined";
}

export { APP_ID, APP_NAME, APP_URL, PORTAL_ORIGIN, MESSAGE_TYPE_REQUEST, MESSAGE_TYPE_RESPONSE, INTEGRATION_COLLECTIONS };

// Inicjalizacja natychmiast po załadowaniu modułu
if (typeof window !== "undefined") {
  initPortalBridge();
}

    });

    uniqueNotifications.sort((a, b) => new Date(b.date) - new Date(a.date));
    uniqueNotifications.splice(MAX_NOTIFICATIONS);

    return { success: true, data: uniqueNotifications };
  } catch (e) {
    return { success: false, error: e.message || "Błąd pobierania powiadomień" };
  }
}

    results.splice(maxLimit);

    return { success: true, data: results };
  } catch (e) {
    return { success: false, error: e.message || "Błąd wyszukiwania" };
  }
}

        });
      }
    }

    return {
      success: true,
      data: lines.join("\n"),
    };
  } catch (e) {
    return { success: false, error: e.message || "Błąd pobierania kontekstu AI" };
  }
}

function cardId(album, card) {
  return (card.id || card.cardId || album.id + "-" + (card.name || "karta")).toString();
}


async function getRecord(collection, id) {
  if (!INTEGRATION_COLLECTIONS.includes(collection)) {
    return { success: false, error: "Kolekcja '" + collection + "' nie jest udostępniona" };
  }
  try {
    const record = await dbService.getOnce(collection, id);
    if (!record) return { success: false, error: "Rekord nie znaleziony" };
    return { success: true, data: record };
  } catch (e) {
    return { success: false, error: e.message || "Błąd odczytu rekordu" };
  }
}
