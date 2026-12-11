import React, { useCallback } from 'react';
import { SetCard } from '../components/SetCard';
import { useAlbum } from '../hooks/useAlbum';

interface AlbumPageProps {
  currentAccount: string;
  entries: any[];
  onOpenModal: (set: any) => void;
}

export function AlbumPage({ currentAccount, entries, onOpenModal }: AlbumPageProps) {
  const { sets } = useAlbum(currentAccount, entries);

  return (
    <div className="tab-content active" id="tab-album">
      <div className="sets-grid" id="setsGrid">
        {sets.map((set: any) => (
          <SetCard
            key={set.id}
            set={set}
            owned={set.owned}
            total={set.total}
            complete={set.complete}
            missing={set.missing}
            goldMissing={set.goldMissing}
            pct={set.pct}
            blitzHtml={set.blitz}
            missingList={set.missingList}
            onOpenModal={onOpenModal}
          />
        ))}
      </div>
    </div>
  );
}