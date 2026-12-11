import { cellRegion, sampleRegion } from './geometry';

export function normGrid(str: string): string {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/[^a-z0-9\s'+-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levGrid(a: string, b: string): number {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, (_, i) => [i]);
  for (let j = 1; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + c);
    }
  }
  return dp[m][n];
}

export function simGrid(text: string, target: string): number {
  const t = normGrid(text);
  if (!t || !target) return 0;
  if (t.includes(target)) return 1;
  const parts = [t, ...String(text).split('\n').map(normGrid).filter((x) => x.length > 2)];
  let best = 0;
  for (const p of parts) {
    const d = levGrid(p, target);
    best = Math.max(best, 1 - d / Math.max(p.length, target.length));
  }
  return best;
}

export function isCellOwned(img: HTMLImageElement, cell: any): boolean {
  const box = cellRegion(cell, 8, 296, 246, 48);
  const d = sampleRegion(img, box, 82, 16);
  let colored = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (mx > 90 && (mx - mn) / mx > 0.25) colored++;
    n++;
  }
  const ribbonColored = +(colored / n).toFixed(2);
  cell.ribbonColored = ribbonColored;
  return ribbonColored > 0.4;
}

export function hasDupBadge(img: HTMLImageElement, cell: any): boolean {
  const box = cellRegion(cell, 6, 242, 78, 46);
  const d = sampleRegion(img, box, 78, 46);
  let white = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    if (r > 215 && g > 215 && b > 215) white++;
    n++;
  }
  const badgeWhite = +(white / n).toFixed(2);
  cell.badgeWhite = badgeWhite;
  return badgeWhite > 0.5;
}

export function makeNameCanvas(img: HTMLImageElement, cell: any, owned: boolean, threshold: number): HTMLCanvasElement {
  const box = owned
    ? cellRegion(cell, 8, 294, 246, 54)
    : cellRegion(cell, 24, 128, 214, 110);
  const k = 3 / cell.s;
  const w = Math.round(box.w * k), h = Math.round(box.h * k);
  const pad = 24;
  const c = document.createElement('canvas');
  c.width = w + pad * 2;
  c.height = h + pad * 2;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(img, box.x, box.y, box.w, box.h, pad, pad, w, h);

  const id = ctx.getImageData(pad, pad, w, h);
  const p = id.data;
  for (let i = 0; i < p.length; i += 4) {
    const v = owned
      ? Math.min(p[i], p[i + 1], p[i + 2])
      : 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
    const out = owned ? (v > threshold ? 0 : 255) : (v < threshold ? 0 : 255);
    p[i] = p[i + 1] = p[i + 2] = out;
    p[i + 3] = 255;
  }
  ctx.putImageData(id, pad, pad);
  return c;
}

export async function readCellNameTexts(worker: any, img: HTMLImageElement, cell: any, owned: boolean): Promise<string[]> {
  const thresholds = owned ? [150, 195] : [165, 195];
  const texts: string[] = [];
  for (const th of thresholds) {
    const url = makeNameCanvas(img, cell, owned, th).toDataURL('image/png');
    const res = await worker.recognize(url);
    texts.push(res?.data?.text || '');
  }
  return texts;
}