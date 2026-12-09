'use strict';

// Public browser settings only. MySQL, session, encryption, and SMTP credentials
// belong in the private backend environment, never in this file or GitHub.
// Local Node hosting uses the same-origin /api/public proxy when apiBaseUrl is ''.
// GitHub Pages needs the HTTPS origin of your privately deployed Express API.
window.CLINIC_BACKEND = Object.freeze({
  apiBaseUrl: '',
  inquiryStorageEnabled: true
});
