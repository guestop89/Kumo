'use strict';
// Notifications du système pour les mentions et les messages privés, quand Kumo n'est pas
// au premier plan. Tout est décidé ici : le serveur ne connaît ni les réglages ni le contenu chiffré.
const KumoAlerts = (() => {
  const t = (s) => KumoI18n.t(s);
  const { fill, plain } = KumoMessages;
  const supported = () => 'Notification' in window && window.isSecureContext;
  const granted = () => supported() && Notification.permission === 'granted';
  const away = () => document.hidden || !document.hasFocus();
  let picture = '';
  // Les systèmes n'affichent pas toujours un SVG : la mascotte est convertie une fois en PNG.
  async function icon() {
    if (picture) return;
    try {
      const img = new Image();
      img.src = 'assets/kumo.svg';
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 128;
      canvas.getContext('2d').drawImage(img, 0, 0, 128, 128);
      picture = canvas.toDataURL('image/png');
    } catch {}
  }
  // Messages encore inconnus de ce client, du plus ancien au plus récent.
  function arrived(next) {
    const list = [];
    for (let i = next.messages.length - 1; i >= 0 && list.length < 60; i--) {
      const m = next.messages[i];
      if (findMsg(m.id)) break;
      if (m.author !== who && m.time > enteredAt - 20000) list.unshift(m);
    }
    return list;
  }
  function wanted(m) {
    if (data.settings.blocked.includes(m.author) || muted[profileKey(m.channel)]) return false;
    return m.channel.startsWith('dm-') || KumoMessages.mine(m);
  }
  function place(m) {
    if (m.channel.startsWith('dm-')) return '';
    const space = data.servers.find((s) => s.channels.some((c) => c.id === m.channel));
    if (!space) return null;
    const room = space.kind === 'group' ? space.name : nameOf(space.channels.find((c) => c.id === m.channel));
    const thread = m.thread && KumoThreads.info(m.thread);
    return room + (thread ? ' › ' + thread.name : '');
  }
  function describe(m) {
    const where = place(m);
    if (where === null) return null;
    let body = t('Nouveau message');
    if (m.encrypted) body = t('Message chiffré');
    else if (data.settings.systemContent) body = plain(m.text).slice(0, 140) || t('Image');
    else if (where) body = t('Tu as une mention');
    return { title: person(m.author).name + (where ? ' · ' + where : ''), body };
  }
  function show(list) {
    if (me().status === 'busy') return;
    list = list.filter(wanted);
    if (!list.length) return;
    if (!away()) {
      // Au premier plan, une mention dans un fil fermé mérite la bannière : le salon n'en dit rien.
      const m = list.findLast((m) => m.thread && !KumoThreads.shows(m.thread));
      const text = m && data.settings.notifications && describe(m);
      if (text) KumoNotif.message(m, place(m), data.settings.previews ? text.body : t('Nouveau message'));
      return;
    }
    if (!data.settings.systemAlerts || !(granted() || KumoDehors.ready())) return;
    // Une notification par discussion : la plus récente remplace la précédente.
    const latest = new Map(list.map((m) => [m.thread || m.channel, m]));
    for (const m of [...latest.values()].slice(-3)) post(m);
  }
  async function post(m) {
    const text = describe(m);
    if (!text) return;
    await icon();
    const target = { id: m.id, channel: m.channel, thread: m.thread || null, who };
    // Application installée : notre propre petit message, en haut à droite de l'écran.
    // Il ne passe pas par l'historique du système : un message privé peut y montrer son vrai texte.
    // Pendant un partage d'écran, personne d'autre ne doit le lire.
    const body = Voice.streaming ? t('Nouveau message') : m.encrypted && !m.locked && data.settings.systemContent ? plain(m.text).slice(0, 140) || t('Image') : text.body;
    if (await KumoDehors.message({ ...text, body, person: person(m.author), key: m.thread || m.channel, open: () => visit(target) })) return;
    const options = {
      body: text.body,
      tag: 'kumo-' + who + '-' + (m.thread || m.channel),
      renotify: true,
      silent: data.settings.sounds,
      ...(picture ? { icon: picture } : {}),
      data: target,
    };
    try {
      const n = new Notification(text.title, options);
      n.onclick = () => {
        n.close();
        visit(target);
      };
    } catch {
      // Android n'accepte que les notifications émises par un service worker.
      try {
        const worker = await navigator.serviceWorker.register('alerts-worker.js');
        await navigator.serviceWorker.ready;
        await worker.showNotification(text.title, options);
      } catch {}
    }
  }
  function visit({ id, channel: room, thread, who: owner }) {
    KumoStore.desktop?.focus?.();
    window.focus();
    if (!data || owner !== who) return;
    for (const open of document.querySelectorAll('dialog[open]')) open.close();
    const space = data.servers.find((s) => s.channels.some((c) => c.id === room));
    if (!space && !allDms().some((p) => dm(who, p.id) === room)) return notify(t('Cette discussion n’est plus accessible.'));
    go(space?.id || '', room);
    if (thread) KumoThreads.open(thread, id);
    else if (findMsg(id)) jumpTo(id);
  }
  navigator.serviceWorker?.addEventListener('message', (e) => {
    if (e.data?.type === 'kumo-visit' && typeof e.data.target?.channel === 'string') visit(e.data.target);
  });

  // Réglage. L'interrupteur n'est allumé que si le navigateur a aussi donné son accord.
  function state() {
    if (!supported()) return 'Indisponibles dans ce navigateur ou sans HTTPS.';
    if (Notification.permission === 'denied')
      return 'Bloquées par le navigateur. Autorise-les dans les réglages du site.';
    return 'Mentions et messages privés, quand Kumo n’est pas au premier plan.';
  }
  const setting = (description) =>
    `<label class="st-row">${description('Me prévenir hors de Kumo', state())}<input type="checkbox" role="switch" id="system-alerts" ${data.settings.systemAlerts && granted() ? 'checked' : ''} ${!supported() || Notification.permission === 'denied' ? 'disabled' : ''}></label>`;
  $('#settings').addEventListener('change', async (e) => {
    if (e.target.id !== 'system-alerts') return;
    const input = e.target;
    const value = input.checked;
    input.disabled = true;
    const ok = !value || granted() || (await Notification.requestPermission()) === 'granted';
    if (ok && (await commit({ type: 'preferences', values: { systemAlerts: value } }))) icon();
    input.disabled = supported() && Notification.permission === 'denied';
    input.checked = data.settings.systemAlerts && granted();
    const small = input.closest('.st-row').querySelector('small');
    if (small) small.textContent = state();
  });
  return { arrived, show, setting, visit, describe };
})();
