'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');

test('Partage portable Windows et Linux sans OpenSSL ni PowerShell installés', () => {
  // Processus isolé sans répertoire de recherche d’exécutables externes.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => key.toLowerCase() !== 'path'));
  const check = `
    const { makeServer } = require('./server.cjs');
    const { randomUUID, X509Certificate } = require('node:crypto');
    const host = '192.168.15.8';
    const server = makeServer({}, host, randomUUID());
    const cert = new X509Certificate(server.cert);
    process.stdout.write(JSON.stringify({
      ca: cert.ca, ip: cert.checkIP(host), verified: cert.verify(cert.publicKey),
      fingerprint: cert.fingerprint256 === server.fingerprint,
      duration: Date.parse(cert.validTo) - Date.parse(cert.validFrom),
      serverAuth: cert.keyUsage.includes('1.3.6.1.5.5.7.3.1'),
    }));
    server.close();
  `;
  const result = execFileSync(process.execPath, ['-e', check], {
    cwd: __dirname,
    env: { ...env, PATH: '' },
    windowsHide: true,
    timeout: 15000,
  });
  assert.deepEqual(JSON.parse(result), {
    ca: false,
    ip: '192.168.15.8',
    verified: true,
    fingerprint: true,
    duration: 86400000,
    serverAuth: true,
  });
});
