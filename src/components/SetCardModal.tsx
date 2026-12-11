import React from 'react';
import { ACCOUNT_NAMES, accountName } from '../data/accounts';
import { esc } from '../utils/esc';

interface SetCardModalProps {
  set: any;
  entries: any[];
  currentAccount: string;
  cycleCard: (albumId: number, card: string) => Promise<void>;
  onClose: () => void;
}

export function SetCardModal({ set, entries, currentAccount, cycleCard, onClose }: SetCardModalProps) {
  const stickerCells = set.stickers.map((st: any) => {
    const entry = entries.find((e: any) => e.account === currentAccount && e.albumId === set.id && e.card === st.n);
    const s = entry ? { owned: !!entry.owned, dup: entry.dup || 0 } : { owned: false, dup: 0 };
    const gold = !!st.gold;
    let cls = 'missing', sym = '✕', dupHtml = '';
    if (gold) {
      if (!s.owned) { cls = 'gold-missing'; sym = '✕'; }
      else if (s.dup === 0) { cls = 'gold-owned'; sym = '✓'; }
      else { cls = 'gold-duplicate'; sym = '✓'; dupHtml = `<div class="dup-count">+${s.dup}</div>`; }
    } else {
      if (!s.owned) { cls = 'missing'; sym = '✕'; }
      else if (s.dup === 0) { cls = 'owned'; sym = '✓'; }
      else { cls = 'duplicate'; sym = '✓'; dupHtml = `<div class="dup-count">+${s.dup}</div>`; }
    }
    const owners = entries.filter((e: any) => e.albumId === set.id && e.card === st.n && e.owned && e.dup > 0)
      .map((e: any) => accountName(e.account));
    const ownersMini = owners.length > 0 ? `<div class="owners-mini">✅ ${owners.join(',')}</div>` : '';
    return { st, s, gold, cls, sym, dupHtml, ownersMini };
  });

  return (
    <div className="modal" style={{ maxWidth: 700 }}>
      <button className="modal-close" type="button" onClick={onClose}>✕</button>
      <h3>📖 {esc(set.name)} ({set.id}/{set.stickers.length})</h3>
      <div className="modal-sub">🏆 {esc(set.reward)} · Konto: {esc(accountName(currentAccount))}</div>
      <div className="sticker-grid">
        {stickerCells.map((cell: any, i: number) => (
          <div
            key={i}
            className={`sticker-cell ${cell.cls}`}
            data-set={set.id}
            data-card={esc(cell.st.n)}
            onClick={() => cycleCard(set.id, cell.st.n)}
          >
            <div dangerouslySetInnerHTML={{ __html: cell.dupHtml }}></div>
            <div className="name">{esc(cell.st.n)}{cell.gold ? ' <span class="gold-badge">⭐</span>' : ''}</div>
            <div className="stars">{'★'.repeat(cell.st.s)}</div>
            <div dangerouslySetInnerHTML={{ __html: cell.ownersMini }}></div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 16, textAlign: 'center', color: '#888', fontSize: '0.85rem' }}>
        Klik na kartę: brak → mam → duplikat → brak
      </div>
    </div>
  );
}