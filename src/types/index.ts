// Monopoly GO – Karty – typy TypeScript

export interface Card {
  id?: string;
  name?: string;
  cardName?: string;
  set?: string;
  album?: string;
  collection?: string;
  stickerType?: string;
  type?: string;
  rarity?: string;
  starLevel?: number;
  stars?: number;
  owned?: boolean;
  status?: string;
  duplicates?: number;
  gold?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Collection {
  id: string;
  name?: string;
  title?: string;
  set?: string;
  theme?: string;
  description?: string;
  cards?: Card[];
  createdAt?: string;
  updatedAt?: string;
}

export interface Trade {
  id: string;
  type?: string;
  title?: string;
  partner?: string;
  status?: string;
  cards?: any[];
  createdAt?: string;
  date?: string;
}

// Wpis w Firebase RTDB (kolekcja marvel_album)
export interface AlbumEntry {
  id?: string;
  account: string;
  albumId: number;
  card: string;
  owned: boolean;
  dup: number;
  date: string;
}

// Stan konta (z localStorage i ACCOUNT_NAMES)
export interface AccountStatus {
  percent: number;
  chance: number;
  completed: number;
  totalAlbums: number;
}

// Wynik obliczeń blitza
export interface BlitzCard {
  setId: number;
  cardName: string;
  key: string;
}

// Konfiguracja Firebase
export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
}

// Kontekst AI dla portalu MARCIN PLATFORM
export interface AIContext {
  totalCards: number;
  ownedCards: number;
  missingCards: number;
  duplicateCards: number;
  totalDuplicates: number;
  totalAlbums: number;
  completedAlbums: number;
  inProgressAlbums: number;
  totalTrades: number;
  neededCards: Array<{
    id: string;
    name: string;
    album: string;
    set: string;
    rarity: string;
  }>;
  tradeAvailable: Array<{
    id: string;
    name: string;
    set: string;
    rarity: string;
    duplicates: number;
  }>;
  recentTrades: Array<{
    id: string;
    type: string;
    cards: any[];
    date: string;
    partner: string;
    status: string;
  }>;
}