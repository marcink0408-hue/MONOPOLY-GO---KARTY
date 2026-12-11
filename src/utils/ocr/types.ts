export interface OCRResult {
  ok: boolean;
  setId?: number;
  metoda?: string;
  nOwned?: number;
  nDup?: number;
  nMissing?: number;
  unmatchedOwned?: number;
  reason?: string;
}