import React from 'react';
import { useBlitz } from '../hooks/useBlitz';
import { ALL_SETS } from '../data/sets';
import { getSet } from '../data/sets';
import { accountName } from '../data/accounts';
import { esc } from '../utils/esc';

interface BlitzPageProps {
  currentAccount: string;
  entries: any[];
}

export function BlitzPage({ currentAccount, entries }: BlitzPageProps) {
  const { selectedBlitzCards, activeWindow, toggleBlitzCard, isSelected, getBlitzCardCount } = useBlitz(currentAccount, entries);

  const size = getBlitzCardCount();
  const active = activeWindow?.active ?? false;

  const winContainer = activeWindow?.window;
  let statusTxt = '';
  let statusCls = '';
  if (winContainer) {
    const now = new Date();
    if (activeWindow.active) {
      const ms = new Date(winContainer.end).getTime() - now.getTime();
      const h = Math.floor(ms / 3600000);
      const m = Math.floor((ms % 3600000) / 60000);
      statusTxt = `AKTYWNE (pozostało ${h}h ${m}min)`;
      statusCls = 'ok';
    } else if (new Date(winContainer.start) > now) {
      const ms = new Date(winContainer.start).getTime() - now.getTime();
      const d = Math.floor(ms / 86400000);
      const h = Math.floor((ms % 86400000) / 3600000);
      statusTxt = `OCZEKUJE (za ${d}d ${h}h)`;
      statusCls = 'wait';
    } else {
      statusTxt = 'ZAKOŃCZONE';
      statusCls = 'over';
    }
  }

  return (
    <div className="tab-content" id="tab-blitz">
      <div className="blitz-intro">
        <h2>⭐ Złote Blitze</h2>
        <p>
          Zaznacz <strong>2 złote karty</strong>, które są aktualnie dostępne w evencie wymiany. Po
          zaznaczeniu informacja pojawi się na okładkach albumów i w szczegółach zestawów.
        </p>
        <div className="hint">
          💡 Możesz zaznaczyć maksymalnie 2 karty (tyle można wymienić w jednym evencie).
        </div>
      </div>
      <div className="blitz-window" id="blitzWindow">
        {winContainer ? (
          <div className={`window ${active ? 'active' : ''}`}>
            <div className="date">📅 {esc(winContainer.name)}</div>
            <div className={`status ${statusCls}`}>{statusTxt}</div>
          </div>
        ) : (
          <div className="window"><div className="date">Brak zaplanowanych okien</div></div>
        )}
      </div>
      <div className="blitz-counter" id="blitzCounter">
        Zaznaczono: {size}/2 {size === 2 ? '✅' : ''}
      </div>
      <div id="blitzList">
        {ALL_SETS.filter((set) => set.stickers.some((s) => s.gold)).map((set) => (
          <div key={set.id} className="blitz-album">
            <div className="blitz-album-header">
              <span className="album-name">📦 {esc(set.name)} ({set.id}/{ALL_SETS.length})</span>
              <span className="album-count">{set.stickers.filter((s) => s.gold).length} złotych</span>
            </div>
            {set.stickers.filter((st) => st.gold).map((st) => {
              const key = set.id + '|' + st.n;
              const sel = isSelected(set.id, st.n);
              const num = sel ? [...selectedBlitzCards].indexOf(key) + 1 : null;
              const disabled = !active || (!sel && size >= 2);
              return (
                <div
                  key={key}
                  className={`blitz-card ${sel ? 'selected' : ''} ${disabled && !sel ? 'disabled' : ''}`}
                  data-key={esc(key)}
                  onClick={() => toggleBlitzCard(set.id, st.n)}
                >
                  <div className="blitz-check">✓</div>
                  {num && <div className="blitz-num">{num}</div>}
                  <div className="blitz-info"><span className="blitz-name">⭐ {esc(st.n)}</span></div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div className="blitz-detail" id="blitzDetail">
        {[...selectedBlitzCards].map((key, idx) => {
          const [sid, cn] = key.split('|');
          const setId = parseInt(sid);
          const set = getSet(ALL_SETS, setId);
          const mySt = { owned: false, dup: 0 };
          return (
            <div key={key} className={`blitz-column ${mySt.owned ? 'has' : 'needs'}`}>
              <h4>
                {idx + 1}. ⭐ {esc(cn)}
                <span style={{ color: '#888', fontSize: '0.8rem' }}>({esc(set?.name || '')})</span>
              </h4>
              <div style={{ marginBottom: 10, fontSize: '0.9rem' }}>
                TWOJA SYTUACJA: {mySt.owned ? (
                  <span style={{ color: '#55efc4' }}>✅ masz{mySt.dup > 0 ? ' (+' + mySt.dup + ')' : ''}</span>
                ) : (
                  <span style={{ color: '#ff6b6b' }}>❌ brakuje Ci</span>
                )}
              </div>
              <div style={{ fontSize: '0.85rem', color: '#74b9ff', marginBottom: 6 }}>🔄 MA DUPLIKAT:</div>
              {mySt.owned ? (
                <div className="empty-info">(własna karta)</div>
              ) : (
                <div className="empty-info">(nikt nie ma duplikatu)</div>
              )}
              <div style={{ fontSize: '0.85rem', color: '#ff6b6b', margin: '10px 0 6px' }}>❌ BRAKUJE:</div>
              <div className="empty-info">(wszyscy mają)</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}