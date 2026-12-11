import React from 'react';
import { ACCOUNT_NAMES, accountName } from '../data/accounts';

interface AccountBarProps {
  currentAccount: string;
  stats: Array<{ id: string; percent: number; chance: number; completed: number; totalAlbums: number }>;
  onSelectAccount: (id: string) => void;
}

export function AccountBar({ currentAccount, stats, onSelectAccount }: AccountBarProps) {
  const statMap = new Map(stats.map((s) => [s.id, s]));

  return (
    <div
      className="account-bar"
      id="accountBar"
      style={{
        display: 'flex',
        justifyContent: 'center',
        gap: 'var(--ms-spacing-xs)',
        flexWrap: 'wrap',
        padding: 'var(--ms-spacing-sm) var(--ms-spacing-md)',
        background: 'var(--ms-bg-sidebar-hover)',
        borderRadius: 'var(--ms-border-radius-lg)',
        border: '1px solid var(--ms-border-color)',
        backdropFilter: 'blur(8px)',
        marginBottom: 'var(--ms-spacing-lg)',
      }}
    >
      {ACCOUNT_NAMES.map((name, i) => {
        const id = 'acc_' + i;
        const st = statMap.get(id);
        const cc = st && st.chance >= 70 ? 'high' : st && st.chance >= 40 ? 'medium' : 'low';
        const ce = st && st.chance >= 70 ? '🔥' : st && st.chance >= 40 ? '⚠️' : '❌';
        const isActive = id === currentAccount;
        return (
          <button
            key={id}
            className={`account-tab ${isActive ? 'active' : ''}`}
            onClick={() => onSelectAccount(id)}
            style={{
              background: 'var(--ms-bg-card)',
              border: '1px solid var(--ms-border-color)',
              color: 'var(--ms-text-muted)',
              padding: 'var(--ms-spacing-xs) var(--ms-spacing-sm)',
              borderRadius: 'var(--ms-border-radius)',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: 'var(--ms-font-size-sm)',
              minWidth: 52,
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 'var(--ms-spacing-xs)',
            }}
          >
            <span style={{ fontWeight: 700 }}>{esc(name)}</span>
            <div className="progress-info">
              <span className="percent">{st?.percent}%</span>
              <span className={`chance ${cc}`}>{ce}{st?.chance}%</span>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function esc(s: string): string {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}