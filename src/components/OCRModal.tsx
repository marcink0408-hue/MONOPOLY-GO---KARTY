import React from 'react';

interface OCRModalProps {
  isOpen: boolean;
  onClose: () => void;
  result: any;
}

export function OCRModal({ isOpen, onClose, result }: OCRModalProps) {
  if (!isOpen) return null;
  return (
    <div
      className="modal-overlay show"
      id="ocrModalOverlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal" id="ocrModalContent">
        <button className="modal-close" type="button" id="ocrCloseBtn" onClick={onClose}>
          ✕
        </button>
        <h3>🔍 Wyniki skanowania zrzutu</h3>
        <div className="modal-sub" id="ocrSummaryText">
          {result ? `Zestaw #${result.setId || '?'}: ${result.nOwned || 0} posiadane, ${result.nDup || 0} duplikaty, ${result.nMissing || 0} brakuje` : ''}
        </div>
        <div id="ocrDetectedItems" style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
          {result ? (
            <div>
              <div><strong>Zestaw:</strong> #{result.setId}</div>
              <div><strong>Metoda:</strong> {result.metoda}</div>
              <div><strong>Posiadane:</strong> {result.nOwned}</div>
              <div><strong>Duplikaty:</strong> {result.nDup}</div>
              <div><strong>Brakuje:</strong> {result.nMissing}</div>
            </div>
          ) : null}
        </div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button type="button" className="filter-btn" id="ocrCancelBtn" onClick={onClose}>
            Anuluj
          </button>
        </div>
      </div>
    </div>
  );
}