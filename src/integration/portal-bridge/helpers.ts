import type { Card, Collection } from '../../types';
import { PORTAL_ORIGIN, MODULE_URLS } from './constants';

export function cardTypeLabel(card: Card): string {
  if (!card) return 'Karta';
  const sticker = (card.stickerType || card.type || '').toString().toLowerCase();
  if (sticker.includes('gold') || sticker.includes('złota')) return 'Karta złota';
  if (sticker.includes('rare') || sticker.includes('rzadka')) return 'Karta rzadka';
  return 'Karta';
}

export function cardRarityLabel(card: Card): string {
  if (!card) return '';
  const r = (card.rarity || card.starLevel || card.stars || '').toString();
  if (r) return r + '★';
  return '';
}

export function makeCardSnippet(card: Card): string {
  if (!card) return '';
  const parts = [
    card.set || card.album || card.collection || '',
    card.stickerType || card.type || '',
    card.rarity || card.starLevel || '',
  ].filter(Boolean);
  return parts.join(' – ').trim();
}

export function recordUrl(module: string, id: string): string {
  const path = MODULE_URLS[module] || '#collection';
  return `${APP_URL}${path}#${id}`;
}

export function isTrustedSource(event: MessageEvent | null): boolean {
  if (!event || event.origin !== PORTAL_ORIGIN) return false;
  if (!event.source) return false;
  return true;
}

export function makeResponse(requestId: string, success: boolean, data: any, error: string | null) {
  return {
    type: 'MONOPOLY_GO_KARTY_INTEGRATION_RESPONSE',
    requestId,
    success,
    data,
    error,
    timestamp: new Date().toISOString(),
  };
}

export function sendResponse(source: MessageEventSource | null, response: any) {
  if (!source) return;
  try {
    (source as Window).postMessage(response, PORTAL_ORIGIN);
  } catch {
    /* ignore */
  }
}

export function cardId(album: Collection, card: Card): string {
  return (card.id || card.cardId || album.id + '-' + (card.name || 'karta')).toString();
}

const APP_URL = 'https://marcink0408-hue.github.io/MONOPOLY-GO---KARTY/';