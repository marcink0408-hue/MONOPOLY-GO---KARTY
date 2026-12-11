import React from 'react';

interface LoginScreenProps {
  onLogin: () => void;
  showConfigError: boolean;
}

export function LoginScreen({ onLogin, showConfigError }: LoginScreenProps) {
  return (
    <div
      style={{
        display: 'flex',
        position: 'fixed',
        inset: 0,
        background: 'var(--ms-bg-body)',
        zIndex: 9999,
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        padding: 'var(--ms-spacing-xl)',
      }}
    >
      <div
        className="card"
        style={{ maxWidth: 360, padding: 'var(--ms-spacing-xl)', textAlign: 'center' }}
      >
        <div style={{ fontSize: '3rem', marginBottom: 'var(--ms-spacing-md)' }}>🎲</div>
        <h1 className="card-title">Monopoly GO – Karty</h1>
        <p className="text-muted" style={{ marginBottom: 'var(--ms-spacing-lg)' }}>
          Zaloguj się przez Google, aby uzyskać dostęp do swojej kolekcji kart.
        </p>
        {showConfigError && (
          <div
            id="monopolyConfigError"
            style={{
              color: 'var(--ms-error)',
              marginBottom: 'var(--ms-spacing-md)',
              fontSize: 'var(--ms-font-size-sm)',
              display: 'block',
            }}
          >
            Brak konfiguracji Firebase. Skonfiguruj zmienne __FIREBASE_API_KEY__ itp.
          </div>
        )}
        <button type="button" id="monopolyLoginBtn" className="btn btn-primary btn-block" style={{ width: '100%' }} onClick={onLogin}>
          Zaloguj przez Google
        </button>
        <p style={{ marginTop: 'var(--ms-spacing-sm)', fontSize: 'var(--ms-font-size-xs)', color: 'var(--ms-text-muted)' }}>
          Tylko właściciel konta ma dostęp do tej aplikacji.
        </p>
      </div>
    </div>
  );
}