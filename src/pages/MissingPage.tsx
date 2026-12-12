import React, { useCallback, useMemo, useState } from 'react';
import { ALL_SETS } from '../data/sets';
import { accountName } from '../data/accounts';
import { esc } from '../utils/esc';

interface MissingPageProps {
  currentAccount: string;
  entries: any[];
}

export function MissingPage({ currentAccount, entries }: MissingPageProps) {
  const [currentFilter, setCurrentFilter] = useState<'all' | 'gold' | 'normal' | 'has'>('all');

  const cardsData = useMemo(() => {
    const result: any[] = [];
    ALL_SETS.forEach((set) => {
      const cards = set.stickers.filter((st: any) => {
        const entry = entries.find(
          (e: any) => e.account === currentAccount && e.albumId === set.id && e.card === st.n
        );
        if (entry?.owned) return false;
        const gold = !!st.gold;
        const owners = entries.filter(
          (e: any) => e.albumId === set.id && e.card === st.n && e.owned && e.dup > 0
        );
        if (currentFilter === 'gold' && !gold) return false;
        if (currentFilter === 'normal' && gold) return false;
        if (currentFilter === 'has' && owners.length === 0) return false;
        return true;
      });
      if (cards.length === 0) return;

      const cardsHtml = cards.map((st: any) => {
        const gold = !!st.gold;
        const owners = entries
          .filter((e: any) => e.albumId === set.id && e.card === st.n && e.owned && e.dup > 0)
          .map((e: any) => ({ name: accountName(e.account), dup: e.dup }));
        const dupElements = owners.length > 0
          ? owners.map((o: any) => (
              <span key={o.name} className={`badge ${gold ? 'gold-dup' : 'dup'}`}>
                🔄 {esc(o.name)} <span className="cnt">+{o.dup}</span>
              </span>
            ))
          : <span style={{ color: '#555', fontSize: '0.85rem' }}>(brak duplikatów)</span>;
        return {
          name: st.n,
          albumId: set.id,
          gold,
          dupHtml: dupElements,
        };
      });

      result.push({
        setName: set.name,
        setId: set.id,
        count: cards.length,
        cards: cardsHtml,
      });
    });
    return result;
  }, [currentAccount, entries, currentFilter]);

  return (
    <div className="tab-content" id="tab-missing">
      <div className="filters" id="filters">
        <button
          className={`filter-btn ${currentFilter === 'all' ? 'active' : ''}`}
          data-filter="all"
          onClick={() => setCurrentFilter('all')}
        >
          📚 Wszystkie
        </button>
        <button
          className={`filter-btn ${currentFilter === 'gold' ? 'active' : ''}`}
          data-filter="gold"
          onClick={() => setCurrentFilter('gold')}
        >
          ⭐ Złote
        </button>
        <button
          className={`filter-btn ${currentFilter === 'normal' ? 'active' : ''}`}
          data-filter="normal"
          onClick={() => setCurrentFilter('normal')}
        >
          📄 Zwykłe
        </button>
        <button
          className={`filter-btn ${currentFilter === 'has' ? 'active' : ''}`}
          data-filter="has"
          onClick={() => setCurrentFilter('has')}
        >
          🔄 Ma duplikat
        </button>
      </div>
      <div id="cardsContainer">
        {cardsData.length === 0 ? (
          <div className="no-data">🎉 Nic Ci nie brakuje! Wszystko masz.</div>
        ) : (
          cardsData.map((group: any) => (
            <div key={group.setId}>
              <div className="set-header">
                <span className="set-name">📦 {esc(group.setName)} ({group.setId}/{ALL_SETS.length})</span>
                <span className="set-stats-inline"><span className="red">❌{group.count} brakuje</span></span>
              </div>
              <div>
                {group.cards.map((c: any) => (
                  <div key={c.name} className="card-item">
                    <div className="info">
                      <span className="name">{esc(c.name)}</span>
                      <span className="album">#{c.albumId}</span>
                      {c.gold && <span className="gold-badge">⭐</span>}
                    </div>
                    <div className="duplicates">
                      <span className="label">🔄 MA DUPLIKAT:</span>
                      {c.dupHtml}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}