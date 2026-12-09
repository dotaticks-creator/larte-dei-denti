'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
for (const file of ['server.cjs', 'script.js', 'inquiry-storage.js', 'backend-config.js', 'public-api.js', 'booking.js', 'clinic-details.js']) {
  const target = path.join(root, file);
  if (fs.existsSync(target)) execFileSync(process.execPath, ['--check', target], { stdio: 'inherit' });
}
console.log('Checked public website syntax. The private admin app is separate.');
