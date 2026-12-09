'use strict';

const http = require('node:http');
const https = require('node:https');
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
  ['/public-api.js', ['public-api.js', 'text/javascript; charset=utf-8']],
  ['/clinic-details.js', ['clinic-details.js', 'text/javascript; charset=utf-8']],
  ['/booking.html', ['booking.html', 'text/html; charset=utf-8']],
  ['/booking-status.html', ['booking-status.html', 'text/html; charset=utf-8']],
  ['/booking.js', ['booking.js', 'text/javascript; charset=utf-8']],
  ['/booking.css', ['booking.css', 'text/css; charset=utf-8']],
  ['/assets/tooth.svg', ['assets/tooth.svg', 'image/svg+xml']],
  ['/assets/clinic-interior.jpg', ['assets/clinic-interior.jpg', 'image/jpeg']],
  ['/assets/gallery-room.jpg', ['assets/gallery-room.jpg', 'image/jpeg']],
  ['/assets/gallery-tools.jpg', ['assets/gallery-tools.jpg', 'image/jpeg']]
]);

const upstream = new URL(process.env.CLINIC_API_ORIGIN || 'http://127.0.0.1:3001');
if (upstream.username || upstream.password || upstream.pathname !== '/' || upstream.search || upstream.hash ||
  (upstream.protocol !== 'https:' && !(upstream.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(upstream.hostname)))) {
  throw new Error('CLINIC_API_ORIGIN must be an HTTPS API origin or a local HTTP origin.');
}

function proxyPublicApi(request, response) {
  // Public hosting never forwards staff routes or staff session cookies.
  const headers = { ...request.headers, host: upstream.host };
  delete headers.cookie; delete headers.authorization; delete headers['x-csrf-token'];
  delete headers['x-forwarded-for']; delete headers['x-forwarded-host']; delete headers['x-forwarded-proto'];
  headers['x-forwarded-for'] = request.socket.remoteAddress;
  const transport = upstream.protocol === 'https:' ? https : http;
  const source = new URL(request.url,'http://localhost');
  const target = new URL(upstream); target.pathname = source.pathname; target.search = source.search;
  const outgoing = transport.request(target, { method: request.method, headers, timeout: 25000 }, incoming => {
    const forwarded = { ...incoming.headers }; delete forwarded['set-cookie'];
    response.writeHead(incoming.statusCode, forwarded); incoming.pipe(response);
  });
  outgoing.on('timeout', () => outgoing.destroy());
  outgoing.on('error', () => {
    if (response.headersSent) return response.destroy();
    response.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end(JSON.stringify({ error: 'api_unavailable', message: 'Online booking is unavailable. Please retry or contact the clinic directly.' }));
  });
  request.pipe(outgoing);
}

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
  let pathname;
  try {
    pathname = new URL(request.url, 'http://localhost').pathname;
  } catch {
    sendText(request, response, 400, 'Invalid request URL');
    return;
  }

  if (pathname.startsWith('/api/public/')) {
    proxyPublicApi(request, response); return;
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    sendText(request, response, 405, 'Method not allowed', { Allow: 'GET, HEAD' }); return;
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
