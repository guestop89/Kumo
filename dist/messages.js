'use strict';
// Affichage des messages : dates, mise en forme, mentions et indicateur de saisie.
const KumoMessages = (() => {
  const t = (s) => KumoI18n.t(s);
  const fill = (s, values) => t(s).replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');

  // Dates. Un formateur Intl coûte cher à créer : un seul par langue et par usage.
  const locales = { fr: 'fr-FR', en: 'en-US', es: 'es-ES', ru: 'ru-RU', zh: 'zh-CN', ja: 'ja-JP' };
  const formats = new Map();
  function format(kind, options) {
    const key = KumoI18n.code + kind;
    if (!formats.has(key)) formats.set(key, new Intl.DateTimeFormat(locales[KumoI18n.code] || 'fr-FR', options));
    return formats.get(key);
  }
  function clock(time) {
    return data?.settings?.clock24 === false
      ? format('12', { hour: 'numeric', minute: '2-digit', hourCycle: 'h12' }).format(time)
      : format('24', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(time);
  }
  // Nombre de jours civils écoulés, juste même au changement d'heure.
  function age(time) {
    const midnight = (v) => {
      const d = new Date(v);
      return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
    };
    return Math.round((midnight(Date.now()) - midnight(time)) / 864e5);
  }
  const date = (time) => format('date', { day: 'numeric', month: 'long', year: 'numeric' }).format(time);
  function day(time) {
    const days = age(time);
    return days === 0 ? t('Aujourd’hui') : days === 1 ? t('Hier') : date(time);
  }
  function stamp(time) {
    const days = age(time),
      heure = clock(time);
    if (days === 0) return fill('Aujourd’hui à {heure}', { heure });
    if (days === 1) return fill('Hier à {heure}', { heure });
    return fill('{date} à {heure}', { date: date(time), heure });
  }
  const full = (time) =>
    fill('{date} à {heure}', {
      date: format('full', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(time),
      heure: clock(time),
    });
  // « Aujourd’hui » devient « Hier » à minuit, même si personne n'écrit.
  (function midnight() {
    const next = new Date();
    next.setHours(24, 0, 1, 0);
    setTimeout(() => {
      if (data && !home()) drawMessages(atEnd());
      midnight();
    }, next - Date.now());
  })();

  // Mise en forme. Le résultat est gardé tant que ni le texte ni les noms ne changent.
  let memo = new Map(),
    memoKey = [];
  const opened = new Set();
  const nameKey = (value) => String(value).normalize('NFKC').toLowerCase();
  function names() {
    const key = [data.people, data.servers, sid, KumoI18n.code];
    if (key.some((v, i) => v !== memoKey[i])) {
      memoKey = key;
      memo = new Map();
      memo.people = new Map(data.people.map((p) => [nameKey(p.name), p]));
    }
    return memo;
  }
  const mayAll = () => !!sid && KumoModel.messaging.mayAll(KumoSpacesModel, server(), who, channel());
  function rich(text, m = {}) {
    const cache = names();
    const all = m.everyone || (m.local && mayAll());
    const old = cache.get(m.id);
    if (m.id && old?.text === text && old.all === all) return old.html;
    const html = KumoMarkdown.render(text, {
      t,
      revealed: (n) => opened.has(m.id + ':' + n),
      user(name) {
        const p = cache.people.get(nameKey(name));
        if (p)
          return `<button class="mention ${p.id === who ? 'me' : ''}" data-act="member" data-id="${p.id}">@${esc(p.name)}</button>`;
        return all && nameKey(name) === 'everyone' ? '<span class="mention me">@everyone</span>' : null;
      },
      room(name) {
        const c = channels().find((c) => c.name === name && c.group !== 2);
        return (
          c &&
          `<button class="mention" data-act="channel" data-id="${c.id}">${icon('Hash', 15)}${esc(c.name)}</button>`
        );
      },
    });
    if (m.id) cache.set(m.id, { text, all, html });
    return html;
  }
  const plain = (text) => (text ? KumoMarkdown.plain(text) : '');
  function reveal(el) {
    const id = el.closest('.msg')?.dataset.mid;
    opened.add(id + ':' + el.dataset.spoiler);
    memo.delete(id);
    el.classList.add('open');
    el.firstElementChild.inert = false;
    for (const key of ['role', 'tabindex', 'aria-label', 'data-spoiler']) el.removeAttribute(key);
  }
  document.addEventListener(
    'click',
    async (e) => {
      const hidden = e.target.closest?.('[data-spoiler]');
      if (hidden) {
        e.preventDefault();
        e.stopPropagation();
        return reveal(hidden);
      }
      const copy = e.target.closest?.('[data-copy-code]');
      if (!copy) return;
      try {
        await navigator.clipboard.writeText(copy.closest('.md-code').querySelector('pre').textContent);
        copy.textContent = t('Copié');
        setTimeout(() => (copy.textContent = t('Copier')), 1600);
      } catch {
        // Sans accès au presse-papiers, sélectionner le code permet de le copier à la main.
        getSelection().selectAllChildren(copy.closest('.md-code').querySelector('pre'));
      }
    },
    true,
  );
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-spoiler]')) {
      e.preventDefault();
      reveal(e.target);
    }
  });

  // Mentions. En message privé, seul ce client lit le texte et décide du surlignage.
  function mine(m) {
    if (!data || m.author === who || data.settings.blocked.includes(m.author)) return false;
    if (!m.channel.startsWith('dm-')) return !!m.everyone || !!m.mentions?.includes(who);
    if (!m.text?.includes('@') || m.locked) return false;
    return KumoModel.messaging.find(m.text, [me()]).ids.length > 0;
  }
  // Mentions non lues d'un salon, y compris dans ses fils : elles restent retrouvables.
  function count(id) {
    let n = 0;
    const after = (list, last) => {
      for (let i = list.length - 1; i >= 0 && !(list[i].time <= last); i--) if (mine(list[i])) n++;
    };
    if (id !== cid) after(indexView().byChannel.get(id) || [], seenAt(id));
    for (const item of data.threads || [])
      if (item.channel === id && !KumoThreads.shows(item.id))
        after(indexView().byThread.get(item.id) || [], seenAt('th-' + item.id, id));
    return n;
  }
  function badge(...ids) {
    // Sans salon précisé : les groupes, réunis sous le bouton des messages privés.
    if (!ids.length) ids = data.servers.filter(KumoGroups.isGroup).map((s) => s.channels[0].id);
    const n = ids.reduce((total, id) => total + count(id), 0);
    if (!n) return '';
    const label = fill(n > 1 ? '{n} mentions' : '{n} mention', { n });
    return `<span class="at-count" role="img" aria-label="${esc(label)}" title="${esc(label)}">@${n > 99 ? '99+' : n}</span>`;
  }

  // Saisie en cours : phrase sous le champ, et trois points sur l'avatar.
  function phrase(list) {
    const people = [...new Set(list.map((x) => person(x.who)?.name).filter(Boolean))];
    if (!people.length) return '';
    if (people.length > 2) return t('Plusieurs personnes sont en train d’écrire');
    return people.length === 1
      ? fill('{nom} est en train d’écrire', { nom: people[0] })
      : fill('{a} et {b} sont en train d’écrire', { a: people[0], b: people[1] });
  }
  // Trois points à la couleur du statut : vert actif, jaune absent, rouge ne pas déranger, blanc invisible.
  function dots(list) {
    const states = [...new Set(list.map((x) => x.who))].slice(0, 3).map((id) => person(id)?.status || 'offline');
    return (
      '<span class="typing-dots" aria-hidden="true">' +
      [0, 1, 2].map((i) => `<i data-st="${states.length > 1 ? states[i % states.length] : states[0]}"></i>`).join('') +
      '</span>'
    );
  }
  function line(el, list) {
    const text = phrase(list);
    const html = text && dots(list);
    if (el.dataset.text === text && el.kumoDots === html) return;
    el.dataset.text = text;
    el.kumoDots = html;
    el.innerHTML = text ? html + '<span class="cut">' + esc(text) + '</span>' : '';
  }
  const writing = () => [...typists.values()].filter((x) => x.who !== who && person(x.who));
  function typing() {
    if (!data) return;
    const list = writing();
    line(
      $('#typing'),
      list.filter((x) => x.cid === cid && !x.thread),
    );
    KumoThreads.typing(list, line);
    hint();
    paint();
  }
  // Pose la marque sur les avatars déjà dessinés. Rappelé après chaque rendu.
  function paint() {
    const marked = new Set();
    const list = data ? writing() : [];
    const add = (el) => el && marked.add(el);
    for (const x of list) {
      const face = `.avatar[data-face="${x.who}"]`;
      if (x.cid === dm(who, x.who))
        add(document.querySelector(`#channels [data-act=dm][data-id="${x.who}"] .avatar`));
      if (x.cid !== cid) continue;
      add(document.querySelector('#members ' + face));
      // Le dernier message de cette personne suffit : animer toute la page gênerait la lecture.
      add([...document.querySelectorAll((x.thread ? '#th-list ' : '#messages ') + '.profile-img ' + face)].at(-1));
    }
    for (const el of document.querySelectorAll('.avatar.writes')) if (!marked.has(el)) el.classList.remove('writes');
    for (const el of marked) {
      el.classList.add('writes');
      el.dataset.st = person(Number(el.dataset.face))?.status || 'offline';
    }
  }

  // Rappel des touches, à côté de la ligne de saisie. Masqué au tactile par la feuille de style.
  $('#typing').insertAdjacentHTML('afterend', '<div id="enter-hint" aria-hidden="true"></div>');
  function hint() {
    if (!data) return;
    const send = data.settings.enterSend ? 'Entrée pour envoyer' : 'Ctrl + Entrée pour envoyer';
    $('#enter-hint').textContent =
      t(send) + ' · ' + t(data.settings.enterSend ? 'Maj + Entrée pour aller à la ligne' : 'Entrée pour aller à la ligne');
  }
  draft.addEventListener('focus', hint);
  return { clock, day, stamp, full, rich, plain, mine, badge, count, typing, paint, fill, mayAll };
})();
