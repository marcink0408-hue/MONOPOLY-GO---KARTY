import { sendResponse, makeResponse } from './helpers';
import { fetchAIContext } from './fetchAIContext';
import { searchRecords } from './searchRecords';
import { fetchNotifications } from './fetchNotifications';
import { getRecord } from './getRecord';

export async function handleRequest(req: any, source: MessageEventSource | null) {
  const { id, action, payload } = req;
  const respond = (success: boolean, data: any, error: string | null) => {
    sendResponse(source, makeResponse(id, success, data, error));
  };

  try {
    switch (action) {
      case 'ping':
        respond(true, {
          appId: 'monopoly-go-karty',
          appName: 'Monopoly GO – Karty',
          version: '1.0.0',
          status: 'ok',
          collections: ['cards', 'collections', 'trades'],
          url: 'https://marcink0408-hue.github.io/MONOPOLY-GO---KARTY/',
        });
        break;

      case 'ai_context': {
        const result = await fetchAIContext(payload.query || '', Math.min(payload.limit || 10, 50));
        respond(result.success, result.data, result.error);
        break;
      }

      case 'search': {
        const result = await searchRecords(payload.query || '', Math.min(payload.limit || 10, 50));
        respond(result.success, result.data, result.error);
        break;
      }

      case 'notifications': {
        const result = await fetchNotifications();
        respond(result.success, result.data, result.error);
        break;
      }

      case 'get_record': {
        if (!payload.collection || !payload.id) {
          respond(false, undefined, 'Wymagane: collection i id');
          break;
        }
        const result = await getRecord(payload.collection, payload.id);
        respond(result.success, result.data, result.error);
        break;
      }

      default:
        respond(false, undefined, 'Nieznana akcja: ' + action);
        break;
    }
  } catch (e: any) {
    respond(false, undefined, e.message || 'Błąd wewnętrzny');
  }
}