import { getOnce, DB_PATH, rtdbRef, push as rtdbPush, update as rtdbUpdate, remove as rtdbRemove } from '../../services/database';
import { ALL_SETS, getSet } from '../../data/sets';
import { getGridWorker, readFileAsDataUrl, loadImageFromDataUrl } from './worker';
import { getGridCells3x3 } from './geometry';
import { isCellOwned, hasDupBadge, readCellNameTexts } from './detection';
import { detectSetIdFromGrid, resolveSetId, assignCardsToCells } from './set-detection';
import type { OCRResult } from './types';

const MARK_MISSING = true;

function esc(s: string): string {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}

async function autoScanAndSave(
  file: File,
  online: boolean,
  currentAccount: string,
  db: any,
  onStatus?: (msg: string) => void
): Promise<OCRResult> {
  const scanPrefix = '';
  if (!file) return { ok: false, reason: 'brak pliku' };
  if (!online) return { ok: false, reason: 'offline' };

  try {
    const worker = await getGridWorker();
    if (onStatus) onStatus(scanPrefix + 'Analiza siatki kart...');

    const srcDataUrl = await readFileAsDataUrl(file);
    const img = await loadImageFromDataUrl(srcDataUrl);

    const fullRes = await worker.recognize(srcDataUrl);
    const fullText = fullRes?.data?.text || '';
    const textSetId = detectSetIdFromGrid(fullText);

    const zw = (fullRes?.data?.words || []).find((w: any) => /zestaw/i.test(w.text || ''));
    let zy = zw ? (zw.bbox.y0 + zw.bbox.y1) / 2 : null;
    if (zy && (zy < img.height * 0.5 || zy > img.height * 0.95)) zy = null;

    const cells = getGridCells3x3(img, zy);

    const states = cells.map((cell: any) => {
      const owned = isCellOwned(img, cell);
      const dup = owned && hasDupBadge(img, cell);
      return { owned, dup };
    });

    const cellTexts: string[][] = [];
    for (let i = 0; i < cells.length; i++) {
      if (onStatus) onStatus(`${scanPrefix}Odczyt nazw kart ${i + 1}/9...`);
      cellTexts.push(await readCellNameTexts(worker, img, cells[i], states[i].owned));
    }

    const found = await resolveSetId(worker, img, zy, textSetId, cellTexts);
    const setObj = found.id ? getSet(ALL_SETS, found.id) : null;

    if (!setObj) {
      if (onStatus) onStatus('');
      return { ok: false, reason: 'brak numeru zestawu' };
    }

    const names = assignCardsToCells(setObj, cellTexts);
    const results: any[] = [];
    names.forEach((name, i) => {
      if (name) results.push({ albumId: setObj.id, card: name, owned: states[i].owned, dup: states[i].dup ? 1 : 0 });
    });

    const unmatchedOwned = names.filter((n, i) => !n && states[i].owned).length;

    if (!results.length) {
      if (onStatus) onStatus('');
      return { ok: false, reason: 'zestaw #' + setObj.id + ': brak dopasowanych nazw' };
    }

    let nOwned = 0, nDup = 0, nMissing = 0;
    for (const item of results) {
      const entry = await getOnce(DB_PATH, 'all');
      const cur = entry.find((e: any) => e.account === currentAccount && e.albumId === item.albumId && e.card === item.card) || {};

      if (item.owned) {
        const dup = item.dup ? Math.max(cur.dup || 0, 1) : 0;
        if (cur.entryId) {
          await rtdbUpdate(rtdbRef(db, `${DB_PATH}/${cur.entryId}`), { owned: true, dup });
        } else {
          await rtdbPush(rtdbRef(db, DB_PATH), {
            account: currentAccount,
            albumId: item.albumId,
            card: item.card,
            owned: true,
            dup,
            date: new Date().toISOString(),
          });
        }
        nOwned++;
        if (dup > 0) nDup++;
      } else {
        if (MARK_MISSING && cur.entryId) {
          await rtdbUpdate(rtdbRef(db, `${DB_PATH}/${cur.entryId}`), { owned: false, dup: 0 });
        }
        nMissing++;
      }
    }

    if (onStatus) onStatus('');
    const msg = `Zestaw #${setObj.id}: posiadane ${nOwned} (do wymiany: ${nDup}), brakuje ${nMissing}`;
    return {
      ok: true,
      setId: setObj.id,
      metoda: found.how,
      nOwned,
      nDup,
      nMissing,
      unmatchedOwned,
    };
  } catch (err: any) {
    if (onStatus) onStatus('');
    return { ok: false, reason: err.message || 'Błąd OCR' };
  }
}

export async function autoScanFiles(
  files: File[],
  onStatus?: (msg: string) => void,
  online: boolean = false,
  currentAccount: string = 'acc_0',
  db: any = null
): Promise<OCRResult[]> {
  const list = [...files].filter(Boolean);
  if (!list.length) return [];
  const report: OCRResult[] = [];
  for (let i = 0; i < list.length; i++) {
    const prefix = list.length > 1 ? `[${i + 1}/${list.length}] ` : '';
    if (onStatus) onStatus(prefix + 'Przetwarzanie...');
    const r = await autoScanAndSave(list[i], online, currentAccount, db, (msg) => onStatus?.(prefix + msg));
    report.push({ plik: list[i].name || ('obraz ' + (i + 1)), ...r } as OCRResult);
  }
  return report;
}