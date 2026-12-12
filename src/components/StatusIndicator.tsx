import React from 'react';

interface StatusIndicatorProps {
  state: 'loading' | 'online' | 'offline' | 'error';
  text: string;
}

export function StatusIndicator({ state, text }: StatusIndicatorProps) {
  const dotClass = `dot ${state}`;
  return (
    <div className={`status ${state}`} id="status">
      <span className={dotClass}></span>
      <span id="statusText">{text}</span>
    </div>
  );
}