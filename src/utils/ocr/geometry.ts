// Geometria siatki OCR – przeniesione z oryginalnej aplikacji

export const GRID_REF = {
  W: 1080,
  cardX: [103, 410, 717],
  cardY: [645, 1055, 1467],
  cardW: 262,
  cardH: 363,
  zestawY: 1890,
};

export interface GridCell {
  index: number;
  s: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export function getGridCells3x3(img: HTMLImageElement, zestawCenterY: number | null): GridCell[] {
  const R = GRID_REF;
  const s = img.width / R.W;
  const offY = zestawCenterY
    ? zestawCenterY - R.zestawY * s
    : (img.height - 2400 * s) / 2;
  const cells: GridCell[] = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      cells.push({
        index: r * 3 + c,
        s,
        x: R.cardX[c] * s,
        y: R.cardY[r] * s + offY,
        w: R.cardW * s,
        h: R.cardH * s,
      });
    }
  }
  return cells;
}

export function cellRegion(cell: GridCell, x: number, y: number, w: number, h: number) {
  return { x: cell.x + x * cell.s, y: cell.y + y * cell.s, w: w * cell.s, h: h * cell.s };
}

export function sampleRegion(img: HTMLImageElement, box: { x: number; y: number; w: number; h: number }, outW: number, outH: number) {
  const c = document.createElement('canvas');
  c.width = outW;
  c.height = outH;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, box.x, box.y, box.w, box.h, 0, 0, outW, outH);
  return ctx.getImageData(0, 0, outW, outH).data;
}