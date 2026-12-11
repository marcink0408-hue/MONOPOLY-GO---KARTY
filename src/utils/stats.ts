import { ALL_SETS } from '../data/sets';

export function calculateChance(accountId: string, entries: any[]) {
  let total = 0, owned = 0, completed = 0, goldTotal = 0, missingGold = 0;
  ALL_SETS.forEach((set: any) => {
    let allOwned = true;
    set.stickers.forEach((st: any) => {
      total++;
      if (st.gold) goldTotal++;
      const entry = entries.find((e: any) => e.account === accountId && e.albumId === set.id && e.card === st.n);
      if (entry?.owned) owned++;
      else { allOwned = false; if (st.gold) missingGold++; }
    });
    if (allOwned) completed++;
  });
  const percent = Math.round((owned / total) * 100);
  const albumScore = (completed / ALL_SETS.length) * 100;
  const goldScore = goldTotal > 0 ? ((goldTotal - missingGold) / goldTotal) * 100 : 100;
  let dupBonus = 0;
  entries.filter((e: any) => e.account === accountId && e.dup > 0).forEach((e: any) => { dupBonus += Math.min(e.dup, 3); });
  dupBonus = Math.min(dupBonus * 0.3, 5);
  const chance = Math.min(Math.round(albumScore * 0.55 + percent * 0.25 + goldScore * 0.15 + dupBonus), 95);
  return { id: accountId, percent, chance, completed, totalAlbums: ALL_SETS.length };
}