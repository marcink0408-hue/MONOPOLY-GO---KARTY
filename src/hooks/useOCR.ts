import { useState, useCallback } from 'react';
import {
  autoScanFiles as ocrAutoScanFiles,
  type OCRResult,
} from '../utils/ocr';

export function useOCR(onResult?: (result: OCRResult) => void) {
  const [isScanning, setIsScanning] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [lastResult, setLastResult] = useState<OCRResult | null>(null);

  const scanFiles = useCallback(
    async (files: FileList | File[]) => {
      const fileList = Array.from(files || []);
      if (!fileList.length) return;

      setIsScanning(true);
      setStatusText('Analizowanie...');

      try {
        const results = await ocrAutoScanFiles(fileList, (msg: string) => {
          setStatusText(msg);
        });

        setLastResult(results[results.length - 1] || null);
        onResult?.(results[results.length - 1] || results[0]);
      } catch (err: any) {
        setStatusText('Błąd OCR: ' + err.message);
      } finally {
        setIsScanning(false);
        setStatusText('');
      }
    },
    [onResult]
  );

  const handleFileInput = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const files = event.target.files;
      if (files) scanFiles(files);
      event.target.value = '';
    },
    [scanFiles]
  );

  return {
    isScanning,
    statusText,
    lastResult,
    scanFiles,
    handleFileInput,
  };
}