import { getOnce } from '../../services/database';
import { cardTypeLabel, cardRarityLabel, recordUrl } from './helpers';
import { APP_NAME } from './constants';

export async function fetchNotifications() {
  const notifications: any[] = [];

  try {
    const cards: any[] = (await getOnce('cards', 'all')) || [];
    const collections: any[] = (await getOnce('collections', 'all')) || [];
    const trades: any[] = (await getOnce('trades', 'all')) || [];

    collections.forEach((album: any) => {
      const name = album.name || album.title || 'Zestaw';
      const albumCards = album.cards || [];
      const total = albumCards.length;
      const owned = albumCards.filter((c: any) => c.owned === true || c.status === 'owned').length;
      if (total > 0 && owned === total) {
        notifications.push({
          id: 'album-completed-' + album.id,
          title: 'Zestaw ukończony: ' + name,
          content: 'Ukończyłeś zbiór "' + name + '" (' + owned + '/' + total + ' kart).',
          date: album.updatedAt || album.createdAt || new Date().toISOString(),
          category: 'album_completed',
          source: APP_NAME,
          recordId: album.id,
          url: recordUrl('collections', album.id),
          read: false,
        });
      }
    });

    collections.forEach((album: any) => {
      const name = album.name || album.title || 'Zestaw';
      const albumCards = album.cards || [];
      const total = albumCards.length;
      const owned = albumCards.filter((c: any) => c.owned === true || c.status === 'owned').length;
      const pct = total > 0 ? Math.round((owned / total) * 100) : 0;
      if (total > 0 && pct >= 50 && pct < 100) {
        notifications.push({
          id: 'album-progress-' + album.id,
          title: 'Postęp albumu: ' + name,
          content: 'Zebrano ' + owned + ' z ' + total + ' kart (' + pct + ').',
          date: album.updatedAt || album.createdAt || new Date().toISOString(),
          category: 'album_progress',
          source: APP_NAME,
          recordId: album.id,
          url: recordUrl('collections', album.id),
          read: false,
        });
      }
    });

    cards.forEach((c: any) => {
      const dups = c.duplicates || 0;
      if (dups > 0) {
        notifications.push({
          id: 'duplicate-' + c.id,
          title: 'Duplikat karty: ' + (c.name || c.cardName || 'Karta'),
          content: 'Posiadasz ' + dups + ' dodatnią kopię karty "' + (c.name || c.cardName || 'Karta') + '" (' + cardTypeLabel(c) + ' ' + cardRarityLabel(c) + ').',
          date: c.updatedAt || c.createdAt || new Date().toISOString(),
          category: 'new_duplicate',
          source: APP_NAME,
          recordId: c.id,
          url: recordUrl('cards', c.id),
          read: false,
        });
      }
    });

    cards.forEach((c: any) => {
      const dups = c.duplicates || 0;
      if (dups >= 1) {
        notifications.push({
          id: 'trade-available-' + c.id,
          title: 'Karta dostępna do wymiany: ' + (c.name || c.cardName || 'Karta'),
          content: 'Masz ' + dups + ' duplikat(ów) do wymiany w zestawie "' + (c.set || c.album || 'brak') + '".',
          date: c.updatedAt || c.createdAt || new Date().toISOString(),
          category: 'trade_available',
          source: APP_NAME,
          recordId: c.id,
          url: recordUrl('cards', c.id),
          read: false,
        });
      }
    });

    collections.forEach((album: any) => {
      const name = album.name || album.title || 'Zestaw';
      const missing = (album.cards || []).filter((c: any) => c.owned !== true && c.status !== 'owned');
      if (missing.length === 1 && (album.cards || []).length > 0) {
        const c = missing[0];
        notifications.push({
          id: 'missing-last-' + album.id + '-' + (c.id || c.name),
          title: 'Pozostała jedna karta: ' + name,
          content: 'Do ukończenia zestawu "' + name + '" brakuje tylko karty "' + (c.name || c.cardName || 'Karta') + '".',
          date: new Date().toISOString(),
          category: 'missing_card',
          source: APP_NAME,
          recordId: c.id || album.id,
          url: recordUrl('collections', album.id),
          read: false,
        });
      }
    });

    const seen = new Set<string>();
    const uniqueNotifications = notifications.filter((n: any) => {
      if (seen.has(n.id)) return false;
      seen.add(n.id);
      return true;
    });

    uniqueNotifications.sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime());
    uniqueNotifications.splice(30);

    return { success: true, data: uniqueNotifications };
  } catch (e: any) {
    return { success: false, error: e.message || 'Błąd pobierania powiadomień' };
  }
}