'use strict';
(() => {
  const config = window.CLINIC_BACKEND;
  const api = window.ClinicPublicApi;
  const area = document.querySelector('#inquiry-verification');
  const status = document.querySelector('#inquiry-verification-status');
  let mode = 'configuration-error';
  let busy = false; let listener; let pending; let controller;
  let fingerprint = ''; let submissionId = ''; let pendingFingerprint = '';
  let message = '';
  if (config && typeof config.inquiryStorageEnabled === 'boolean') {
    if (!config.inquiryStorageEnabled) mode = 'email-only';
    else if (api?.configured) mode = 'storage';
    else if (!config.apiBaseUrl && ['file:', 'https:', 'http:'].includes(location.protocol) && (location.protocol === 'file:' || location.hostname.endsWith('.github.io'))) mode = 'email-only';
  }
  if (mode === 'configuration-error') message = 'Online inquiry storage is not configured correctly. Please contact the clinic directly.';
  if (area) area.hidden = mode === 'email-only';
  const note = area?.querySelector('.inquiry-storage-note');
  if (note) note.textContent = 'Your inquiry is saved privately for the clinic team before the email step.';
  if (area?.querySelector('#inquiry-verification-widget')) area.querySelector('#inquiry-verification-widget').hidden = true;
  function getState() { return { mode, ready: mode !== 'configuration-error' && !busy, busy, message }; }
  function notify() { if (status) status.textContent = message; listener?.(getState()); }
  function clearSubmissionIdentity() { if (!pending) { fingerprint = ''; submissionId = ''; } }
  function cancelPending() { controller?.abort(); }
  async function submit(details) {
    if (mode !== 'storage') throw new Error('Online inquiry storage is unavailable. Contact the clinic directly.');
    const payload = { name: details.name.trim(), phone: details.phone.trim(), email: details.email.trim(), service: details.service.trim(), preferred_date: details.date || '', message: details.message.trim() };
    const next = JSON.stringify(payload);
    if (pending) { if (pendingFingerprint === next) return pending; throw new Error('Please wait for the current inquiry to finish.'); }
    if (fingerprint !== next || !submissionId) { fingerprint = next; submissionId = crypto.randomUUID(); }
    pendingFingerprint = next; controller = new AbortController(); busy = true; message = 'Saving your inquiry for the clinic…'; notify();
    const active = controller;
    pending = (async () => {
      await Promise.resolve();
      try {
        const result = await api.request('/api/public/inquiries', { method: 'POST', body: { ...payload, submissionId }, signal: active.signal });
        const id = result.inquiryId || result.inquiry_id || result.inquiry?.id;
        if (result.ok !== true || typeof id !== 'string' || !/^[a-f0-9-]{36}$/i.test(id)) throw new Error('Saving the inquiry could not be confirmed. Please try again.');
        return { ok: true, inquiry_id: id };
      } finally {
        busy = false; pending = undefined; pendingFingerprint = ''; if (controller === active) controller = undefined;
        message = ''; notify();
      }
    })();
    return pending;
  }
  window.ClinicInquiryStorage = Object.freeze({
    get mode() { return mode; }, get ready() { return getState().ready; }, get busy() { return busy; },
    get error() { return mode === 'configuration-error' ? message : ''; },
    getState, setStateListener(callback) { listener = callback; notify(); },
    submit, clearSubmissionIdentity, cancelPending, resetVerification() {},
    validateConfiguration(value) { return typeof value?.apiBaseUrl === 'string' && typeof value?.inquiryStorageEnabled === 'boolean'; }
  });
  notify();
})();
