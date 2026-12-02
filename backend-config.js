'use strict';

// These are browser-safe public settings, not database credentials.
// Copy only the project's publishable key (or legacy anon key) here.
// Never put a secret/service_role key, password, or Turnstile secret in this file.
window.CLINIC_BACKEND = Object.freeze({
  supabaseUrl: '',
  publishableKey: '',
  inquiryStorageEnabled: false,
  turnstileSiteKey: ''
});
