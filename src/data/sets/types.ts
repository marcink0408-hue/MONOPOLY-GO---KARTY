// Monopoly GO – Karty – typy zestawów

export interface Sticker {
  n: string;
  s: number;
  gold?: boolean;
}

export interface AlbumSet {
  id: number;
  name: string;
  reward: string;
  stickers: Sticker[];
}

export function getSet(sets: AlbumSet[], setId: number): AlbumSet | undefined {
  return sets.find((s) => s.id === setId);
}

export function isGold(set: AlbumSet | undefined, cardName: string): boolean {
  if (!set) return false;
  const st = set.stickers.find((x) => x.n === cardName);
  return st && st.gold === true;
}