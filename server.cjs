'use strict';

const http = require('node:http');
const { readFile } = require('node:fs');
const path = require('node:path');

// Serve only website files, never repository metadata or server configuration.
const publicFiles = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/thank-you.html', ['thank-you.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/script.js', ['script.js', 'text/javascript; charset=utf-8']],
  ['/backend-config.js', ['backend-config.js', 'text/javascript; charset=utf-8']],
  ['/inquiry-storage.js', ['inquiry-storage.js', 'text/javascript; charset=utf-8']],
  ['/assets/tooth.svg', ['assets/tooth.svg', 'image/svg+xml']],
  ['/assets/clinic-interior.jpg', ['assets/clinic-interior.jpg', 'image/jpeg']]
]);

function sendText(request, response, status, message, extraHeaders = {}) {
  const body = Buffer.from(message + '\n');
  response.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': body.length,
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders
  });
  response.end(request.method === 'HEAD' ? undefined : body);
}

const server = http.createServer((request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    sendText(request, response, 405, 'Method not allowed', { Allow: 'GET, HEAD' });
    return;
  }

  let pathname;
  try {
    pathname = new URL(request.url, 'http://localhost').pathname;
  } catch {
    sendText(request, response, 400, 'Invalid request URL');
    return;
  }

  const file = publicFiles.get(pathname);
  if (!file) {
    sendText(request, response, 404, 'Not found');
    return;
  }

  readFile(path.join(__dirname, file[0]), (error, body) => {
    if (error) {
      sendText(request, response, error.code === 'ENOENT' ? 404 : 500, 'Unable to load this file');
      return;
    }
    response.writeHead(200, {
      'Content-Type': file[1],
      'Content-Length': body.length,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    });
    response.end(request.method === 'HEAD' ? undefined : body);
  });
});

const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  throw new Error('PORT must be a valid port number.');
}

server.on('error', error => {
  console.error('Unable to start the clinic website:', error.message);
  process.exit(1);
});
server.listen(port, '0.0.0.0', () => {
  console.log(`Clinic website listening on port ${server.address().port}`);
});

function shutdown() {
  server.close(() => process.exit(0));
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
