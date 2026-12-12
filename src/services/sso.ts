// Monopoly GO – Karty – klient sesji SSO MARCIN PLATFORM
// Komunikacja z backendem przez nagłówek Authorization: Bearer <idToken>

export class SsoService {
  backendUrl: string;
  private _csrfToken: string | null = null;

  constructor(backendUrl = 'https://marcin-platform-sso.onrender.com') {
    this.backendUrl = backendUrl;
  }

  private async ensureCsrfToken(): Promise<string | null> {
    if (this._csrfToken) return this._csrfToken;
    try {
      const res = await fetch(this.backendUrl + '/api/session/csrf-token', {
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      if (res.ok) {
        const data = await res.json();
        this._csrfToken = (data as { csrfToken?: string }).csrfToken || null;
      }
    } catch { /* ignore */ }
    return this._csrfToken;
  }

  async request(path: string, idToken?: string, opts: RequestInit = {}): Promise<Response> {
    if (!this.backendUrl) throw new Error('Backend SSO nie jest skonfigurowany.');

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(opts.headers as Record<string, string> || {}),
    };
    if (idToken) headers['Authorization'] = 'Bearer ' + idToken;

    const isPost = (opts.method || 'GET').toUpperCase() === 'POST';
    if (isPost) {
      const token = await this.ensureCsrfToken();
      if (token) headers['X-CSRF-Token'] = token;
    }

    const res = await fetch(this.backendUrl + path, {
      credentials: 'include',
      headers,
      ...opts,
    });
    return res;
  }

  /** Ustanawia sesję SSO w backendzie na podstawie Firebase ID tokena. */
  async login(idToken: string): Promise<void> {
    try {
      await this.request('/api/session/login', idToken, {
        method: 'POST',
        body: JSON.stringify({ idToken }),
      });
    } catch (e) {
      /* ignore */
    }
  }

  /** Wylogowuje globalnie (wszystkie aplikacje). */
  async logout(idToken?: string): Promise<void> {
    try {
      if (idToken) await this.request('/api/session/global-logout', idToken, { method: 'POST' });
    } catch (e) {
      /* ignore */
    }
    try {
      if (idToken) await this.request('/api/session/logout', idToken, { method: 'POST' });
    } catch (e) {
      /* ignore */
    }
  }
}

export const ssoService = new SsoService('https://marcin-platform-sso.onrender.com');