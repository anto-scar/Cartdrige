'use strict';

// I siti di Wikimedia richiedono un User-Agent che identifichi il programma.
const USER_AGENT = 'Ludoteca/1.0 (launcher personale di giochi) Electron';

function createHttp(fetchImpl, { timeout = 15000 } = {}) {
  async function request(url) {
    const response = await fetchImpl(url, {
      headers: { 'User-Agent': USER_AGENT, 'Api-User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(timeout)
    });
    if (!response.ok) {
      const error = new Error(`HTTP ${response.status}`);
      error.status = response.status;
      throw error;
    }
    return response;
  }

  return {
    request,
    async json(base, params) {
      const url = params ? `${base}?${new URLSearchParams(params)}` : base;
      return (await request(url)).json();
    }
  };
}

module.exports = { createHttp };
