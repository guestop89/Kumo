'use strict';
// Annonce de l'équipe en haut de Kumo, et avertissements à lire. Rien n'est renvoyé au serveur :
// ce qui est fermé est retenu sur cet appareil.
const KumoAnnonces = (() => {
  const t = (s) => KumoI18n.t(s);
  const read = (k) => { try { return localStorage.getItem('kumo.' + k) || ''; } catch { return ''; } };
  const keep = (k, v) => { try { localStorage.setItem('kumo.' + k, v); } catch { /* Valable pour cette page. */ } };
  let bar = null, closed = read('annonce'), asking = false;
  function sync() {
    if (typeof data === 'undefined' || !data) return bar?.remove(), (bar = null);
    const cast = data.broadcast;
    if (!cast || cast.id === closed || cast.until < Date.now()) { bar?.remove(); bar = null; }
    else if (bar?.dataset.id !== cast.id) {
      bar?.remove();
      bar = document.createElement('aside');
      bar.id = 'an-barre';
      bar.dataset.id = cast.id;
      bar.dataset.tone = cast.tone;
      bar.setAttribute('role', 'status');
      bar.innerHTML = `${icon(cast.tone === 'fete' ? 'Sparkles' : cast.tone === 'alerte' ? 'ShieldCheck' : 'Bell', 17)}<strong></strong><button type="button" class="icon" aria-label="${esc(t('Fermer'))}" title="${esc(t('Fermer'))}">${icon('X', 16)}</button>`;
      bar.querySelector('strong').textContent = cast.text;
      bar.querySelector('button').onclick = () => { closed = cast.id; keep('annonce', closed); sync(); };
      document.querySelector('#app main').prepend(bar);
    }
    const last = Number(read('averti.' + who)) || 0, fresh = (data.warnings || []).filter((w) => w.time > last);
    if (!fresh.length || asking || dialog.open || document.querySelector('dialog[open]')) return;
    asking = true;
    modal(t('Message de l’équipe Kumo'), `<div class="an-avis">${fresh.map((w) => `<blockquote translate="no">${esc(w.text)}</blockquote>`).join('')}</div><div class="form-actions"><button type="button" class="primary" id="an-lu">${esc(t('J’ai compris'))}</button></div>`, 'an-fenetre');
    $('#an-lu').onclick = () => { keep('averti.' + who, String(fresh[0].time)); dialog.close(); };
    dialog.addEventListener('close', () => (asking = false), { once: true });
  }
  setInterval(sync, 4000);
  return { sync };
})();
