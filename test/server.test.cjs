'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const path = require('node:path');

let processHandle;
let baseUrl;

before(async () => {
  processHandle = spawn(process.execPath, [path.join(__dirname, '..', 'server.cjs')], {
    env: { ...process.env, PORT: '0' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  await new Promise((resolve, reject) => {
    let output = '';
    const timeout = setTimeout(() => reject(new Error('Server did not start')), 10000);
    processHandle.once('error', error => { clearTimeout(timeout); reject(error); });
    processHandle.once('exit', code => {
      clearTimeout(timeout);
      reject(new Error(`Server exited before tests completed: ${code}`));
    });
    processHandle.stdout.on('data', chunk => {
      output += chunk;
      const match = output.match(/listening on port (\d+)/);
      if (match) {
        clearTimeout(timeout);
        baseUrl = `http://127.0.0.1:${match[1]}`;
        resolve();
      }
    });
  });
});

after(async () => {
  if (processHandle && processHandle.exitCode === null && processHandle.signalCode === null) {
    const exit = once(processHandle, 'exit');
    processHandle.kill();
    await exit;
  }
});

test('serves the actual clinic site on the assigned port', async () => {
  const response = await fetch(baseUrl);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/html/);
  const html = await response.text();
  assert.match(html, /L’Arte Dei Denti/);
  assert.match(html, /data-clinic-email="dotaticks@gmail.com"/);
  assert.match(html, /data-clinic-phone="\+639152420536"/);
  assert.match(html, /action="https:\/\/formsubmit\.co\/dotaticks@gmail\.com" method="POST"/);
  const thanks = await fetch(`${baseUrl}/thank-you.html`);
  assert.equal(thanks.status, 200);
  assert.match(await thanks.text(), /Thanks for/);

  // Every local asset referenced by the page must load from the Node host.
  const assets = [...html.matchAll(/(?:src|href)="((?![a-z]+:|#)[^"]+)"/gi)].map(match => match[1]);
  for (const asset of new Set(assets)) {
    const result = await fetch(`${baseUrl}/${asset}`);
    assert.equal(result.status, 200, `Asset failed: ${asset}`);
    assert(Number(result.headers.get('content-length')) > 0);
    await result.arrayBuffer();
  }
});

test('supports asset query strings and HEAD without a response body', async () => {
  const response = await fetch(`${baseUrl}/styles.css?v=preview`, { method: 'HEAD' });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/css/);
  assert(Number(response.headers.get('content-length')) > 0);
  assert.equal((await response.arrayBuffer()).byteLength, 0);
});

test('does not serve repository files, configuration, or traversal paths', async () => {
  for (const pathname of [
    '/.git/config', '/.env', '/package.json', '/package-lock.json', '/README.md',
    '/server.cjs', '/test/server.test.cjs', '/missing.jpg',
    '/supabase/bootstrap-owner.sql', '/supabase/functions/.env.example',
    '/supabase/migrations/202612020001_clinic_admin.sql', '/scripts/build.cjs',
    '/admin', '/admin/', '/admin/index.html', '/admin/app.js', '/admin/server.cjs',
    '/admin/supabase/bootstrap-owner.sql', '/admin/SETUP.md', '/assets/vendor/supabase.js',
    '/assets/../../.git/config', '/assets/..%2f..%2f.env', '/%2e%2e/package.json'
  ]) {
    const response = await fetch(baseUrl + pathname);
    assert.equal(response.status, 404, `Private or unknown file exposed: ${pathname}`);
    await response.arrayBuffer();
  }
});

test('rejects form submissions rather than pretending to send inquiries', async () => {
  const response = await fetch(baseUrl, { method: 'POST', body: 'sample inquiry' });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'GET, HEAD');
  assert.match(await response.text(), /Method not allowed/);
});

test('booking and tracking pages load their own assets without publishing staff routes',async()=>{
  for(const page of ['booking.html','booking-status.html']){
    const response=await fetch(`${baseUrl}/${page}`);assert.equal(response.status,200);const html=await response.text();
    for(const [,asset] of html.matchAll(/(?:src|href)="((?![a-z]+:|#)[^"]+)"/gi)){
      const result=await fetch(new URL(asset,`${baseUrl}/${page}`));assert.equal(result.status,200,asset);await result.arrayBuffer();
    }
  }
  for(const path of ['/api/admin/clients','/api/auth/session','/admin/mysql/.env','/admin/mysql/schema.sql']){
    const response=await fetch(baseUrl+path);assert.equal(response.status,404);await response.arrayBuffer();
  }
});
