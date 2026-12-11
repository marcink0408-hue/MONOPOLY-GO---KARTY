import { getOnce } from '../../services/database';
import { cardId, APP_NAME } from './constants';
import { cardTypeLabel, cardRarityLabel } from './helpers';

export async function fetchAIContext(query: string, limit: number) {
  const maxLimit = Math.min(limit || 10, 50);
  const qLower = (query || '').toLowerCase();

  try {
    const cards: any[] = (await getOnce('cards', 'all')) || [];
    const collections: any[] = (await getOnce('collections', 'all')) || [];
    const trades: any[] = (await getOnce('trades', 'all')) || [];

    const ownedCards = cards.filter((c: any) => c.owned === true || c.status === 'owned');
    const missingCards = cards.filter((c: any) => c.missing === true || c.status === 'missing');
    const duplicateCards = cards.filter((c: any) => (c.duplicates || 0) > 0);
    const totalDuplicates = duplicateCards.reduce((sum: number, c: any) => sum + (c.duplicates || 0), 0);

    const albumProgress = collections.map((album: any) => {
      const albumCards = album.cards || [];
      const total = albumCards.length || 0;
      const owned = albumCards.filter((c: any) => c.owned === true || c.status === 'owned').length;
      const pct = total > 0 ? Math.round((owned / total) * 100) : 0;
      return {
        id: album.id,
        name: album.name || album.title || 'Bez nazwy',
        total,
        owned,
        missing: total - owned,
        progress: pct,
        completed: pct >= 100,
      };
    });

    const completedAlbums = albumProgress.filter((a: any) => a.completed).length;
    const inProgressAlbums = albumProgress.filter((a: any) => !a.completed && a.owned > 0).length;

    const neededCards: any[] = [];
    collections.forEach((album: any) => {
      (album.cards || []).forEach((c: any) => {
        if ((c.owned !== true && c.status !== 'owned') || c.missing === true) {
          neededCards.push({
            id: c.id || cardId(album, c),
            name: c.name || 'Karta',
            album: album.name || album.title || 'Zestaw',
            set: c.set || '',
            rarity: c.rarity || '',
          });
        }
      });
    });

    const tradeAvailable = duplicateCards.map((c: any) => ({
      id: c.id,
      name: c.name || 'Karta',
      set: c.set || '',
      rarity: c.rarity || '',
      duplicates: c.duplicates || 0,
    }));

    const recentTrades = trades
      .slice()
      .sort((a: any, b: any) => new Date(b.createdAt || b.date || 0).getTime() - new Date(a.createdAt || a.date || 0).getTime())
      .slice(0, 10)
      .map((t: any) => ({
        id: t.id,
        type: t.type || 'wymiana',
        cards: t.cards || [],
        date: t.createdAt || t.date || '',
        partner: t.partner || '',
        status: t.status || '',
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

    const lines: string[] = [];
    lines.push('MONOPOLY GO – KARTY – dane kolekcji (aktualne dla właściciela):');
    lines.push('- Łącznie kart: ' + stats.totalCards);
    lines.push('- Posiadane karty: ' + stats.ownedCards);
    lines.push('- Brakujące karty: ' + stats.missingCards);
    lines.push('- Karty powielone (duplikaty): ' + stats.duplicateCards + ' (' + stats.totalDuplicates + ' sztuk)');
    lines.push('- Albumy/zestawy: ' + stats.totalAlbums);
    lines.push('- Ukończone albumy: ' + stats.completedAlbums);
    lines.push('- Albumy w toku: ' + stats.inProgressAlbums);
    lines.push('- Historia wymian: ' + stats.totalTrades);
    lines.push('');

    if (neededCards.length) {
      lines.push('Karty potrzebne do ukończenia zestawów (pierwsze ' + Math.min(neededCards.length, maxLimit) + '):');
      neededCards.slice(0, maxLimit).forEach((c: any) => {
        lines.push('- ' + c.name + ' (' + c.album + ')' + (c.rarity ? ' [' + c.rarity + ']' : ''));
      });
      lines.push('');
    }

    if (tradeAvailable.length) {
      lines.push('Karty dostępne do wymiany (duplikaty):');
      tradeAvailable.slice(0, maxLimit).forEach((c: any) => {
        lines.push('- ' + c.name + ' ×' + c.duplicates + (c.rarity ? ' [' + c.rarity + ']' : ''));
      });
      lines.push('');
    }

    if (recentTrades.length) {
      lines.push('Ostatnie wymiany:');
      recentTrades.slice(0, 5).forEach((t: any) => {
        lines.push('- ' + (t.partner || 'Nieznany') + ' – ' + t.type + ' (' + t.date + ')');
      });
    }

    if (qLower) {
      const matchCards = cards.filter((c: any) =>
        String(c.name || c.cardName || '').toLowerCase().includes(qLower)
      );
      if (matchCards.length) {
        lines.push('');
        lines.push('Karty pasujące do zapytania:');
        matchCards.slice(0, maxLimit).forEach((c: any) => {
          lines.push('- ' + (c.name || c.cardName || 'Karta') + ' – ' + cardTypeLabel(c) + ' ' + cardRarityLabel(c));
        });
      }
    }

    return { success: true, data: lines.join('\n') };
  } catch (e: any) {
    return { success: false, error: e.message || 'Błąd pobierania kontekstu AI' };
  }
}