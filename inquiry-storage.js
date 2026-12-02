'use strict';

// Public intake uses an Edge Function. Browser keys cannot read clinic records.
(() => {
  const config = window.CLINIC_BACKEND;
  const widgetArea = document.querySelector('#inquiry-verification');
  const widgetHost = document.querySelector('#inquiry-verification-widget');
  const widgetStatus = document.querySelector('#inquiry-verification-status');
  const genericUnavailable = 'The online inquiry form is unavailable. Please call, text, or email the clinic.';
  let token = '';
  let tokenCreatedAt = 0;
  let widgetId;
  let widgetSize = '';
  let controller;
  let pendingRequest;
  let pendingFingerprint = '';
  let lastFingerprint = '';
  let submissionId = '';
  let busy = false;
  let ready = false;
  let message = '';
  let listener;

  function publicKeyIsValid(value) {
    if (typeof value !== 'string' || value.length > 4096) return false;
    if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(value)) return true;
    if (value.startsWith('sb_secret_')) return false;
    try {
      const parts = value.split('.');
      if (parts.length !== 3) return false;
      const payload = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, '='))).role === 'anon';
    } catch {
      return false;
    }
  }

  function validateConfiguration(value) {
    if (!value || typeof value.inquiryStorageEnabled !== 'boolean') return false;
    if (typeof value.supabaseUrl !== 'string' || typeof value.publishableKey !== 'string') return false;
    try {
      const url = new URL(value.supabaseUrl);
      if (url.protocol !== 'https:' || !/^[a-z0-9-]+\.supabase\.co$/i.test(url.hostname)
        || url.port || url.username || url.password || (url.pathname !== '/' && url.pathname !== '')
        || url.search || url.hash) return false;
      if (!publicKeyIsValid(String(value.publishableKey || '').trim())) return false;
      return typeof value.turnstileSiteKey === 'string' && /^[A-Za-z0-9_-]{8,200}$/.test(value.turnstileSiteKey);
    } catch {
      return false;
    }
  }

  let mode;
  if (!config || typeof config.inquiryStorageEnabled !== 'boolean') {
    mode = 'configuration-error';
  } else if (config.inquiryStorageEnabled === false) {
    mode = 'email-only';
    ready = true;
  } else {
    mode = validateConfiguration(config) ? 'storage' : 'configuration-error';
  }
  if (mode === 'configuration-error') message = genericUnavailable;
  const intakeEndpoint = mode === 'storage'
    ? `${new URL(config.supabaseUrl).origin}/functions/v1/submit-inquiry`
    : '';

  function getState() {
    return { mode, ready, busy, message };
  }

  function notify() {
    if (widgetStatus) widgetStatus.textContent = message;
    if (typeof listener === 'function') listener(getState());
  }

  function setStateListener(callback) {
    listener = callback;
    notify();
  }

  function intakeError(code, text) {
    const error = new Error(text);
    error.code = code;
    return error;
  }

  function resetVerification(text = 'Please complete the verification before sending your inquiry.') {
    if (mode !== 'storage') return;
    token = '';
    tokenCreatedAt = 0;
    ready = false;
    message = text;
    if (widgetId !== undefined && window.turnstile) {
      try { window.turnstile.reset(widgetId); } catch { /* The widget may still be loading. */ }
    }
    notify();
  }

  function cancelPending() {
    controller?.abort();
  }

  function clearSubmissionIdentity() {
    lastFingerprint = '';
    submissionId = '';
  }

  function payloadFor(details) {
    return {
      name: String(details.name || '').trim(),
      phone: String(details.phone || '').trim(),
      email: String(details.email || '').trim(),
      service: String(details.service || '').trim(),
      preferred_date: String(details.date || details.preferred_date || '').trim(),
      message: String(details.message || '').trim()
    };
  }

  function responseError(status) {
    if (status === 429) return intakeError('RATE_LIMITED', 'Too many inquiries were sent recently. Please try again later, or contact the clinic directly.');
    if (status === 403) return intakeError('VERIFICATION_FAILED', 'Verification could not be completed. Please try the verification check again.');
    if (status === 400) return intakeError('INVALID_DETAILS', 'Please check your inquiry details and try again.');
    return intakeError('SAVE_UNCONFIRMED', 'We could not confirm that your inquiry was saved. Please try again, or call or email the clinic.');
  }

  async function submit(details) {
    if (mode === 'email-only') return { ok: true, skipped: true };
    if (mode !== 'storage') throw intakeError('CONFIGURATION', genericUnavailable);
    const payload = payloadFor(details);
    const fingerprint = JSON.stringify(payload);
    if (pendingRequest) {
      if (pendingFingerprint === fingerprint) return pendingRequest;
      throw intakeError('IN_PROGRESS', 'An inquiry is already being saved. Please wait.');
    }
    if (!ready || !token || Date.now() - tokenCreatedAt >= 295000) {
      resetVerification();
      throw intakeError('VERIFICATION_REQUIRED', 'Please complete the verification check before sending your inquiry.');
    }
    if (lastFingerprint !== fingerprint || !submissionId) {
      if (!window.crypto || typeof window.crypto.randomUUID !== 'function') {
        throw intakeError('BROWSER_UNSUPPORTED', 'Please use a current browser for this form, or contact the clinic directly.');
      }
      lastFingerprint = fingerprint;
      submissionId = window.crypto.randomUUID();
    }
    const verificationToken = token;
    const requestId = submissionId;
    const requestController = new AbortController();
    controller = requestController;
    busy = true;
    ready = false;
    pendingFingerprint = fingerprint;
    message = 'Saving your inquiry for the clinic…';
    notify();
    const timeout = window.setTimeout(() => requestController.abort(), 15000);
    const request = (async () => {
      // Defer even a synchronously failing fetch until pendingRequest has been assigned.
      await Promise.resolve();
      try {
        const response = await fetch(intakeEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: config.publishableKey.trim() },
          body: JSON.stringify({ ...payload, turnstile_token: verificationToken, submission_id: requestId }),
          credentials: 'omit',
          redirect: 'error',
          referrerPolicy: 'strict-origin',
          signal: requestController.signal
        });
        if (!response.ok) throw responseError(response.status);
        let result;
        try { result = await response.json(); } catch { throw responseError(503); }
        if (result.ok !== true || typeof result.inquiry_id !== 'string'
          || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(result.inquiry_id)) {
          throw responseError(503);
        }
        return { ok: true, inquiry_id: result.inquiry_id };
      } catch (error) {
        if (['RATE_LIMITED', 'VERIFICATION_FAILED', 'INVALID_DETAILS', 'SAVE_UNCONFIRMED'].includes(error?.code)) throw error;
        throw responseError(503);
      } finally {
        window.clearTimeout(timeout);
        if (controller === requestController) controller = undefined;
        busy = false;
        pendingRequest = undefined;
        pendingFingerprint = '';
        resetVerification('Verification will refresh for another attempt.');
      }
    })();
    pendingRequest = request;
    return request;
  }

  function fitWidget() {
    if (!window.turnstile || !widgetHost || busy) return;
    const desiredSize = widgetHost.getBoundingClientRect().width < 300 ? 'compact' : 'flexible';
    if (widgetId !== undefined && widgetSize === desiredSize) return;
    token = '';
    tokenCreatedAt = 0;
    ready = false;
    if (widgetId !== undefined) window.turnstile.remove(widgetId);
    widgetSize = desiredSize;
    widgetId = window.turnstile.render(widgetHost, {
      sitekey: config.turnstileSiteKey,
      action: 'clinic_inquiry',
      size: desiredSize,
      theme: 'light',
      'response-field': false,
      callback(value) {
        token = typeof value === 'string' && value.length <= 2048 ? value : '';
        tokenCreatedAt = Date.now();
        ready = Boolean(token);
        message = ready ? 'Verification complete.' : 'Please complete the verification check.';
        notify();
      },
      'expired-callback'() {
        token = '';
        ready = false;
        message = 'Verification expired. Please complete the check again.';
        notify();
      },
      'error-callback'() {
        token = '';
        ready = false;
        message = 'Verification is unavailable. Please refresh, or call or email the clinic.';
        notify();
      }
    });
    notify();
  }

  function initializeWidget() {
    if (mode !== 'storage') {
      if (mode === 'configuration-error' && widgetArea) widgetArea.hidden = false;
      notify();
      return;
    }
    if (!widgetArea || !widgetHost || !widgetStatus) {
      mode = 'configuration-error';
      ready = false;
      message = genericUnavailable;
      notify();
      return;
    }
    widgetArea.hidden = false;
    message = 'Loading the verification check…';
    notify();
    if (window.turnstile) { fitWidget(); return; }
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    const timeout = window.setTimeout(() => {
      message = 'Verification is taking longer than expected. Please refresh, or contact the clinic directly.';
      notify();
    }, 15000);
    script.addEventListener('load', () => {
      window.clearTimeout(timeout);
      try { fitWidget(); } catch {
        message = 'Verification could not load. Please refresh, or contact the clinic directly.';
        notify();
      }
    });
    script.addEventListener('error', () => {
      window.clearTimeout(timeout);
      message = 'Verification could not load. Please refresh, or contact the clinic directly.';
      notify();
    });
    document.head.append(script);
    let resizeTimer;
    window.addEventListener('resize', () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => { try { fitWidget(); } catch { resetVerification(); } }, 150);
    });
  }

  window.ClinicInquiryStorage = Object.freeze({
    get mode() { return mode; },
    get ready() { return ready; },
    get busy() { return busy; },
    get error() { return mode === 'configuration-error' ? genericUnavailable : ''; },
    getState, setStateListener, validateConfiguration, submit, resetVerification, cancelPending, clearSubmissionIdentity
  });
  initializeWidget();
})();
