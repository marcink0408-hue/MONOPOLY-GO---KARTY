// Tesseract OCR worker – przeniesione z oryginalnej aplikacji

let ocrWorkerGrid: any = null;

export function loadClassicTesseractGrid(): Promise<any> {
  return new Promise((resolve, reject) => {
    if (typeof window !== 'undefined' && (window as any).Tesseract) {
      return resolve((window as any).Tesseract);
    }
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
    s.async = true;
    s.onload = () =>
      (window as any).Tesseract ? resolve((window as any).Tesseract) : reject(new Error('Błąd ładowania Tesseract'));
    s.onerror = () => reject(new Error('Nie pobrano tesseract.min.js'));
    document.head.appendChild(s);
  });
}

export async function getGridWorker(): Promise<any> {
  if (!ocrWorkerGrid) {
    if (typeof document !== 'undefined') {
      const statusEl = document.getElementById('ocrStatusText');
      if (statusEl) statusEl.textContent = 'Uruchamianie OCR...';
    }
    let createFn: any = null;
    try {
      const mod = await import('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.esm.min.js');
      createFn = mod?.createWorker || mod?.default?.createWorker;
    } catch (_) { /* ignore */ }
    if (typeof createFn !== 'function') {
      const T = await loadClassicTesseractGrid();
      createFn = T?.createWorker;
    }
    if (typeof createFn !== 'function') throw new Error('Brak createWorker w Tesseract');
    ocrWorkerGrid = await createFn('pol');
    await ocrWorkerGrid.setParameters({ tessedit_pageseg_mode: '6' });
  }
  return ocrWorkerGrid;
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Nie udało się odczytać pliku'));
    reader.readAsDataURL(file);
  });
}

export function loadImageFromDataUrl(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Nie udało się załadować obrazka'));
    el.src = dataUrl;
  });
}