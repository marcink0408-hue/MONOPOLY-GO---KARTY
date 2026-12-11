import { getOnce } from '../../services/database';
import { makeCardSnippet, recordUrl } from './helpers';
import { APP_NAME } from './constants';

export async function searchRecords(query: string, limit: number) {
  const maxLimit = Math.min(limit || 10, 50);
  const qLower = (query || '').toLowerCase();
  const results: any[] = [];

  try {
    const cards: any[] = (await getOnce('cards', 'all')) || [];
    const collections: any[] = (await getOnce('collections', 'all')) || [];
    const trades: any[] = (await getOnce('trades', 'all')) || [];

    cards.forEach((c: any) => {
      const name = c.name || c.cardName || 'Karta';
      const searchable = [name, c.set, c.album, c.collection, c.stickerType, c.type, c.rarity, c.starLevel]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!qLower || searchable.includes(qLower)) {
        results.push({
          id: c.id,
          title: name,
          description: makeCardSnippet(c) || 'Karta z kolekcji Monopoly GO',
          type: 'card',
          source: APP_NAME,
          url: recordUrl('cards', c.id),
          icon: '🃏',
          date: c.updatedAt || c.createdAt || '',
        });
      }
    });

    collections.forEach((album: any) => {
      const name = album.name || album.title || 'Zestaw';
      const searchable = [name, album.set, album.theme, album.description].filter(Boolean).join(' ').toLowerCase();
      const total = (album.cards || []).length;
      const owned = (album.cards || []).filter((c: any) => c.owned === true || c.status === 'owned').length;
      if (!qLower || searchable.includes(qLower)) {
        results.push({
          id: album.id,
          title: name,
          description: 'Zestaw kart – posiadane ' + owned + ' z ' + total + ' kart',
          type: 'album',
          source: APP_NAME,
          url: recordUrl('collections', album.id),
          icon: '📘',
          date: album.updatedAt || album.createdAt || '',
        });
      }
    });

    trades.forEach((t: any) => {
      const name = t.type || t.title || 'Wymiana';
      const searchable = [name, t.partner, t.status, t.cards].filter(Boolean).join(' ').toLowerCase();
      if (!qLower || searchable.includes(qLower)) {
        results.push({
          id: t.id,
          title: name,
          description: 'Wymiana z ' + (t.partner || 'nieznanym') + ' – ' + (t.status || ''),
          type: 'trade',
          source: APP_NAME,
          url: recordUrl('trades', t.id),
          icon: '🔄',
          date: t.createdAt || t.date || '',
        });
      }
    });

    results.sort((a: any, b: any) => (b.date || '').localeCompare(a.date || ''));
    results.splice(maxLimit);

    return { success: true, data: results };
  } catch (e: any) {
    return { success: false, error: e.message || 'Błąd wyszukiwania' };
  }
}