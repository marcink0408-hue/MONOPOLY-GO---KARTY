import { getOnce } from '../../services/database';
import { INTEGRATION_COLLECTIONS } from './constants';

export async function getRecord(collection: string, id: string) {
  if (!INTEGRATION_COLLECTIONS.includes(collection)) {
    return { success: false, error: "Kolekcja '" + collection + "' nie jest udostępniona" };
  }
  try {
    const records = await getOnce(collection, id);
    const record = records[0] || null;
    if (!record) return { success: false, error: 'Rekord nie znaleziony' };
    return { success: true, data: record };
  } catch (e: any) {
    return { success: false, error: e.message || 'Błąd odczytu rekordu' };
  }
}