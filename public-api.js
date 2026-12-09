'use strict';

// Only public booking/inquiry requests use this helper. No database credentials.
(() => {
  let baseUrl = '';
  let reason = '';
  try {
    const setting = String(window.CLINIC_BACKEND?.apiBaseUrl || '').trim();
    if (!setting && (location.protocol === 'file:' || /(^|\.)github\.io$/i.test(location.hostname))) {
      reason = 'Online appointment booking is not available yet. Please call, text, or email the clinic to arrange a visit.';
    } else {
      const url = new URL(setting || location.origin);
      const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
      if ((url.protocol !== 'https:' && !(local && url.protocol === 'http:')) || url.username || url.password || url.search || url.hash || !['', '/'].includes(url.pathname)) throw new Error();
      baseUrl = url.origin;
    }
  } catch {
    reason = 'Online booking is unavailable. Please contact the clinic directly while the connection is checked.';
  }

  class PublicApiError extends Error {
    constructor(message, code = 'unavailable', status = 0) { super(message); this.name = 'PublicApiError'; this.code = code; this.status = status; }
  }
  async function request(path, options = {}) {
    if (!baseUrl) throw new PublicApiError(reason, 'not_configured');
    if (!/^\/api\/public\//.test(path) || path.includes('://') || path.includes('#')) throw new PublicApiError('Invalid public request.', 'invalid_request');
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (options.signal?.aborted) controller.abort();
    else options.signal?.addEventListener('abort', abort, { once: true });
    const timeout = setTimeout(abort, 20000);
    try {
      const response = await fetch(baseUrl + path, {
        method: options.method || 'GET',
        headers: { Accept: 'application/json', ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }) },
        ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
        credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer', signal: controller.signal
      });
      let result;
      try { result = await response.json(); } catch { throw new PublicApiError('The booking service could not be reached. Please retry or contact the clinic directly.', 'unavailable', response.status); }
      if (!response.ok) throw new PublicApiError(typeof result.message === 'string' ? result.message : 'The request could not be completed. Please try again.', String(result.error || 'request_failed'), response.status);
      return result;
    } catch (error) {
      if (error instanceof PublicApiError) throw error;
      if (options.signal?.aborted) throw new PublicApiError('This request was cancelled.', 'cancelled');
      throw new PublicApiError('The booking service could not be reached. Your details have not been cleared. Retry or contact the clinic directly.', 'connection_failed');
    } finally {
      clearTimeout(timeout);
      options.signal?.removeEventListener('abort', abort);
    }
  }
  function today() {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Manila' }).formatToParts(new Date()).map(part => [part.type, part.value]));
    return `${parts.year}-${parts.month}-${parts.day}`;
  }
  window.ClinicPublicApi = Object.freeze({ configured: Boolean(baseUrl), reason, baseUrl, request, today, PublicApiError });
})();
