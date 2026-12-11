import { ALL_SETS, getSet } from '../../data/sets';
import { normGrid, simGrid, readCellNameTexts } from './detection';

export function detectSetIdFromGrid(rawText: string): number | null {
  const m = rawText.match(/zestaw[:\s]*(\d{1,2})\s*\/\s*\d{1,2}/i);
  if (m) {
    const id = parseInt(m[1], 10);
    if (getSet(ALL_SETS, id)) return id;
  }
  const nAll = normGrid(rawText);
  for (const set of ALL_SETS) {
    if (nAll.includes(normGrid(set.name))) return set.id;
  }
  return null;
}

export function assignCardsToCells(setObj: any, cellTexts: string[][]): (string | null)[] {
  const stickers = setObj.stickers;
  const pairs: any[] = [];
  cellTexts.forEach((texts, ci) => {
    stickers.forEach((st: any, si: number) => {
      const target = normGrid(st.n);
      let score = 0;
      for (const t of texts) score = Math.max(score, simGrid(t, target));
      score += target.length * 0.0001;
      pairs.push({ ci, si, score });
    });
  });
  pairs.sort((a, b) => b.score - a.score);

  const cellToSticker: (number | null)[] = new Array(cellTexts.length).fill(null);
  const usedSt = new Set<number>();
  for (const p of pairs) {
    if (p.score < 0.5) break;
    if (cellToSticker[p.ci] !== null || usedSt.has(p.si)) continue;
    cellToSticker[p.ci] = p.si;
    usedSt.add(p.si);
  }

  const freeCells = cellToSticker.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0);
  const freeSt = stickers.map((_: any, i: number) => i).filter((i: number) => !usedSt.has(i));
  if (freeCells.length === 1 && freeSt.length === 1) {
    cellToSticker[freeCells[0]] = freeSt[0];
  }
  return cellToSticker.map((si) => (si === null ? null : stickers[si].n));
}

export function scoreSetMatch(setObj: any, cellTexts: string[][]): number {
  const stickers = setObj.stickers || [];
  const pairs: any[] = [];
  cellTexts.forEach((texts, ci) => {
    stickers.forEach((st: any, si: number) => {
      const target = normGrid(st.n);
      let score = 0;
      for (const t of texts) score = Math.max(score, simGrid(t, target));
      pairs.push({ ci, si, score });
    });
  });
  pairs.sort((a, b) => b.score - a.score);
  const usedC = new Set<number>(), usedS = new Set<number>();
  let total = 0;
  for (const p of pairs) {
    if (p.score < 0.5) break;
    if (usedC.has(p.ci) || usedS.has(p.si)) continue;
    usedC.add(p.ci);
    usedS.add(p.si);
    total += p.score;
  }
  return total;
}

export async function detectSetIdFromCaption(worker: any, img: HTMLImageElement, zy: number | null): Promise<number | null> {
  const R: any = { W: 1080, zestawY: 1890 };
  const s = img.width / R.W;
  const cy = zy || (R.zestawY * s + (img.height - 2400 * s) / 2);
  const x = img.width * 0.28, w = img.width * 0.44;
  const y = cy - 40 * s, h = 80 * s;
  for (const th of [120, 150]) {
    const k = 3, pad = 24;
    const c = document.createElement('canvas');
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    const big = document.createElement('canvas');
    big.width = c.width + pad * 2; big.height = c.height + pad * 2;
    const ctx = big.getContext('2d', { willReadFrequently: true })!;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, big.width, big.height);
    ctx.drawImage(img, x, y, w, h, pad, pad, c.width, c.height);
    const id = ctx.getImageData(pad, pad, c.width, c.height);
    const p = id.data;
    for (let i = 0; i < p.length; i += 4) {
      const g = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
      p[i] = p[i + 1] = p[i + 2] = g < th ? 0 : 255; p[i + 3] = 255;
    }
    ctx.putImageData(id, pad, pad);
    const res = await worker.recognize(big.toDataURL('image/png'));
    const m = (res?.data?.text || '').match(/(\d{1,2})\s*[\/|Il]\s*\d{1,2}/);
    if (m) {
      const sid = parseInt(m[1], 10);
      if (getSet(ALL_SETS, sid)) return sid;
    }
  }
  return null;
}

export async function resolveSetId(
  worker: any,
  img: HTMLImageElement,
  zy: number | null,
  textSetId: number | null,
  cellTexts: string[][]
): Promise<{ id: number | null; how: string }> {
  const scores = ALL_SETS.map((st) => ({ id: st.id, score: scoreSetMatch(st, cellTexts) }))
    .sort((a, b) => b.score - a.score);
  const best = scores[0];
  const second = scores[1];
  const textScore = textSetId ? (scores.find((x) => x.id === textSetId)?.score || 0) : 0;

  if (textSetId && textScore >= 3.5) return { id: textSetId, how: 'napis + zawartość' };
  if (best && best.score >= 4 && best.score - (second?.score || 0) >= 1) {
    return { id: best.id, how: 'po zawartości kart' };
  }
  if (textSetId) return { id: textSetId, how: 'napis (słabe dopasowanie kart)' };
  const capId = await detectSetIdFromCaption(worker, img, zy);
  if (capId) return { id: capId, how: 'osobny odczyt podpisu' };
  return { id: null, how: 'nie wykryto' };
}