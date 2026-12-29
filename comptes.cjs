'use strict';
// Lier un compte Steam : la connexion se fait sur le site de Steam, dans le navigateur de la personne.
// Kumo n'en reçoit que l'identifiant public, vérifié auprès de Steam.
const http = require('node:http');
const { randomBytes } = require('node:crypto');
const login = 'https://steamcommunity.com/openid/login';
const spec = 'http://specs.openid.net/auth/2.0';
const text = (xml, tag) => (new RegExp('<' + tag + '>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</' + tag + '>').exec(xml)?.[1] || '').trim();
async function verify(params, home, call) {
  const get = (k) => params.get('openid.' + k) || '';
  const id = /^https:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/.exec(get('claimed_id'))?.[1];
  if (get('mode') !== 'id_res' || get('op_endpoint') !== login || !id || get('identity') !== get('claimed_id') || get('return_to') !== home) throw Error('Connexion Steam annulée.');
  const signed = get('signed').split(',');
  if (!['claimed_id', 'identity', 'return_to', 'op_endpoint', 'response_nonce'].every((k) => signed.includes(k))) throw Error('Connexion Steam annulée.');
  const body = new URLSearchParams([...params].filter(([k]) => k.startsWith('openid.')));
  body.set('openid.mode', 'check_authentication');
  const answer = await (await call(login, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: String(body), signal: AbortSignal.timeout(15000) })).text();
  if (!/^is_valid:true$/m.test(answer)) throw Error('Steam n’a pas confirmé cette connexion.');
  let name = '';
  try {
    name = text(await (await call('https://steamcommunity.com/profiles/' + id + '?xml=1', { signal: AbortSignal.timeout(10000) })).text(), 'steamID').replace(/[\x00-\x1f\x7f<>]/g, '').slice(0, 32);
  } catch {}
  return { id, name: name || 'Steam' };
}
let running = null;
function steam(openExternal, call = fetch, wait = 180000) {
  running?.();
  return new Promise((ok, fail) => {
    const state = randomBytes(16).toString('hex');
    let home = '';
    const srv = http.createServer(async (req, res) => {
      const url = new URL(req.url, home);
      if (req.method !== 'GET' || url.pathname !== '/' + state) return void res.writeHead(404).end();
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'" });
      res.end('<!doctype html><title>Kumo</title><body style="display:grid;place-items:center;height:90vh;margin:0;background:#0b1533;color:#fff;font:600 28px system-ui">Kumo ✓</body>');
      try {
        done(ok, await verify(url.searchParams, home, call));
      } catch (error) {
        done(fail, error);
      }
    });
    const timer = setTimeout(() => done(fail, Error('Connexion Steam annulée.')), wait);
    function done(how, value) {
      clearTimeout(timer);
      running = null;
      srv.close();
      srv.closeIdleConnections?.();
      how(value);
    }
    running = () => done(fail, Error('Connexion Steam annulée.'));
    srv.on('error', () => done(fail, Error('Connexion Steam indisponible.')));
    srv.listen(0, '127.0.0.1', () => {
      home = 'http://127.0.0.1:' + srv.address().port + '/' + state;
      const ask = new URLSearchParams({ 'openid.ns': spec, 'openid.mode': 'checkid_setup', 'openid.return_to': home, 'openid.realm': 'http://127.0.0.1:' + srv.address().port, 'openid.identity': spec + '/identifier_select', 'openid.claimed_id': spec + '/identifier_select' });
      Promise.resolve(openExternal(login + '?' + ask)).catch(() => done(fail, Error('Connexion Steam indisponible.')));
    });
  });
}
module.exports = { steam, verify };
