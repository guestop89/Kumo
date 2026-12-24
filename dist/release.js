'use strict';
const KumoRelease = (() => {
  let required = null,
    checking;
  const gate = document.querySelector('#upgrade');
  const current = () => currentRelease.split('.').map(Number);
  const ahead = (version) => {
    if (!/^\d+\.\d+\.\d+$/.test(version)) return false;
    const c = current(),
      next = version.split('.').map(Number);
    const i = c.findIndex((v, i) => next[i] !== v);
    return i !== -1 && next[i] > c[i];
  };
  function requireUpdate(release) {
    if (required) return;
    required = release;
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
      ' est disponible. Mets à jour pour continuer.</p></div><p class="hint">' +
      esc(release.notes || '') +
      '</p><p class="error" role="alert"></p><button class="primary wide">' +
      (desktop ? 'Installer et redémarrer' : 'Actualiser Kumo') +
      '</button>';
    gate.oncancel = (e) => e.preventDefault();
    gate.querySelector('button').onclick = async (e) => {
      if (!desktop) {
        location.reload();
        return;
      }
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = 'Installation…';
      try {
        const result = await desktop.update(true);
        if (!result?.available)
          throw Error(result?.error || 'Publication introuvable. Vérifie la connexion et réessaie.');
      } catch (error) {
        gate.querySelector('.error').textContent = error.message;
        btn.textContent = 'Réessayer';
        btn.disabled = false;
      }
    };
    gate.showModal();
  }
  async function poll() {
    if (required || (!desktop && location.protocol === 'file:')) return;
    if (checking) return checking;
    checking = (async () => {
      try {
        const info = desktop
          ? await desktop.update(false)
          : await (
              await fetch('version.json', { cache: 'no-store', signal: AbortSignal.timeout(6000) })
            ).json();
        if (info?.available || ahead(info?.version)) requireUpdate(info);
      } catch {
      } finally {
        checking = null;
      }
    })();
    return checking;
  }
  async function start() {
    $('#gate').inert = true;
    await poll();
    if (required) return;
    const next = await KumoStore.resume();
    if (!required) {
      $('#gate').inert = false;
      if (next) {
        enter(next);
        if (KumoStore.online) openInvite();
      } else if (KumoStore.online) await connectKumo();
    }
    setInterval(poll, 60000);
    window.addEventListener('focus', poll);
  }
  return { start, requireUpdate, ahead, blocked: () => !!required };
})();
