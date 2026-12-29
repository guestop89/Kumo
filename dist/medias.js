'use strict';
// Fichiers joints, images, vidéos, sons et émojis de serveur dans les discussions.
const KumoMedias = (() => {
  const model = KumoMediaModel;
  const t = (text) => KumoI18n.t(text);
  // Dans l'aperçu sans serveur, seules les anciennes images intégrées restent possibles.
  const ready = !!(KumoStore.desktop || KumoStore.shared);
  const api = (action, input) => KumoStore.account(action, input);
  const base = KumoStore.desktop ? 'kumo-fichier://kumo/' : '';
  const calm = () =>
    document.body.classList.contains('opt-reducedMotion') ||
    matchMedia('(prefers-reduced-motion: reduce)').matches;
  const weight = (n) => {
    const units = { ru: ['КБ', 'МБ'], fr: ['Ko', 'Mo'] }[KumoI18n.code] || ['KB', 'MB'];
    const value = n >= 1048576 ? n / 1048576 : Math.max(0.1, n / 1024);
    return value.toLocaleString(KumoI18n.code, { maximumFractionDigits: value < 10 ? 1 : 0 }) + ' ' + units[+(n >= 1048576)];
  };

  // Adresses signées, demandées par lot pour ce qui devient visible.
  const links = new Map(),
    shown = new Map();
  let asked = null;
  function link(value, force = false) {
    const gif = typeof value === 'object',
      key = gif ? value.url : value;
    const saved = links.get(key);
    if (!force && saved && saved.until > Date.now() + 60000) return Promise.resolve(base + saved.url);
    asked ||= {
      ids: new Set(),
      gifs: new Map(),
      done: new Promise((ok) => setTimeout(ok, 30)).then(async () => {
        const { ids, gifs } = asked;
        asked = null;
        const list = [...ids],
          pictures = [...gifs.values()];
        for (let i = 0; i < Math.max(list.length, pictures.length); i += 100) {
          const found = await api('file-links', {
            ids: list.slice(i, i + 100),
            gifs: pictures.slice(i, i + 100),
          });
          for (const [k, v] of Object.entries(found || {})) links.set(k, v);
        }
      }),
    };
    if (gif) asked.gifs.set(key, { url: value.url, sig: value.sig });
    else asked.ids.add(key);
    return asked.done.then(() => {
      const found = links.get(key);
      if (!found) throw Error(t('Ce fichier n’est plus disponible.'));
      return base + found.url;
    });
  }

  // Fichiers des messages chiffrés : AES-GCM par parties numérotées. L'hôte ne reçoit
  // ni le nom, ni le type, ni la clé, qui voyagent dans la charge chiffrée du message.
  const bytes64 = (value) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
  const text64 = (bytes) => btoa(String.fromCharCode(...bytes));
  const step = (iv, index, count) => {
    const nonce = new Uint8Array(12);
    nonce.set(iv);
    new DataView(nonce.buffer).setUint32(8, index);
    return {
      name: 'AES-GCM',
      iv: nonce,
      additionalData: new TextEncoder().encode(JSON.stringify(['Kumo fichier', 1, index, count])),
    };
  };
  const PART = 2097152,
    CLEAR = PART - 16;
  async function unseal(file) {
    if (shown.has(file.id)) return shown.get(file.id);
    const task = (async () => {
      const res = await fetch(await link(file.id));
      if (!res.ok) throw Error(t('Ce fichier n’est plus disponible.'));
      const data = new Uint8Array(await res.arrayBuffer());
      const key = await crypto.subtle.importKey('raw', bytes64(file.key), 'AES-GCM', false, ['decrypt']);
      const iv = bytes64(file.iv),
        count = Math.ceil(data.length / PART),
        parts = [];
      try {
        for (let i = 0; i < count; i++)
          parts.push(await crypto.subtle.decrypt(step(iv, i, count), key, data.subarray(i * PART, (i + 1) * PART)));
      } catch {
        throw Error(t('Impossible de vérifier ce fichier.'));
      }
      // Le type est relu dans le contenu : un type annoncé ne suffit pas à l'afficher.
      const type = model.sniff(new Uint8Array(parts[0]).subarray(0, 4096))?.type || 'application/octet-stream';
      return URL.createObjectURL(new Blob(parts, { type }));
    })();
    shown.set(file.id, task);
    task.catch(() => shown.delete(file.id));
    return task;
  }
  function forget() {
    for (const [id, task] of shown) {
      Promise.resolve(task).then(URL.revokeObjectURL, () => {});
      shown.delete(id);
    }
  }
  const lock = cryptoDM.lock;
  cryptoDM.lock = () => {
    forget();
    return lock();
  };
  const source = (file, force) =>
    shown.has(file.id) ? Promise.resolve(shown.get(file.id)) : file.sealed ? unseal(file) : link(file.id, force);

  // Envois. Le transfert commence dès l'ajout et le message part quand il est terminé.
  let tray = [];
  const waitingLine = [];
  let active = 0;
  const pictures = /^image\/(?:png|jpeg|gif|webp|avif)$/;
  function progress(item) {
    const value = Math.round(item.progress * 100);
    for (const el of document.querySelectorAll('[data-up="' + item.key + '"]')) {
      el.value = value;
      el.textContent = value + ' %';
    }
  }
  function changed(item) {
    if (tray.includes(item)) drawComposer();
    const message = outbox.find((m) => m.uploads?.includes(item));
    if (message) {
      if (message.channel === cid) drawMessages(atEnd());
      setTimeout(deliver, 0);
    }
  }
  async function measure(item) {
    try {
      if (item.kind === 'image') {
        const bmp = await createImageBitmap(item.file);
        Object.assign(item, { w: bmp.width, h: bmp.height });
        bmp.close();
      } else if (item.kind === 'video') {
        const video = document.createElement('video');
        video.preload = 'metadata';
        video.muted = true;
        await new Promise((ok, fail) => {
          video.onloadedmetadata = ok;
          video.onerror = fail;
          setTimeout(fail, 4000);
          video.src = item.preview;
        });
        Object.assign(item, { w: video.videoWidth, h: video.videoHeight });
        video.removeAttribute('src');
        video.load();
      }
    } catch {}
  }
  const cancelled = () => Object.assign(Error('annulé'), { cancelled: true });
  async function transfer(item) {
    const check = () => {
      if (item.cancelled) throw cancelled();
    };
    const { file } = item;
    await measure(item);
    check();
    const size = item.sealed ? CLEAR : PART,
      count = Math.ceil(file.size / size);
    let key, iv, secret;
    if (item.sealed) {
      secret = crypto.getRandomValues(new Uint8Array(32));
      iv = crypto.getRandomValues(new Uint8Array(8));
      key = await crypto.subtle.importKey('raw', secret, 'AES-GCM', false, ['encrypt']);
    }
    const opened = await api('file-open', {
      size: file.size + (item.sealed ? 16 * count : 0),
      ...(item.sealed ? { sealed: true } : { name: item.name }),
      ...(item.server ? { server: item.server, kind: item.use } : { channel: item.channel }),
    });
    item.id = opened.id;
    for (let i = 0; i < count; i++) {
      check();
      let data = new Uint8Array(await file.slice(i * size, (i + 1) * size).arrayBuffer());
      if (key) data = new Uint8Array(await crypto.subtle.encrypt(step(iv, i, count), key, data));
      for (let attempt = 0; ; attempt++) {
        try {
          await KumoStore.part(item.id, i * PART, data, item.abort.signal);
          break;
        } catch (error) {
          check();
          if (!error.network || attempt >= 3) throw error;
          await new Promise((ok) => setTimeout(ok, 700 * 2 ** attempt));
        }
      }
      item.progress = (i + 1) / count;
      progress(item);
    }
    check();
    const meta = await api('file-close', { id: item.id, w: item.w, h: item.h });
    item.meta = item.sealed
      ? {
          id: item.id,
          name: item.name,
          type: item.type,
          size: file.size,
          ...(item.w && item.h ? { w: item.w, h: item.h } : {}),
          ...(item.animated ? { animated: true } : {}),
          key: text64(secret),
          iv: text64(iv),
        }
      : meta;
    // L'aperçu local sert ensuite dans la discussion : l'image ne clignote pas.
    if (item.preview) shown.set(item.id, item.preview);
  }
  function pump() {
    while (active < 2 && waitingLine.length) {
      const item = waitingLine.shift();
      if (item.cancelled) continue;
      active++;
      item.abort = new AbortController();
      item.task(
        transfer(item).then(
          () => (item.state = 'done'),
          (error) => {
            if (item.id) api('file-cancel', { id: item.id }).catch(() => {});
            item.id = null;
            if (error.cancelled || item.cancelled) return;
            item.state = 'error';
            item.error = error.message;
            if (tray.includes(item)) notify(item.name + ' · ' + KumoI18n.message(error.message), 6000);
          },
        ),
      );
      item.done.finally(() => {
        active--;
        changed(item);
        pump();
      });
    }
  }
  function start(item) {
    item.state = 'up';
    item.progress = 0;
    delete item.error;
    item.done = new Promise((ok) => (item.task = ok));
    waitingLine.push(item);
    pump();
    return item;
  }
  async function prepare(file, options) {
    const head = new Uint8Array(await file.slice(0, 65536).arrayBuffer());
    const seen = model.sniff(head);
    const type = seen?.type || 'application/octet-stream';
    return {
      key: KumoStore.uuid(),
      file,
      name: model.fileName(file.name),
      size: file.size,
      type,
      kind: model.kindOf(type),
      animated: !!seen?.animated,
      preview: seen ? URL.createObjectURL(file) : '',
      ...options,
    };
  }
  const drop = (item) => {
    item.cancelled = true;
    item.abort?.abort();
    if (item.state === 'done' && item.id) {
      shown.delete(item.id);
      api('file-cancel', { id: item.id }).catch(() => {});
    }
    if (item.preview) URL.revokeObjectURL(item.preview);
  };
  // Renvoie faux si l'ancien envoi d'image intégrée doit prendre le relais.
  function attach(list) {
    if (!ready) return false;
    const files = [...(list || [])];
    if (!files.length || editId || home()) return true;
    if (!KumoSpaces.allowed('attach')) {
      notify(t('Tu ne peux pas joindre de fichier ici.'));
      return true;
    }
    const mode = sid ? null : cryptoDM.status(cid);
    if (mode && !mode.ready) {
      privateSettings(cid);
      return true;
    }
    const room = cid,
      token = selectingImage;
    (async () => {
      for (const file of files) {
        let item;
        try {
          if (!file.size) throw Error();
          item = await prepare(file, { channel: room, sealed: !!mode && !mode.plain });
        } catch {
          notify(t('Ce fichier est vide ou illisible.'));
          continue;
        }
        if (room !== cid || token !== selectingImage) return drop(item);
        if (tray.length >= model.limits.files) {
          drop(item);
          notify(t('Limite de 10 fichiers par message.'));
          break;
        }
        const end = atEnd();
        tray.push(start(item));
        drawComposer();
        if (end) toEnd();
      }
      draft.focus();
    })();
    return true;
  }
  // Message vocal : part seul et tout de suite. Le texte commencé et les fichiers prêts restent en place.
  async function vocal(file) {
    const mode = sid ? null : cryptoDM.status(cid),
      room = cid;
    const item = await prepare(file, { channel: room, sealed: !!mode && !mode.plain });
    if (room !== cid || item.kind !== 'audio') return drop(item);
    const kept = tray,
      text = draft.value,
      reply = replyId;
    tray = [start(item)];
    draft.value = '';
    send({ preventDefault() {} });
    tray = kept;
    draft.value = text;
    if (text) drafts[profileKey(cid)] = text;
    if (reply) replyId = null;
    drawComposer();
  }
  function take() {
    const items = tray;
    tray = [];
    return items.length ? items : undefined;
  }
  function clear() {
    for (const item of take() || []) drop(item);
  }
  const uploaded = (m) => !m.uploads || m.uploads.every((item) => item.state !== 'up');
  function bind(m) {
    if (!m.uploads) return;
    const failed = m.uploads.find((item) => item.state === 'error');
    if (failed) throw Error(failed.name + ' · ' + KumoI18n.message(failed.error));
    m.op.files = m.uploads.map((item) => item.meta);
  }
  function resume(m) {
    for (const item of m.uploads || []) if (item.state === 'error') start(item);
  }
  const abandon = (m) => (m.uploads || []).forEach(drop);

  // Émojis de serveur écrits :nom: dans le texte.
  let context = null;
  const chosen = new Map();
  const spaces = () => {
    const list = data.servers.filter((s) => !KumoGroups.isGroup(s) && s.members.includes(who));
    return [...list.filter((s) => s.id === sid), ...list.filter((s) => s.id !== sid)];
  };
  const custom = (kind) =>
    spaces()
      .map((s) => [s, (s.emojis || []).filter((e) => e.kind === kind)])
      .filter(([, list]) => list.length);
  const word = /:([\p{L}\p{N}_]{2,32}):/gu;
  function names(text) {
    const emojis = {};
    let count = 0;
    for (const [, name] of text.matchAll(word)) {
      if (emojis[name] || count >= model.limits.used) continue;
      const all = custom('emoji').flatMap(([, list]) => list);
      const hit = all.find((e) => e.id === chosen.get(name) && e.name === name) || all.find((e) => e.name === name);
      if (!hit) continue;
      emojis[name] = hit.id;
      count++;
    }
    return count ? { emojis } : {};
  }
  const emojiImage = (id, name) =>
    `<img class="mz-emoji" data-emoji-id="${id}" alt=":${esc(name)}:" title=":${esc(name)}:" draggable="false">`;
  function resolveEmoji(name) {
    if (context?.emojis && Object.hasOwn(context.emojis, name)) return context.emojis[name];
    const space = data.servers.find((s) => s.channels.some((c) => c.id === context?.channel));
    return space?.emojis?.find((e) => e.kind === 'emoji' && e.name === name)?.id;
  }
  // Même contrat que KumoMarkdown.inline : { length, html, plain } ou null.
  function inline({ text, index }) {
    if (text[index] !== ':') return null;
    const match = /^:([\p{L}\p{N}_]{2,32}):/u.exec(text.slice(index, index + 80));
    const id = match && resolveEmoji(match[1]);
    return id && model.fileId.test(id) ? { length: match[0].length, html: emojiImage(id, match[1]), plain: match[0] } : null;
  }
  if (typeof KumoMarkdown !== 'undefined') KumoMarkdown.inline?.push(inline);
  function text(value) {
    let out = '',
      from = 0;
    for (let i = value.indexOf(':'); i >= 0; i = value.indexOf(':', i)) {
      const hit = inline({ text: value, index: i });
      if (!hit) {
        i++;
        continue;
      }
      out += esc(value.slice(from, i)) + hit.html;
      i += hit.length;
      from = i;
    }
    return out + esc(value.slice(from));
  }
  function enter(m) {
    context = m;
    return '';
  }
  function reaction(key) {
    const match = model.reactionKey.exec(key);
    return match ? emojiImage(match[2], match[1]) : esc(key);
  }
  const jumbo = (m) => {
    if (!m.emojis || !m.text) return '';
    const rest = m.text.replace(word, (all, name) => (Object.hasOwn(m.emojis, name) ? '' : all));
    return !rest.trim() && m.text.length < 200 ? 'mz-jumbo' : '';
  };

  // Rendu d'un message.
  const has = (m) => !!(m?.files?.length || m?.gif || m?.sticker || m?.uploads?.length);
  function label(m) {
    if (!m) return '';
    if (m.gif) return 'GIF';
    if (m.sticker) return t('Sticker') + ' :' + m.sticker.name + ':';
    const list = m.files?.length ? m.files : m.uploads || [];
    return list.map((f) => KumoVocal.label(f.name) || t('Fichier')).join(', ');
  }
  const tool = (action, glyph, title, extra = '') =>
    `<button type="button" class="icon ${action === 'download' ? 'mz-down' : ''}" data-media="${action}" ${extra} title="${esc(title)}" aria-label="${esc(title)}">${icon(glyph, 18)}</button>`;
  const ratio = (f) => (f.w && f.h ? `style="--w:${f.w};--h:${f.h}"` : '');
  const kind = (f) => model.kindOf(f.type);
  function bar(item) {
    return item?.state === 'up'
      ? `<progress data-up="${item.key}" max="100" value="${Math.round(item.progress * 100)}" aria-label="${esc(t('Envoi de') + ' ' + item.name)}"></progress>${tool('cancel', 'X', t('Annuler l’envoi'), `data-key="${item.key}"`)}`
      : '';
  }
  function picture(m, i, { src = '', attrs = '', name, art = false, item, size = '' }) {
    return `<figure class="mz-pic ${art ? 'mz-art' : ''}" ${size}>
      <button type="button" class="picture ${art ? 'art' : ''}" data-act="image" data-id="${m.id}" data-index="${i}" aria-label="${esc(t('Agrandir l’image') + (name ? ' · ' + name : ''))}"><img alt="${esc(name)}" ${src ? 'src="' + esc(src) + '"' : ''} ${attrs}></button>
      ${m.local ? bar(item) : tool('download', 'Download', t('Télécharger'), `data-index="${i}"`)}</figure>`;
  }
  const glyph = (name) =>
    ({ zip: 'Archive', rar: 'Archive', '7z': 'Archive', gz: 'Archive', pdf: 'BookOpen', mp3: 'Music', txt: 'MessageSquareText' })[
      name.split('.').pop().toLowerCase()
    ] || 'Paperclip';
  function card(m, f, i, item, body = '') {
    return `<div class="mz-card"><span class="mz-kind">${icon(kind(f) === 'audio' ? 'Music' : kind(f) === 'video' ? 'TvMinimalPlay' : glyph(f.name || ''), 22)}</span>
      <span class="mz-name"><strong class="cut" title="${esc(KumoVocal.label(f.name))}">${esc(KumoVocal.label(f.name))}</strong><small>${weight(f.size)}</small></span>
      ${m.local ? bar(item) : tool('download', 'Download', t('Télécharger') + ' · ' + f.name, `data-index="${i}"`)}${body}</div>`;
  }
  function render(m) {
    const show = data.settings.showPictures;
    const veil = (name, i) =>
      `<button class="secondary compact mz-veil" data-act="image" data-id="${m.id}" data-index="${i}">${icon('Image', 16)}${esc(name || t('Afficher l’image'))}</button>`;
    if (m.image)
      return show
        ? '<div class="mz-files" translate="no">' + picture(m, 0, { src: m.image.url, name: m.image.name, art: m.image.url.startsWith('assets/') }) + '</div>'
        : veil(m.image.name, 0);
    if (m.gif)
      return show
        ? `<div class="mz-files mz-gif" translate="no">${picture(m, 0, { attrs: 'data-gif', name: m.gif.title || 'GIF', size: ratio(m.gif) })}<small>${m.gif.provider === 'giphy' ? 'Powered By GIPHY' : 'Powered by KLIPY'}</small></div>`
        : veil('GIF', 0);
    if (m.sticker)
      return `<div class="mz-sticker"><img data-emoji-id="${m.sticker.id}" alt="${esc(t('Sticker') + ' :' + m.sticker.name + ':')}" title=":${esc(m.sticker.name)}:"></div>`;
    const files = m.local ? (m.uploads || []).map((u) => ({ ...u, item: u })) : m.files || [];
    if (!files.length) return '';
    const cells = files.map((f, i) => ({ f, i }));
    const images = cells.filter(({ f }) => kind(f) === 'image'),
      others = cells.filter(({ f }) => kind(f) !== 'image');
    let html = '';
    if (images.length)
      html += show
        ? `<div class="mz-grid" data-count="${Math.min(images.length, 4)}">${images
            .map(({ f, i }) =>
              picture(m, i, {
                src: m.local ? f.preview : '',
                attrs: m.local ? '' : 'data-file="' + i + '"',
                name: f.name,
                item: f.item,
                size: ratio(f),
              }),
            )
            .join('')}</div>`
        : images.map(({ f, i }) => veil(f.name, i)).join('');
    for (const { f, i } of others) {
      const type = kind(f);
      if (type === 'audio' && !m.local && KumoVocal.read(f.name)) html += KumoVocal.card(f, i);
      else if (m.local || type === 'file') html += card(m, f, i, f.item);
      // Une vidéo chiffrée se déchiffre en entier : elle attend une demande.
      else if (type === 'video')
        html += `<div class="mz-video" ${ratio(f)}>${f.sealed ? `<button type="button" class="mz-play" data-media="play" data-index="${i}" aria-label="${esc(t('Lire la vidéo') + ' · ' + f.name)}">${icon('TvMinimalPlay', 40)}<span>${weight(f.size)}</span></button>` : `<video controls playsinline preload="metadata" data-file="${i}" aria-label="${esc(f.name)}"></video>`}</div>${card(m, f, i)}`;
      else
        html += card(
          m,
          f,
          i,
          null,
          KumoVocal.card(f, i),
        );
    }
    return '<div class="mz-files" translate="no">' + html + '</div>';
  }
  function strip() {
    return tray.length
      ? `<div class="mz-tray scroll" role="list" aria-label="${esc(t('Fichiers à envoyer'))}" translate="no">${tray
          .map(
            (f) => `<div class="mz-chip ${f.state}" role="listitem">
        ${f.kind === 'image' ? '<img alt="" src="' + f.preview + '">' : '<span class="mz-kind">' + icon(f.kind === 'audio' ? 'Music' : f.kind === 'video' ? 'TvMinimalPlay' : glyph(f.name), 20) + '</span>'}
        <span class="mz-name"><span class="cut" title="${esc(f.name)}">${esc(f.name)}</span><small>${f.state === 'error' ? esc(t('Échec de l’envoi')) : weight(f.size)}</small></span>
        ${f.state === 'error' ? tool('retry', 'RotateCw', t('Réessayer'), `data-key="${f.key}"`) : ''}
        ${tool('remove', 'X', t('Retirer') + ' · ' + f.name, `data-key="${f.key}"`)}
        ${f.state === 'up' ? `<progress data-up="${f.key}" max="100" value="${Math.round(f.progress * 100)}" aria-label="${esc(t('Envoi de') + ' ' + f.name)}"></progress>` : ''}</div>`,
          )
          .join('')}</div>`
      : '';
  }

  // Chargement de ce qui approche de l'écran.
  const messageOf = (el) => {
    const id = el.closest('[data-mid]')?.dataset.mid;
    return id && (findMsg(id) || outbox.find((m) => m.id === id));
  };
  // Animations réduites : seule la première image est dessinée.
  async function still(img, url) {
    const blob = await (await fetch(url)).blob();
    const bmp = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = bmp.width;
    canvas.height = bmp.height;
    canvas.getContext('2d').drawImage(bmp, 0, 0);
    bmp.close();
    img.src = canvas.toDataURL();
    img.classList.add('mz-still');
  }
  async function load(el) {
    if (!data || !el.isConnected) return;
    const m = el.kumoMedia ? null : messageOf(el);
    let get,
      moving = false;
    if (el.kumoMedia) {
      get = (force) => link(el.kumoMedia, force);
      moving = true;
    } else if (el.dataset.emojiId) {
      get = (force) => link(el.dataset.emojiId, force);
      moving = data.servers.some((s) => s.emojis?.some((e) => e.id === el.dataset.emojiId && !e.animated)) === false;
    } else if (el.hasAttribute('data-gif') && m?.gif) {
      get = (force) => link(m.gif, force);
      moving = true;
    } else if (el.dataset.file && m?.files) {
      const f = m.files[Number(el.dataset.file)];
      if (!f) return;
      get = (force) => source(f, force);
      moving = !!f.animated;
    } else return;
    const fail = () => {
      if (el.matches('.mz-emoji')) el.replaceWith(el.alt);
      else {
        el.classList.add('mz-lost');
        if (el.tagName === 'IMG') el.alt = t('Image indisponible');
      }
    };
    const put = async (force) => {
      const url = await get(force);
      if (el.tagName === 'IMG' && moving && calm()) await still(el, url);
      else el.src = url;
    };
    let again = false;
    el.addEventListener('error', () => {
      if (again || !el.src) return fail();
      again = true;
      const time = el.currentTime;
      // L'adresse a pu expirer pendant une longue lecture.
      put(true).then(() => {
        if (time) el.currentTime = time;
      }, fail);
    });
    put(false).catch(fail);
  }
  const near = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries)
        if (isIntersecting) {
          near.unobserve(target);
          load(target);
        }
    },
    { rootMargin: '500px' },
  );
  const wanted = 'img[data-file],img[data-gif],img[data-emoji-id],video[data-file],audio[data-file]';
  new MutationObserver((changes) => {
    for (const { addedNodes } of changes)
      for (const node of addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        if (node.matches(wanted)) near.observe(node);
        for (const el of node.querySelectorAll(wanted)) near.observe(el);
      }
  }).observe(document.body, { childList: true, subtree: true });

  async function save(value) {
    const { name } = value;
    try {
      let href, temporary;
      if (value.data) href = value.data;
      else {
        const url = value.gif ? await link(value.gif) : await source(value.file, true);
        if (KumoStore.desktop && !url.startsWith('blob:')) {
          const res = await fetch(url);
          if (!res.ok) throw Error(t('Ce fichier n’est plus disponible.'));
          href = temporary = URL.createObjectURL(new Blob([await res.arrayBuffer()]));
        } else href = url.startsWith('blob:') ? url : url + '&t=1';
      }
      const a = document.createElement('a');
      a.href = href;
      a.download = name;
      document.body.append(a);
      a.click();
      a.remove();
      if (temporary) setTimeout(() => URL.revokeObjectURL(temporary), 60000);
    } catch (error) {
      notify(error.message || t('Téléchargement impossible.'));
    }
  }
  function target(m, i) {
    if (m?.image) return { data: m.image.url, name: m.image.url.startsWith('assets/') ? 'coucher-de-soleil.webp' : m.image.name || 'image' };
    if (m?.gif) return { gif: m.gif, name: (model.fileName(m.gif.title || 'kumo') + '.' + (/\.(webp|gif)(?:$|\?)/i.exec(m.gif.url)?.[1] || 'gif')).toLowerCase() };
    const file = m?.files?.[i];
    return file ? { file, name: file.name } : null;
  }

  // Visionneuse : images de la discussion, flèches, agrandissement, téléchargement.
  const viewer = document.createElement('dialog');
  viewer.id = 'media-viewer';
  document.body.append(viewer);
  let zoom = null;
  let album = [],
    position = 0,
    turn = 0;
  function view(id, index = 0) {
    album = msgs().flatMap((m) =>
      m.image || m.gif
        ? [{ m, i: 0 }]
        : (m.files || []).map((f, i) => ({ m, i, f })).filter(({ f }) => kind(f) === 'image'),
    );
    position = album.findIndex((x) => x.m.id === id && x.i === index);
    if (position < 0) {
      const m = findMsg(id);
      if (!m) return;
      album = [{ m, i: index }];
      position = 0;
    }
    viewer.setAttribute('aria-label', t('Image'));
    if (!viewer.open) viewer.showModal();
    page();
  }
  async function page() {
    const { m, i } = album[position],
      item = target(m, i),
      now = ++turn;
    const author = person(m.author);
    viewer.innerHTML = `<header><span class="mz-name"><strong class="cut">${esc(item.name)}</strong><small class="cut">${esc(author?.name || '')} · ${dateLabel(m.time)} ${clock(m.time)}${album.length > 1 ? ' · ' + (position + 1) + ' / ' + album.length : ''}</small></span>
      <button type="button" class="primary compact" data-media="save">${icon('Download', 17)}${esc(t('Télécharger'))}</button>${tool('shut', 'X', t('Fermer'))}</header>
      <div class="mz-stage"><button type="button" class="mz-zoom" data-media="zoom" aria-label="${esc(t('Agrandir ou réduire'))}"><img alt="${esc(item.name)}" draggable="false"></button></div>
      <div class="zo-barre" role="group" aria-label="${esc(t('Zoom'))}">${tool('zoom-moins', 'Minus', t('Réduire'))}<output>100 %</output>${tool('zoom-plus', 'Plus', t('Agrandir'))}${tool('zoom-un', 'Expand', t('Taille d’origine'))}</div>
      ${album.length > 1 ? tool('prev', 'ChevronRight', t('Image précédente'), position ? '' : 'disabled') + tool('next', 'ChevronRight', t('Image suivante'), position < album.length - 1 ? '' : 'disabled') : ''}`;
    viewer.querySelector('[data-media=zoom]').focus({ preventScroll: true });
    const img = viewer.querySelector('.mz-stage img');
    zoom = KumoZoom.attach(viewer.querySelector('.mz-stage'), viewer.querySelector('.mz-zoom'), { change: (s) => (viewer.querySelector('.zo-barre output').textContent = Math.round(s * 100) + ' %') });
    try {
      const url = item.data || (item.gif ? await link(item.gif) : await source(item.file));
      if (now === turn) img.src = url;
    } catch (error) {
      if (now === turn) viewer.querySelector('.mz-stage').textContent = KumoI18n.message(error.message);
    }
  }
  function move(delta) {
    if (!album[position + delta]) return;
    position += delta;
    page();
  }
  viewer.addEventListener('close', () => {
    turn++;
    viewer.replaceChildren();
  });
  viewer.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') move(-1);
    else if (e.key === 'ArrowRight') move(1);
    else if (e.key === '+' || e.key === '=') zoom?.by(1.4);
    else if (e.key === '-') zoom?.by(1 / 1.4);
    else if (e.key === '0') zoom?.reset();
    else return;
    e.preventDefault();
  });
  let swipe = null;
  viewer.addEventListener('touchstart', (e) => (swipe = e.touches.length === 1 ? e.touches[0].clientX : null), { passive: true });
  viewer.addEventListener('touchend', (e) => {
    const dx = swipe === null || zoom?.scale > 1 ? 0 : e.changedTouches[0].clientX - swipe;
    if (Math.abs(dx) > 60) move(dx > 0 ? -1 : 1);
  });

  const byKey = (key) => tray.find((f) => f.key === key) || outbox.flatMap((m) => m.uploads || []).find((f) => f.key === key);
  document.addEventListener('click', async (e) => {
    if (e.target.matches?.('.mz-stage')) return viewer.close();
    const el = e.target.closest?.('[data-media]');
    if (!el) return;
    const { media, key, index } = el.dataset;
    const item = key && byKey(key);
    if (media === 'download') await save(target(messageOf(el), Number(index)));
    else if (media === 'save') await save(target(album[position].m, album[position].i));
    else if (media === 'shut') viewer.close();
    else if (media === 'prev') move(-1);
    else if (media === 'next') move(1);
    // Au clavier, Entrée agrandit ; à la souris, c'est le double-clic, à l'endroit visé.
    else if (media === 'zoom') { if (!e.detail) zoom?.scale > 1 ? zoom.reset() : zoom?.by(2.5); }
    else if (media === 'zoom-plus') zoom?.by(1.5);
    else if (media === 'zoom-moins') zoom?.by(1 / 1.5);
    else if (media === 'zoom-un') zoom?.reset();
    else if (media === 'retry' && item) {
      start(item);
      drawComposer();
    } else if (media === 'remove' && item) {
      tray = tray.filter((f) => f !== item);
      drop(item);
      drawComposer();
      draft.focus();
    } else if (media === 'cancel' && item) {
      const m = outbox.find((x) => x.uploads?.includes(item));
      drop(item);
      if (!m) return;
      m.uploads = m.uploads.filter((f) => f !== item);
      if (!m.uploads.length) delete m.uploads;
      if (!m.uploads && !m.text) outbox.splice(outbox.indexOf(m), 1);
      drawMessages(atEnd());
      setTimeout(deliver, 0);
    } else if (media === 'play') {
      const m = messageOf(el),
        f = m?.files?.[Number(index)];
      if (!f) return;
      el.disabled = true;
      el.classList.add('busy');
      try {
        const player = document.createElement(kind(f));
        player.controls = true;
        player.setAttribute('aria-label', f.name);
        player.src = await source(f);
        el.replaceWith(player);
        player.play().catch(() => {});
      } catch (error) {
        el.disabled = false;
        el.classList.remove('busy');
        notify(error.message);
      }
    }
  });

  // Glisser-déposer : une zone visible, et jamais de navigation hors de Kumo.
  const zone = document.createElement('div');
  zone.id = 'media-drop';
  zone.hidden = true;
  document.body.append(zone);
  let leaving;
  const carries = (e) => e.dataTransfer?.types.includes('Files');
  document.addEventListener('dragover', (e) => {
    if (!carries(e)) return;
    e.preventDefault();
    clearTimeout(leaving);
    leaving = setTimeout(() => (zone.hidden = true), 250);
    const open = data && !home() && !editId && !document.querySelector('dialog[open]') && e.target.closest?.('#chat');
    e.dataTransfer.dropEffect = open ? 'copy' : 'none';
    if (open && zone.hidden) {
      zone.innerHTML = '<div><img src="assets/kumo.svg" alt="" width="64" height="64"><strong>' + esc(t('Dépose tes fichiers ici')) + '</strong></div>';
      const r = $('#chat').getBoundingClientRect();
      Object.assign(zone.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
      zone.hidden = false;
    }
  });
  document.addEventListener('drop', (e) => {
    zone.hidden = true;
    if (carries(e)) e.preventDefault();
  });
  if (ready) {
    const input = $('#file');
    input.removeAttribute('accept');
    input.multiple = true;
    const plus = $('.attach');
    plus.title = 'Joindre des fichiers';
    plus.setAttribute('aria-label', 'Joindre des fichiers');
  }
  document.addEventListener('change', (e) => {
    if (e.target.matches('[data-alpha-locale]') && data && !home()) setTimeout(() => drawMessages(atEnd()), 0);
  });

  // Envoi direct d'un GIF ou d'un sticker. En message chiffré, il devient un fichier chiffré :
  // l'hôte ne sait pas ce qui a été envoyé.
  async function quick(extra) {
    if (editId) return false;
    const mode = sid ? null : cryptoDM.status(cid);
    if (mode && !mode.ready) {
      privateSettings(cid);
      return false;
    }
    const room = cid,
      reply = replyId;
    let uploads;
    if (mode && !mode.plain) {
      try {
        const url = await link(extra.gif || extra.sticker.id);
        const res = await fetch(url);
        if (!res.ok) throw Error(t('Ce fichier n’est plus disponible.'));
        const blob = await res.blob();
        const name = (extra.gif ? extra.gif.title || 'gif' : extra.sticker.name) + '.' + (blob.type.split('/')[1] || 'gif');
        uploads = [start(await prepare(new File([blob], name), { channel: room, sealed: true }))];
      } catch (error) {
        notify(error.message);
        return false;
      }
      if (room !== cid) {
        uploads.forEach(drop);
        return false;
      }
    }
    outbox.push({
      id: 'local-' + KumoStore.uuid(),
      local: true,
      op: { type: 'post', text: '', channel: room, reply, ...plainMode(), ...(uploads ? {} : extra) },
      author: who,
      channel: room,
      text: '',
      reply,
      time: Date.now(),
      reactions: {},
      ...(uploads ? { uploads } : extra),
    });
    replyId = null;
    markRead(room);
    drawComposer();
    drawMessages(true);
    deliver();
    return true;
  }

  // Émojis et stickers d'un serveur.
  async function shrink(file, use) {
    const seen = model.sniff(new Uint8Array(await file.slice(0, 65536).arrayBuffer()));
    if (!/^image\/(png|webp|gif|jpeg)$/.test(seen?.type || '')) throw Error(t('Choisis une image PNG, WebP ou GIF.'));
    const max = use === 'emoji' ? 128 : 320;
    if (seen.animated || (seen.type !== 'image/jpeg' && Math.max(seen.w, seen.h) <= max)) return file;
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bmp.width * k));
    canvas.height = Math.max(1, Math.round(bmp.height * k));
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/webp', 0.92));
    return new File([blob], file.name.replace(/\.[^.]*$/, '') + '.webp', { type: blob.type });
  }
  const mayManage = (s) => !!s && !KumoGroups.isGroup(s) && KumoSpacesModel.can(s, who, 'emoji');
  function manage(id, use = 'emoji') {
    const s = data.servers.find((x) => x.id === id);
    if (!s) return;
    const admin = mayManage(s);
    const list = (s.emojis || []).filter((e) => e.kind === use);
    const max = model.limits[use];
    modal(
      t('Émojis et stickers'),
      `<div class="mz-manage" translate="no" data-use="${use}">
      <div class="mz-tabs" role="tablist">${[
        ['emoji', 'Émojis'],
        ['sticker', 'Stickers'],
      ]
        .map(([key, name]) => `<button type="button" role="tab" data-use="${key}" aria-selected="${key === use}">${esc(t(name))}</button>`)
        .join('')}</div>
      <p class="hint">${esc(t(use === 'emoji' ? 'PNG, WebP ou GIF de 512 Ko maximum. Écris :nom: dans un message.' : 'PNG, WebP ou GIF de 1 Mo maximum.'))}</p>
      <div class="mz-rows">${
        list
          .map(
            (e) => `<div class="mz-row" data-id="${e.id}"><img data-emoji-id="${e.id}" alt="">
          <input type="text" value="${esc(e.name)}" maxlength="32" spellcheck="false" autocapitalize="off" aria-label="${esc(t('Nom') + ' · ' + e.name)}" ${admin ? '' : 'readonly'}>
          ${admin ? `<button type="button" class="icon danger" data-delete title="${esc(t('Supprimer'))}" aria-label="${esc(t('Supprimer') + ' · ' + e.name)}">${icon('Trash2', 18)}</button>` : ''}</div>`,
          )
          .join('') || '<div class="mz-none"><img src="assets/kumo.svg" alt="" width="56" height="56"><p>' + esc(t(use === 'emoji' ? 'Aucun émoji pour le moment.' : 'Aucun sticker pour le moment.')) + '</p></div>'
      }</div>
      <p id="form-error" role="alert"></p>
      ${admin && ready ? `<input type="file" accept="image/png,image/webp,image/gif,image/jpeg" hidden multiple><button type="button" class="primary wide" data-add ${list.length >= max ? 'disabled' : ''}>${icon('Plus', 18)}${esc(t(use === 'emoji' ? 'Ajouter un émoji' : 'Ajouter un sticker'))}<small>${list.length} / ${max}</small></button>` : ''}</div>`,
      'mz-window',
    );
    document.activeElement?.blur?.();
    const root = dialog.querySelector('.mz-manage');
    const error = (message) => {
      if (root.isConnected) root.querySelector('#form-error').textContent = KumoI18n.message(message);
    };
    const again = () => {
      if (root.isConnected && dialog.open) manage(id, use);
    };
    const input = root.querySelector('input[type=file]');
    root.addEventListener('click', async (e) => {
      const el = e.target.closest('button');
      if (!el) return;
      if (el.dataset.use) return manage(id, el.dataset.use);
      if (el.hasAttribute('data-add')) return input.click();
      if (el.hasAttribute('data-delete')) {
        // Deux appuis : pas de fenêtre de plus, pas de suppression accidentelle.
        if (!el.classList.contains('sure')) {
          el.classList.add('sure');
          el.textContent = t('Supprimer');
          setTimeout(() => {
            if (!el.isConnected) return;
            el.classList.remove('sure');
            el.innerHTML = icon('Trash2', 18);
          }, 4000);
          return;
        }
        el.disabled = true;
        if (await commit({ type: 'emoji-delete', server: id, id: el.closest('.mz-row').dataset.id })) again();
        else el.disabled = false;
      }
    });
    root.addEventListener('change', async (e) => {
      if (e.target === input) {
        const files = [...input.files];
        input.value = '';
        const add = root.querySelector('[data-add]');
        add.disabled = true;
        try {
          for (const file of files) {
            const image = await shrink(file, use);
            const taken = new Set((data.servers.find((x) => x.id === id)?.emojis || []).filter((x) => x.kind === use).map((x) => x.name.toLowerCase()));
            let name = file.name
              .replace(/\.[^.]*$/, '')
              .normalize('NFKC')
              .replace(/[^\p{L}\p{N}_]+/gu, '_')
              .replace(/^_+|_+$/g, '')
              .slice(0, 28);
            if (!model.emojiName.test(name)) name = use + '_' + (taken.size + 1);
            const stem = name;
            for (let n = 2; taken.has(name.toLowerCase()); n++) name = stem + '_' + n;
            const item = start(await prepare(image, { server: id, use }));
            await item.done;
            if (item.state !== 'done') throw Error(item.error || 'Échec de l’envoi');
            const { meta } = item;
            const next = await KumoStore.state(who, { type: 'emoji-add', server: id, kind: use, name, file: { id: meta.id } });
            if (next.revision >= data.revision) data = next;
          }
          again();
        } catch (problem) {
          error(problem.message);
          if (add.isConnected) add.disabled = false;
        }
        return;
      }
      const row = e.target.closest('.mz-row');
      if (row && (await commit({ type: 'emoji-rename', server: id, id: row.dataset.id, name: e.target.value }))) {
        error('');
        notify(t('Nom enregistré.'));
      }
    });
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.closest('.mz-row input')) e.target.blur();
    });
  }
  return {
    ready,
    api,
    link,
    calm,
    attach,
    vocal,
    source,
    take,
    clear,
    uploaded,
    bind,
    resume,
    abandon,
    count: () => tray.length,
    tray: strip,
    names,
    custom,
    chosen,
    inline,
    text,
    enter,
    reaction,
    jumbo,
    has,
    label,
    render,
    view,
    quick,
    manage,
    mayManage,
    spaces,
  };
})();
