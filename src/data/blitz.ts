// Monopoly GO – Karty – okna blitza

export interface BlitzWindow {
  id: string;
  name: string;
  start: string;
  end: string;
}

export const BLITZ_WINDOWS: BlitzWindow[] = [
  {
    id: 'blitz_2026_12',
    name: 'Złoty Blitz — grudzień 2026',
    start: '2026-12-12T00:00:00',
    end: '2026-12-13T23:59:59',
  },
];

export function getActiveWindow(windows: BlitzWindow[] = BLITZ_WINDOWS) {
  const now = new Date();
  let active: BlitzWindow | null = null;
  let next: BlitzWindow | null = null;

  for (const w of windows) {
    const start = new Date(w.start);
    const end = new Date(w.end);
    if (now >= start && now <= end) {
      active = w;
    } else if (start > now && (!next || start < new Date(next.start))) {
      next = w;
    }
  }

  return { window: active || next || null, active: !!active };
}