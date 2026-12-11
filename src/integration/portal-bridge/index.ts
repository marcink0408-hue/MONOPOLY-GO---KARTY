import {
  PORTAL_ORIGIN,
  MESSAGE_TYPE_REQUEST,
  MESSAGE_TYPE_RESPONSE,
  APP_ID,
  APP_NAME,
  APP_URL,
  INTEGRATION_COLLECTIONS,
} from './constants';
import { isTrustedSource } from './helpers';
import { handleRequest } from './handleRequest';

let bridgeInitialized = false;

/**
 * Inicjalizuje most integracyjny – nasłuchuje wiadomości postMessage z portalu.
 * Powinno być wywołane raz przy starcie aplikacji.
 */
export function initPortalBridge(): void {
  if (bridgeInitialized || typeof window === 'undefined') return;
  bridgeInitialized = true;

  window.addEventListener('message', async (event) => {
    if (!isTrustedSource(event)) return;
    const data = event.data;
    if (!data || data.type !== MESSAGE_TYPE_REQUEST) return;
    if (!data.id || typeof data.id !== 'string') return;
    if (!data.action || typeof data.action !== 'string') return;
    await handleRequest(data, event.source);
  });

  console.log('[MONOPOLY_GO_KARTY] Most integracyjny zainicjalizowany (appId: ' + APP_ID + ')');
}

export function isPortalBridgeActive(): boolean {
  return bridgeInitialized;
}

export {
  APP_ID,
  APP_NAME,
  APP_URL,
  PORTAL_ORIGIN,
  MESSAGE_TYPE_REQUEST,
  MESSAGE_TYPE_RESPONSE,
  INTEGRATION_COLLECTIONS,
  initPortalBridge,
  isPortalBridgeActive,
};