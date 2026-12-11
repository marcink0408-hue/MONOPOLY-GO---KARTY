import { useMemo } from 'react';
import { ALL_SETS, getSet } from '../data/sets';
import { ACCOUNT_NAMES, accountIndex, accountName } from '../data/accounts';

export function useAlbum(currentAccount: string, entries: any[]) {
  const accountStats = useMemo(() => {
    const stats = ACCOUNT_NAMES.map((name, i) => {
      const id = 'acc_' + i;
      return calculateChance(id, entries);
    });
    return stats;
  }, [currentAccount, entries]);

  const sets = useMemo(() => {
    return ALL_SETS.map((set) => {
      let owned = 0;
      const total = set.stickers.length;
      const missing: any[] = [];
      const goldMissing: any[] = [];

      set.stickers.forEach((st) => {
        const entry = entries.find((e: any) => e.account === currentAccount && e.albumId === set.id && e.card === st.n);
        if (entry?.owned) {
          owned++;
        } else {
          const owners = entries
            .filter((e: any) => e.albumId === set.id && e.card === st.n && e.owned && e.dup > 0)
            .map((e: any) => accountName(e.account));
          missing.push({ name: st.n, gold: !!st.gold, owners });
          if (st.gold) goldMissing.push(st.n);
        }
      });

      const complete = owned === total;

      // Blitz overlay
      // Używamy selectedBlitzCards z外部 - placeholder
      const blitzInSet: string[] = [];

      let blitzHtml = '';
      if (blitzInSet.length > 0) {
        blitzHtml = {
          title: `⭐ W BLITZIE (${blitzInSet.length})`,
          cards: blitzInSet.map((cn) => {
            const owners = entries
              .filter((e: any) => e.albumId === set.id && e.card === cn && e.owned && e.dup > 0)
              .map((e: any) => accountName(e.account));
            const mySt = getStatus(currentAccount, set.id, cn, entries);
            return {
              name: cn,
              mine: mySt.owned ? `✅ masz${mySt.dup > 0 ? ' (+' + mySt.dup + ')' : ''}` : null,
              owners: owners.length ? `✅ ma: ${owners.join(', ')}` : `❌ nikt nie ma`,
            };
          }),
        };
      }

      let missingHtml = '';
      if (missing.length > 0) {
        missingHtml = {
          title: `🔴 Brakuje mi: ${missing.length}`,
          items: missing.slice(0, 5).map((m) => ({
            name: m.name,
            gold: m.gold,
            owners: m.owners.length ? `✅ ma: ${m.owners.join(', ')}` : `❌ nikt nie ma`,
          })),
          more: missing.length > 5 ? missing.length - 5 : 0,
        };
      }

      return {
        ...set,
        owned,
        total,
        complete,
        missing,
        goldMissing,
        blitz: blitzHtml,
        missingList: missingHtml,
        pct: Math.round((owned / total) * 100),
      };
    });
  }, [currentAccount, entries]);

  return { sets, accountStats };
}

function calculateChance(accountId: string, entries: any[]) {
  let total = 0, owned = 0, completed = 0, goldTotal = 0, missingGold = 0;
  ALL_SETS.forEach((set) => {
    let allOwned = true;
    set.stickers.forEach((st) => {
      total++;
      if (st.gold) goldTotal++;
      const entry = entries.find((e: any) => e.account === accountId && e.albumId === set.id && e.card === st.n);
      if (entry?.owned) {
        owned++;
      } else {
        allOwned = false;
        if (st.gold) missingGold++;
      }
    });
    if (allOwned) completed++;
  });

  const percent = Math.round((owned / total) * 100);
  const albumScore = (completed / ALL_SETS.length) * 100;
  const goldScore = goldTotal > 0 ? ((goldTotal - missingGold) / goldTotal) * 100 : 100;
  let dupBonus = 0;
  entries.filter((e: any) => e.account === accountId && e.dup > 0).forEach((e: any) => {
    dupBonus += Math.min(e.dup, 3);
  });
  dupBonus = Math.min(dupBonus * 0.3, 5);
  const chance = Math.min(Math.round(albumScore * 0.55 + percent * 0.25 + goldScore * 0.15 + dupBonus), 95);

  return { percent, chance, completed, totalAlbums: ALL_SETS.length };
}

function getStatus(accountId: string, albumId: number, card: string, entries: any[]) {
  const entry = entries.find((e: any) => e.account === accountId && e.albumId === albumId && e.card === card);
  if (!entry) return { owned: false, dup: 0, entryId: null };
  return { owned: !!entry.owned, dup: entry.dup || 0, entryId: entry.id };
}