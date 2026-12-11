// Monopoly GO – Karty – nazwy kont (z oryginalnej aplikacji)

export const ACCOUNT_NAMES = [
  'STYCZEŃ',
  'ANNA',
  'JAREK',
  'MARCIN',
  'CZERWONA',
  'BIAŁA MAPA',
  'MONOPOL 1',
  'MONOPOL 2',
  'KATARZYNA',
  'KATARZYNA 1607',
  'KATARZYNA 1606',
  'KATARZYNA 1709',
  'MARTA 2503',
  'MARCIN 1101',
];

export const OWNER_EMAIL = 'marcink0408@gmail.com';

export function accountId(index: number): string {
  return `acc_${index}`;
}

export function accountIndex(id: string): number {
  return parseInt(id.split('_')[1], 10);
}

export function accountName(id: string): string {
  const idx = accountIndex(id);
  return ACCOUNT_NAMES[idx] || id;
}