import React, { useEffect, useRef } from 'react';

interface ToastProps {
  message?: string;
  error?: boolean;
}

export function Toast({ message = 'Zapisano!', error = false }: ToastProps) {
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.className = `toast${error ? ' error' : ''} show`;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      el.classList.remove('show');
    }, 2500);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [message, error]);

  return (
    <div className="toast" id="toast">
      {message}
    </div>
  );
}