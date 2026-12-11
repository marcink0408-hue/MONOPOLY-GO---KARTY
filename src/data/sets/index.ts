import type { AlbumSet } from './types';
import { SETS_PART1 } from './part1';
import { SETS_PART2 } from './part2';
import { SETS_PART3 } from './part3';
import { getSet, isGold } from './types';

export const ALL_SETS: AlbumSet[] = [...SETS_PART1, ...SETS_PART2, ...SETS_PART3];

export { getSet, isGold };
export type { AlbumSet, Sticker };