'use strict';
// Réglages visuels locaux, isolés par compte et par hôte.
const KumoLayout = (() => {
  const edges = { left: 'Gauche', right: 'Droite', top: 'Haut', bottom: 'Bas' };
  const nav = $('#servers');
  const key = () => 'kumo.layout.5.' + who + '.' + (me().createdAt || me().trackedAt || 0);
  let owner,
    edge,
    labels,
    picture = '';
  function sync() {
    if (owner !== who) {
      owner = who;
      edge = 'left';
      labels = true;
      picture = '';
      try {
        const saved = JSON.parse(localStorage.getItem(key()));
        if (Object.hasOwn(edges, saved?.edge)) edge = saved.edge;
        labels = saved?.labels !== false;
        if (/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(saved?.picture)) picture = saved.picture;
      } catch {}
    }
    app.dataset.edge = edge;
    app.classList.toggle('nav-labels', labels);
    if (picture) app.style.setProperty('--wallpaper', 'url("' + picture + '")');
    else app.style.removeProperty('--wallpaper');
    app.classList.toggle('custom-wallpaper', !!picture);
    $('#settings').style.setProperty('--local-wall', app.style.getPropertyValue('--wallpaper'));
    if (dialog.matches('.pf-modal[open]') && !person(+dialog.dataset.person)) dialog.close();
  }
  function save() {
    sync();
    const status = $('#st-feedback');
    try {
      localStorage.setItem(key(), JSON.stringify({ edge, labels, picture }));
      if (status) status.textContent = 'Enregistré sur cet appareil';
    } catch {
      if (status) status.textContent = 'Stockage plein ou bloqué · réglage temporaire';
    }
    autoSize();
  }
  function choices() {
    return (
      '<div class="nav-choices" role="group" aria-label="Position de la barre">' +
      Object.entries(edges)
        .map(
          ([id, title]) =>
            '<button type="button" data-edge-choice="' +
            id +
            '" aria-pressed="' +
            (edge === id) +
            '"><span aria-hidden="true"></span>' +
            title +
            '</button>',
        )
        .join('') +
      '</div><label class="st-row"><span class="st-desc"><strong>Noms des serveurs</strong><small>Sur la barre horizontale, si la place le permet.</small></span>' +
      '<input role="switch" type="checkbox" id="nav-labels" ' +
      (labels ? 'checked' : '') +
      '></label>'
    );
  }
  function wallpaper() {
    return (
      '<div class="st-row wall-edit"><span class="wall-example"></span>' +
      '<span class="st-desc"><strong>Photo personnelle</strong><small>Sur cet appareil uniquement · 8 Mo maximum</small></span>' +
      '<input type="file" id="wall-file" accept="image/jpeg,image/png,image/webp" hidden>' +
      '<button class="secondary compact" type="button" id="wall-pick">Choisir</button>' +
      '<button class="icon" id="wall-reset" type="button" aria-label="Retirer le fond" ' +
      (picture ? '' : 'hidden') +
      '>' +
      icon('Trash2', 17) +
      '</button></div>'
    );
  }
  function updatePicture(url) {
    picture = url;
    save();
    if ($('#wall-reset')) $('#wall-reset').hidden = !url;
  }
  $('#settings').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'wall-pick') $('#wall-file').click();
    if (b.id === 'wall-reset') updatePicture('');
    if (b.dataset.edgeChoice) {
      edge = b.dataset.edgeChoice;
      for (const other of document.querySelectorAll('[data-edge-choice]'))
        other.setAttribute('aria-pressed', String(other === b));
      save();
      nav.querySelector('.tile.selected')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  });
  $('#settings').addEventListener('change', async (e) => {
    if (e.target.id === 'nav-labels') {
      labels = e.target.checked;
      save();
    }
    if (e.target.id !== 'wall-file') return;
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    let bmp;
    try {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 8388608) throw Error();
      bmp = await createImageBitmap(file);
      if (!e.target.isConnected) return;
      const canvas = document.createElement('canvas');
      const ratio = Math.min(1, 1500 / Math.max(bmp.width, bmp.height));
      canvas.width = Math.max(1, Math.round(bmp.width * ratio));
      canvas.height = Math.max(1, Math.round(bmp.height * ratio));
      canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
      updatePicture(canvas.toDataURL('image/webp', 0.79));
    } catch {
      if ($('#st-feedback')) $('#st-feedback').textContent = 'Choisis un JPEG, PNG ou WebP de 8 Mo maximum.';
    } finally {
      bmp?.close();
    }
  });
  function offset() {
    const list = nav.querySelector('.tile-list');
    return [list?.scrollTop || 0, list?.scrollLeft || 0, nav.querySelector('.tile.selected')?.dataset.id];
  }
  function rail([y, x, previous]) {
    const list = nav.querySelector('.tile-list');
    for (const el of list.querySelectorAll('[data-act=server]')) {
      const label = document.createElement('span');
      label.className = 'nav-name cut';
      label.textContent = el.title;
      el.appendChild(label);
    }
    list.scrollTop = y;
    list.scrollLeft = x;
    const current = list.querySelector('.selected');
    if (current && previous !== current.dataset.id)
      current.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  nav.addEventListener(
    'wheel',
    (e) => {
      if ((edge !== 'top' && edge !== 'bottom') || e.ctrlKey || !e.deltaY || e.deltaX) return;
      const list = nav.querySelector('.tile-list');
      if (!list || list.scrollWidth <= list.clientWidth) return;
      list.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 18 : 1);
      e.preventDefault();
    },
    { passive: false },
  );
  // Une fiche latérale reste indépendante du fil. Un clic extérieur rend immédiatement la main au chat.
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (dialog.matches('.pf-modal[open]:not(:modal)') && !dialog.contains(e.target)) dialog.close();
    },
    true,
  );
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && dialog.matches('.pf-modal[open]:not(:modal)')) {
        e.stopImmediatePropagation();
        dialog.close();
      }
    },
    true,
  );
  function admin() {
    return data?.moderation
      ? '<button data-act="admin" class="nav-admin" title="Administration" aria-label="Administration">' +
          icon('ShieldCheck', 17) +
          '<span>Administration</span>' +
          icon('ChevronRight', 14) +
          '</button>'
      : '';
  }
  return { sync, choices, wallpaper, admin, offset, rail };
})();
