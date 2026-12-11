import React from 'react';
import { esc } from '../utils/esc';

interface SetCardProps {
  set: any;
  owned: number;
  total: number;
  complete: boolean;
  missing: any[];
  goldMissing: string[];
  pct: number;
  blitzHtml?: any;
  missingList?: any;
  onOpenModal: (set: any) => void;
}

export function SetCard({ set, owned, total, complete, missing, goldMissing, pct, blitzHtml, missingList, onOpenModal }: SetCardProps) {
  return (
    <div
      className={`set-card ${complete ? 'complete' : ''}`}
      onClick={() => onOpenModal(set)}
      style={{
        background: 'var(--ms-bg-card)',
        borderRadius: 'var(--ms-border-radius-lg)',
        padding: 'var(--ms-spacing-lg)',
        border: '1px solid var(--ms-border-color)',
        transition: 'var(--ms-transition-base)',
        backdropFilter: 'blur(6px)',
        position: 'relative',
        cursor: 'pointer',
        overflow: 'hidden',
      }}
    >
      <div className="set-title">
        {esc(set.name)}
        <span className="set-number">({set.id}/{total})</span>
      </div>
      <div className="set-reward">🏆 {esc(set.reward)}</div>
      <div className="set-progress">
        {owned} / {total} <span>({pct}%)</span>
      </div>
      {blitzHtml && (
        <div className="blitz-overlay">
          <div className="title">⭐ W BLITZIE ({blitzHtml.cards.length})</div>
          {blitzHtml.cards.map((c: any, i: number) => (
            <div key={i} className="row">
              <span className="card">⭐ {esc(c.name)}</span>
              {c.mine ? (
                <span className="owners">{c.mine}</span>
              ) : (
                <span className="needers">❌ brakuje Ci{c.owners ? ' · ma: ' + c.owners : ' · nikt nie ma'}</span>
              )}
            </div>
          ))}
        </div>
      )}
      {missingList && (
        <div className="missing-list">
          <div className="title">🔴 Brakuje mi: {missingList.title.split(': ')[1]}</div>
          {missingList.items.map((m: any, i: number) => (
            <div key={i} className="row">
              <span className="card">{m.gold ? '⭐ ' : ''}{esc(m.name)}</span>
              <span className="owners">{m.owners}</span>
            </div>
          ))}
          {missingList.more > 0 && (
            <div className="row" style={{ color: '#888', fontStyle: 'italic' }}>
              ... i {missingList.more} więcej
            </div>
          )}
        </div>
      )}
      <div className="set-stats">
        <span className="stat">⭐ Złote: <span className="num">{set.stickers.filter((s: any) => s.gold).length}</span></span>
        <span className="stat">🔴 Braki: <span className="num">{missing.length}</span></span>
      </div>
    </div>
  );
}