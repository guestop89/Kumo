'use strict';
// Suggestions après « @ », au clavier et au toucher. La liste ne contient que des lecteurs du salon.
const KumoMentions = (() => {
  const fold = (value) =>
    String(value)
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase();
  const pattern = /(?:^|[^\p{L}\p{M}\p{N}_])@([\p{L}\p{M}\p{N}_.-]{0,24})$/u;
  let serial = 0;

  function people() {
    if (!sid) return [dmUser(), me()].filter(Boolean);
    const s = server(),
      c = channel();
    return s.members
      .filter((id) => KumoGroups.isGroup(s) || KumoSpacesModel.can(s, id, 'read', c))
      .map(person)
      .filter(Boolean);
  }
  function matches(query) {
    const q = fold(query);
    const rank = (name) => (fold(name).startsWith(q) ? 0 : fold(name).includes(q) ? 1 : 2);
    const list = people()
      .filter((p) => p.id !== who && rank(p.name) < 2)
      .sort(
        (a, b) =>
          rank(a.name) - rank(b.name) ||
          Number(a.status === 'offline') - Number(b.status === 'offline') ||
          a.name.localeCompare(b.name),
      )
      .slice(0, 8)
      .map((p) => ({ name: p.name, html: face(p, 28, true) + '<span class="cut">' + esc(p.name) + '</span>' }));
    if (KumoMessages.mayAll() && 'everyone'.startsWith(q))
      list.push({
        name: 'everyone',
        html:
          '<span class="at-all">' +
          icon('UsersRound', 17) +
          '</span><span class="cut">everyone</span><small>' +
          esc(KumoI18n.t('Prévenir tout le salon')) +
          '</small>',
      });
    return list;
  }
  function attach(field, host) {
    const box = document.createElement('div');
    box.className = 'at-list scroll';
    box.id = 'at-list-' + ++serial;
    box.setAttribute('role', 'listbox');
    box.hidden = true;
    host.append(box);
    field.setAttribute('aria-autocomplete', 'list');
    field.setAttribute('aria-controls', box.id);
    let list = [],
      index = 0,
      start = 0;
    function close() {
      box.hidden = true;
      list = [];
      field.removeAttribute('aria-activedescendant');
    }
    function select(next) {
      index = (next + list.length) % list.length;
      [...box.children].forEach((el, i) => el.setAttribute('aria-selected', String(i === index)));
      field.setAttribute('aria-activedescendant', box.id + '-' + index);
      box.children[index].scrollIntoView({ block: 'nearest' });
    }
    function look() {
      const caret = field.selectionStart;
      const hit =
        data && caret === field.selectionEnd && pattern.exec(field.value.slice(Math.max(0, caret - 26), caret));
      list = hit ? matches(hit[1]) : [];
      if (!list.length) return close();
      start = caret - hit[1].length - 1;
      box.setAttribute('aria-label', KumoI18n.t('Mentionner'));
      box.innerHTML = list
        .map((x, i) => `<div role="option" class="at-item" id="${box.id}-${i}" data-index="${i}">${x.html}</div>`)
        .join('');
      box.hidden = false;
      select(0);
    }
    function choose(i) {
      const text = '@' + list[i].name + ' ';
      const caret = field.selectionStart;
      if (field.value.length - (caret - start) + text.length > field.maxLength) return close();
      close();
      field.focus();
      field.setRangeText(text, start, caret, 'end');
      field.dispatchEvent(new Event('input', { bubbles: true }));
      close();
    }
    field.addEventListener('input', (e) => {
      if (!e.isComposing) look();
    });
    field.addEventListener('compositionend', look);
    field.addEventListener('click', look);
    field.addEventListener('blur', close);
    // En capture : la touche Entrée choisit un nom avant que le composeur n'envoie le message.
    field.addEventListener(
      'keydown',
      (e) => {
        if (box.hidden || e.isComposing) return;
        if (e.key === 'ArrowDown') select(index + 1);
        else if (e.key === 'ArrowUp') select(index - 1);
        else if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') choose(index);
        else if (e.key === 'Escape') close();
        else return;
        e.preventDefault();
        e.stopImmediatePropagation();
      },
      true,
    );
    // Garder le clavier ouvert au toucher : le champ ne perd pas le focus.
    box.addEventListener('pointerdown', (e) => e.preventDefault());
    box.addEventListener('mousedown', (e) => e.preventDefault());
    box.addEventListener('click', (e) => {
      const item = e.target.closest('.at-item');
      if (item) choose(Number(item.dataset.index));
    });
    return { close };
  }
  attach(draft, $('.compose-area'));
  return { attach };
})();
