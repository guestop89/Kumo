'use strict';
// Mises à jour dans l'application : au lancement elles s'installent seules, sinon un bouton vert attend.
const KumoRelease = (() => {
  const t = (s) => KumoI18n.t(s);
  const fill = (s, values) => t(s).replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');
  let required = null,
    waiting = null,
    installing = false,
    dismissed = '',
    checking;
  const gate = document.querySelector('#upgrade');
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const current = () => currentRelease.split('.').map(Number);
  const ahead = (version) => {
    if (!/^\d+\.\d+\.\d+$/.test(version)) return false;
    const c = current(),
      next = version.split('.').map(Number);
    const i = c.findIndex((v, i) => next[i] !== v);
    return i !== -1 && next[i] > c[i];
  };
  const memory = (key, value) => {
    try {
      if (value === undefined) return localStorage.getItem('kumo.' + key) || '';
      localStorage.setItem('kumo.' + key, value);
    } catch {
      /* Stockage refusé : l'installation automatique est alors évitée. */
    }
    return value === undefined ? null : '';
  };

  // ---- Écran d'installation
  function splash(version) {
    let el = document.querySelector('#maj-splash');
    if (el) return el;
    el = document.createElement('dialog');
    el.id = 'maj-splash';
    el.setAttribute('aria-label', t('Mises à jour'));
    el.innerHTML = `<div class="maj-orbit" aria-hidden="true"><i></i><i></i><img src="assets/kumo.svg" alt="" width="92" height="92"></div>
      <h2>${esc(fill('Kumo passe en {version}', { version }))}</h2><p role="status">${esc(t('Installation en cours. L’application revient toute seule.'))}</p>
      <div class="maj-bar" aria-hidden="true"><i></i></div>`;
    el.oncancel = (e) => e.preventDefault();
    document.body.append(el);
    el.showModal();
    return el;
  }
  // Revenir au même endroit après le redémarrage. Un brouillon privé n'est pas écrit en clair.
  function place() {
    if (typeof data === 'undefined' || !data || home()) return;
    memory(
      'retour',
      JSON.stringify({ who, sid, cid, at: Date.now(), text: cid.startsWith('dm-') || editId ? '' : draft.value }),
    );
  }
  async function install(automatic = false) {
    if (installing) return;
    const release = waiting || required;
    if (!release) return;
    installing = true;
    memory('maj', release.version + ' ' + Date.now());
    const screen = splash(release.version);
    try {
      place();
      if (!desktop) {
        await wait(500);
        return location.reload();
      }
      const [result] = await Promise.all([desktop.update(true), wait(900)]);
      if (!result?.available) throw Error(result?.error || 'Publication introuvable. Vérifie la connexion et réessaie.');
      // Sans redémarrage au bout de 20 s, rendre la main.
      await wait(20000);
      throw Error('Ferme puis rouvre Kumo pour terminer la mise à jour.');
    } catch (error) {
      screen.close();
      screen.remove();
      installing = false;
      if (automatic) return;
      if (required) gate.querySelector('.error').textContent = KumoI18n.message(error.message);
      else notify(KumoI18n.message(error.message), 7000);
    }
  }

  // ---- Mise à jour prête : une carte, puis le bouton vert dans la barre des serveurs
  function card(html) {
    document.querySelector('#maj-card')?.remove();
    const el = document.createElement('aside');
    el.id = 'maj-card';
    el.setAttribute('role', 'status');
    el.innerHTML = html;
    document.body.append(el);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-maj]');
      if (!b) return;
      dismissed = waiting?.version || dismissed;
      el.remove();
      if (b.dataset.maj === 'go') install();
    });
    return el;
  }
  function offer(release, asked = false) {
    if (required || installing || !release?.version) return;
    const fresh = waiting?.version !== release.version;
    waiting = release;
    if ($('#app').hidden) return;
    if (fresh) rail();
    if (!asked && (dismissed === release.version || !fresh)) return;
    card(`<span class="maj-mark">${icon('Download', 20)}</span><div><strong>${esc(fill('Kumo {version} est prêt', { version: release.version }))}</strong>
      ${release.notes ? `<p>${esc(t(release.notes))}</p>` : ''}${Voice.room ? `<p>${esc(t('Installer maintenant quitte le vocal.'))}</p>` : ''}
      <div><button type="button" class="primary" data-maj="go">${esc(t(desktop ? 'Redémarrer et installer' : 'Actualiser'))}</button>
      <button type="button" class="secondary" data-maj="later">${esc(t('Plus tard'))}</button></div></div>`);
  }
  // Après la connexion : reprendre sa place, et dire une fois ce qui a changé.
  function entered(known) {
    try {
      const back = JSON.parse(memory('retour') || 'null');
      localStorage.removeItem('kumo.retour');
      if (back?.who === who && Date.now() - back.at < 300000) {
        const known = back.sid
          ? data.servers.some((s) => s.id === back.sid && s.channels.some((c) => c.id === back.cid))
          : allDms().some((p) => dm(who, p.id) === back.cid);
        if (known) {
          go(back.sid, back.cid);
          if (back.text) draft.value = back.text;
          drawComposer();
        }
      }
    } catch {
      /* Rien à reprendre. */
    }
    if (waiting) {
      const release = waiting;
      waiting = null;
      return offer(release);
    }
    const before = memory('version');
    if (before === currentRelease) return;
    memory('version', currentRelease);
    if (before && ahead(before)) return;
    if (!before && !known) return;
    card(`<span class="maj-mark">${icon('Sparkles', 20)}</span><div><strong>${esc(fill('Kumo est passé en {version}', { version: currentRelease }))}</strong>
      <ul>${[
        'Une salle de jeux derrière le mur, en haut à droite',
        'Thèmes refaits, dont Frutiger Aero en verre liquide et Colosse',
        'Onglet Spécial : chat, curseurs et nuage qui se balade',
        'Pseudos et halos à débloquer avec ton niveau',
        ...(desktop ? ['Kumo reste ouvert près de l’horloge, avec des raccourcis partout'] : []),
      ]
        .map((x) => `<li>${esc(t(x))}</li>`)
        .join('')}</ul><div><button type="button" class="primary" data-maj="later">${esc(t('C’est noté'))}</button></div></div>`);
  }

  // Le serveur refuse cette version : là seulement, l'application attend la mise à jour.
  function requireUpdate(release) {
    if (required) return;
    required = release;
    document.querySelector('#maj-card')?.remove();
    document.body.classList.add('has-update');
    KumoActivity.end();
    Voice.stop();
    cryptoDM.lock();
    for (const d of document.querySelectorAll('dialog[open]')) d.close();
    for (const el of [app, $('#gate')]) {
      el.inert = true;
      el.hidden = true;
    }
    gate.innerHTML =
      '<div class="release">' +
      icon('CloudDownload', 38) +
      '<h2>Mise à jour requise</h2><p class="hint">Kumo ' +
      esc(release.version) +
      ' ' +
      KumoI18n.t('est disponible. Mets à jour pour continuer.') +
      '</p></div><p class="hint">' +
      esc(release.notes || '') +
      '</p><p class="error" role="alert"></p><button class="primary wide">' +
      (desktop ? 'Installer et redémarrer' : 'Actualiser Kumo') +
      '</button>';
    gate.oncancel = (e) => e.preventDefault();
    gate.querySelector('button').onclick = () => install();
    gate.showModal();
  }
  async function poll() {
    if (required || installing || (!desktop && location.protocol === 'file:')) return;
    if (checking) return checking;
    checking = (async () => {
      try {
        const info = desktop
          ? await desktop.update(false)
          : await (
              await fetch('version.json', { cache: 'no-store', signal: AbortSignal.timeout(6000) })
            ).json();
        if (info?.available || ahead(info?.version)) info.mandatory ? requireUpdate(info) : offer(info);
      } catch {
        /* Hors ligne : la prochaine vérification reprendra. */
      } finally {
        checking = null;
      }
    })();
    return checking;
  }
  async function start() {
    $('#gate').inert = true;
    // Une vérification lente ne retarde pas l'ouverture : elle finira en arrière-plan.
    await Promise.race([poll(), wait(3500)]);
    if (required) return;
    if (waiting) {
      // Un seul essai automatique par version et par heure, pour ne jamais tourner en boucle.
      const last = memory('maj');
      const [version, at] = (last || '').split(' ');
      if (last !== null && !(version === waiting.version && Date.now() - Number(at) < 3600000)) await install(true);
      if (required) return;
    }
    const next = await KumoCompte.resume();
    if (!required) {
      $('#gate').inert = false;
      if (next) KumoCompte.arrive(next);
      else KumoCompte.retry(KumoCompte.arrive);
    }
    setInterval(poll, 60000);
    window.addEventListener('focus', poll);
  }
  return { start, offer, entered, install, requireUpdate, ahead, blocked: () => !!required, ready: () => waiting };
})();
