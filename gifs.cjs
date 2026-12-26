'use strict';
// Relais de recherche de GIF. La clé reste sur le serveur et le fournisseur ne voit
// ni l'adresse IP ni l'identité des membres. Seuls des hôtes connus sont joignables.
const { createHmac, timingSafeEqual } = require('node:crypto');
const { sniff } = require('./dist/medias-model.js');
const PAGE = 24,
  JSON_MAX = 2 * 1024 * 1024,
  MEDIA_MAX = 10 * 1024 * 1024;
const providers = {
  klipy: {
    label: 'KLIPY',
    credit: 'Powered by KLIPY',
    placeholder: 'Search KLIPY',
    api: 'api.klipy.com',
    hosts: ['static.klipy.com', 'static1.klipy.com', 'static2.klipy.com'],
    address(key, { q, page, locale }) {
      const url = new URL('https://api.klipy.com/api/v1/' + encodeURIComponent(key) + '/gifs/' + (q ? 'search' : 'trending'));
      if (q) url.searchParams.set('q', q);
      url.searchParams.set('page', page);
      url.searchParams.set('per_page', PAGE);
      url.searchParams.set('locale', locale);
      // « high » est le filtre le plus strict de KLIPY.
      url.searchParams.set('content_filter', 'high');
      url.searchParams.set('format_filter', 'gif,webp');
      return url;
    },
    read(body) {
      const list = body?.data?.data;
      if (body?.result !== true || !Array.isArray(list)) throw Error();
      const pick = (file, sizes) => {
        for (const size of sizes)
          for (const type of ['webp', 'gif']) if (file?.[size]?.[type]?.url) return file[size][type];
      };
      return {
        next: body.data.has_next === true,
        items: list
          // Les encarts publicitaires éventuels ne sont pas des GIF.
          .filter((item) => !item.type || item.type === 'gif')
          .map((item) => ({
            title: item.title,
            small: pick(item.file || item.files, ['sm', 'xs', 'md']),
            large: pick(item.file || item.files, ['md', 'sm', 'hd']),
          })),
      };
    },
  },
  giphy: {
    label: 'GIPHY',
    credit: 'Powered By GIPHY',
    placeholder: 'Search GIPHY',
    api: 'api.giphy.com',
    hosts: ['media.giphy.com', 'i.giphy.com', ...[0, 1, 2, 3, 4].map((i) => 'media' + i + '.giphy.com')],
    address(key, { q, page, locale }) {
      const url = new URL('https://api.giphy.com/v1/gifs/' + (q ? 'search' : 'trending'));
      url.searchParams.set('api_key', key);
      if (q) {
        url.searchParams.set('q', q);
        url.searchParams.set('lang', locale.slice(0, 2));
      }
      url.searchParams.set('limit', PAGE);
      url.searchParams.set('offset', Math.min((page - 1) * PAGE, q ? 4999 : 499));
      url.searchParams.set('rating', 'g');
      return url;
    },
    read(body) {
      if (!Array.isArray(body?.data)) throw Error();
      const { offset = 0, count = 0, total_count: total = 0 } = body.pagination || {};
      const pick = (images, names) => {
        for (const name of names) {
          const file = images?.[name];
          if (file?.webp || file?.url) return { ...file, url: file.webp || file.url };
        }
      };
      return {
        next: count > 0 && offset + count < total,
        items: body.data.map((item) => ({
          title: item.title,
          small: pick(item.images, ['fixed_width', 'fixed_width_small']),
          large: pick(item.images, ['downsized', 'fixed_width', 'original']),
        })),
      };
    },
  },
};
const locales = { fr: 'fr_FR', en: 'en_US', es: 'es_ES', ru: 'ru_RU', zh: 'zh_CN', ja: 'ja_JP' };

function createGifs({ env = {}, secret, fetch = globalThis.fetch, clock = Date.now } = {}) {
  const name = String(env.KUMO_GIF_PROVIDER || 'klipy').trim().toLowerCase();
  const key = String(env.KUMO_GIF_KEY || '').trim();
  if (key && !Object.hasOwn(providers, name))
    throw Error('KUMO_GIF_PROVIDER doit valoir klipy ou giphy.');
  const provider = key ? providers[name] : null;
  const caching = env.KUMO_GIF_CACHE !== '0';
  const searches = new Map(),
    medias = new Map(),
    running = new Map(),
    rates = new Map();
  let weight = 0;
  const sign = (url) => createHmac('sha256', secret()).update('gif\n' + url).digest('base64url');
  function trusted(url, sig) {
    const a = Buffer.from(String(sig)),
      b = Buffer.from(sign(url));
    return a.length === b.length && timingSafeEqual(a, b) && allowed(url);
  }
  function allowed(value) {
    try {
      const url = new URL(value);
      return (
        url.protocol === 'https:' &&
        !url.port &&
        !url.username &&
        !url.password &&
        Object.values(providers).some((p) => p.hosts.includes(url.hostname))
      );
    } catch {
      return false;
    }
  }
  // Aucune redirection suivie, durée et taille bornées, aucun en-tête du membre transmis.
  async function download(url, max) {
    const res = await fetch(String(url), {
      redirect: 'error',
      credentials: 'omit',
      signal: AbortSignal.timeout(10000),
      headers: { Accept: '*/*', 'User-Agent': 'Kumo' },
    });
    if (!res.ok || Number(res.headers.get('content-length')) > max) {
      await res.body?.cancel().catch(() => {});
      throw Error('status');
    }
    const parts = [];
    let size = 0;
    for await (const part of res.body) {
      size += part.length;
      if (size > max) throw Error('size');
      parts.push(part);
    }
    return Buffer.concat(parts);
  }
  function once(id, run) {
    if (!running.has(id)) running.set(id, run().finally(() => running.delete(id)));
    return running.get(id);
  }
  function throttle(who) {
    const now = clock();
    for (const [id, r] of rates) if (r.until <= now) rates.delete(id);
    const rate = rates.get(who) || { until: now + 10000, count: 0 };
    rates.set(who, rate);
    if (++rate.count > 25) throw Error('Trop de recherches. Réessaie dans quelques secondes.');
  }
  const info = () =>
    provider
      ? { enabled: true, provider: name, label: provider.label, credit: provider.credit, placeholder: provider.placeholder }
      : { enabled: false };
  async function search(who, input = {}) {
    if (!provider) return info();
    const q = typeof input.q === 'string' ? input.q.replace(/[\x00-\x1f]/g, ' ').trim().slice(0, 50) : '';
    const page = Number.isInteger(input.page) && input.page >= 1 && input.page <= 20 ? input.page : 1;
    const locale = locales[input.lang] || locales.fr;
    const id = JSON.stringify([q.toLowerCase(), page, locale]);
    throttle(who);
    const saved = searches.get(id);
    if (saved && saved.until > clock()) return { ...info(), ...saved.value };
    const value = await once('s' + id, async () => {
      let result;
      try {
        const body = JSON.parse((await download(provider.address(key, { q, page, locale }), JSON_MAX)).toString('utf8'));
        result = provider.read(body);
      } catch {
        // L'adresse contient la clé : aucun détail ne remonte.
        throw Error('La recherche de GIF ne répond pas. Réessaie dans un instant.');
      }
      const card = (file, title) => ({
        provider: name,
        url: file.url,
        sig: sign(file.url),
        title: String(title || '').slice(0, 120),
        w: Number(file.width) || 200,
        h: Number(file.height) || 200,
      });
      const items = result.items
        .slice(0, 50)
        .filter((i) => i.small && i.large && allowed(i.small.url) && allowed(i.large.url))
        .map((i) => ({ ...card(i.large, i.title), preview: card(i.small, i.title) }));
      return { items, next: result.next && page < 20 };
    });
    if (caching) {
      searches.set(id, { until: clock() + 300000, value });
      if (searches.size > 200) searches.delete(searches.keys().next().value);
    }
    return { ...info(), ...value };
  }
  async function media(url) {
    if (!allowed(url)) throw Error('GIF indisponible.');
    const hit = medias.get(url);
    if (hit && hit.until > clock()) return hit;
    return once('m' + url, async () => {
      const data = await download(url, MEDIA_MAX);
      const type = sniff(data);
      if (type?.kind !== 'image') throw Error('GIF indisponible.');
      const value = { data, type: type.type, until: clock() + 600000 };
      if (caching) {
        if (medias.has(url)) weight -= medias.get(url).data.length;
        medias.set(url, value);
        weight += data.length;
        for (const [old, v] of medias) {
          if (weight <= 48 * 1024 * 1024) break;
          medias.delete(old);
          weight -= v.data.length;
        }
      }
      return value;
    });
  }
  return { info, search, media, trusted, sign };
}
module.exports = { createGifs, providers };
