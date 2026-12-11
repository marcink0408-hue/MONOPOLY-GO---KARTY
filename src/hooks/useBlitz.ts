import { useState, useEffect, useCallback } from 'react';
import { BLITZ_WINDOWS, getActiveWindow } from '../data/blitz';
import { ALL_SETS, getSet } from '../data/sets';
import { accountName, accountIndex } from '../data/accounts';
import type { BlitzCard } from '../types';

const STORAGE_KEY = 'marvel_blitz_selected';

export function useBlitz(currentAccount: string, entries: any[]) {
  const [selectedBlitzCards, setSelectedBlitzCards] = useState<Set<string>>(new Set());
  const [activeWindow, setActiveWindow] = useState<any>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      setSelectedBlitzCards(new Set(saved.slice(0, 2)));
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    setActiveWindow(getActiveWindow(BLITZ_WINDOWS));
  }, []);

  const toggleBlitzCard = useCallback((setId: number, cardName: string) => {
    const key = setId + '|' + cardName;
    setSelectedBlitzCards((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        if (next.size >= 2 && !next.has(key)) {
          return prev;
        }
        next.add(key);
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
      return next;
    });
  }, []);

  const isSelected = useCallback((setId: number, cardName: string) => {
    return selectedBlitzCards.has(setId + '|' + cardName);
  }, [selectedBlitzCards]);

  const getBlitzDetail = useCallback((setId: number, cardName: string) => {
    const set = getSet(ALL_SETS, setId);
    const accName = accountName(currentAccount);
    const mySt = getStatusForCard(setId, cardName);
    const owners = getOwnersForCard(setId, cardName);
    const needers = getNeedersForCard(setId, cardName);

    return {
      set,
      accName,
      mySt,
      owners,
      needers,
      cardName,
    };
  }, [currentAccount, entries]);

  function getStatusForCard(setId: number, cardName: string) {
    const entry = entries.find((e: any) => e.account === currentAccount && e.albumId === setId && e.card === cardName);
    if (!entry) return { owned: false, dup: 0, entryId: null };
    return { owned: !!entry.owned, dup: entry.dup || 0, entryId: entry.id };
  }

  function getOwnersForCard(setId: number, cardName: string) {
    return entries
      .filter((e: any) => e.albumId === setId && e.card === cardName && e.owned && e.dup > 0)
      .map((e: any) => ({ name: accountName(e.account), dup: e.dup }));
  }

  function getNeedersForCard(setId: number, cardName: string) {
    const accNames = ['STYCZEŃ','ANNA','JAREK','MARCIN','CZERWONA','BIAŁA MAPA','MONOPOL 1','MONOPOL 2','KATARZYNA','KATARZYNA 1607','KATARZYNA 1606','KATARZYNA 1709','MARTA 2503','MARCIN 1101'];
    return accNames.filter((_, i) => {
      const id = 'acc_' + i;
      const s = getStatusForCard(id, setId, cardName);
      return !s.owned;
    });
  }

  return {
    selectedBlitzCards,
    activeWindow,
    toggleBlitzCard,
    isSelected,
    getBlitzDetail,
    getBlitzCardCount: () => selectedBlitzCards.size,
  };
}