'use strict';
// Mise en forme des messages. Analyse pure, sans DOM, partagée par le client et le serveur.
// Le texte devient un arbre, puis du HTML où chaque caractère de l'utilisateur est échappé.
// Recherches par indexOf et profondeur bornée : aucune expression ne peut s'emballer.
const KumoMarkdown = (() => {
  const LIMIT = 4000,
    DEPTH = 8;
  // Crochet pour d'autres modules, par exemple les émojis :nom:.
  // fn({ text, index }) renvoie null, ou { length, html, plain } avec un html déjà sûr.
  const inline = [];
  const escapes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => escapes[c]);
  const letter = (c) => !!c && /[\p{L}\p{M}\p{N}_]/u.test(c);
  const blank = (c) => c === undefined || c === '' || /\s/.test(c);
  const name = /[\p{L}\p{M}\p{N}_.-]{1,64}/uy;
  const spans = [
    ['**', 'b'],
    ['__', 'u'],
    ['~~', 's'],
    ['||', 'spoiler'],
    ['*', 'i'],
    ['_', 'i'],
  ];

  function nameAt(text, index) {
    name.lastIndex = index;
    return name.exec(text)?.[0] || '';
  }
  // Position de la fin d'un marqueur, sans tenir compte du code ni des caractères échappés.
  function closing(text, from, mark) {
    const c = mark[0],
      size = mark.length;
    for (let i = from; i < text.length; i++) {
      if (text[i] === '\\') i++;
      else if (text[i] === '`') {
        const end = codeEnd(text, i);
        if (end) i = end.end - 1;
      } else if (text[i] === c) {
        let run = 1;
        while (text[i + run] === c) run++;
        const at = i + run - size;
        const fits = size === 1 ? run === 1 || run > 2 : run >= size;
        const inWord = c === '_' && size === 1 && letter(text[i + run]);
        if (fits && at > from && !inWord && !(size === 1 && blank(text[at - 1]))) return at;
        i += run - 1;
      }
    }
    return -1;
  }
  function codeEnd(text, i) {
    let run = 1;
    while (text[i + run] === '`') run++;
    if (run > 2) return null;
    const mark = '`'.repeat(run);
    let at = text.indexOf(mark, i + run);
    while (at >= 0 && text[at + run] === '`') {
      while (text[at] === '`') at++;
      at = text.indexOf(mark, at);
    }
    return at > i + run ? { from: i + run, to: at, end: at + run } : null;
  }
  function linkAt(text, i) {
    const start = /^https?:\/\//i.exec(text.slice(i, i + 8));
    if (!start) return '';
    let end = i;
    while (end < text.length && !/[\s<>"]/.test(text[end]) && !text.startsWith('](', end)) end++;
    // La ponctuation finale appartient à la phrase, sauf une parenthèse ouverte dans l'adresse.
    let open = 0;
    for (let k = i; k < end; k++) open += text[k] === '(' ? 1 : text[k] === ')' ? -1 : 0;
    while (end > i) {
      const c = text[end - 1];
      if (c === ')' && open < 0) open++;
      else if (!/[.,;:!?'\]}*~|]/.test(c)) break;
      end--;
    }
    return end - i > start[0].length ? text.slice(i, end) : '';
  }
  function parseInline(text, depth = 0) {
    const out = [],
      missing = new Set();
    let plain = '';
    const flush = () => {
      if (plain) out.push({ t: 'text', v: plain });
      plain = '';
    };
    const push = (node) => {
      flush();
      out.push(node);
    };
    scan: for (let i = 0; i < text.length; ) {
      const c = text[i];
      if (letter(c) || c === ' ' || c === '\n') {
        if (c === 'h' && !letter(text[i - 1])) {
          const href = linkAt(text, i);
          if (href) {
            push({ t: 'a', href });
            i += href.length;
            continue;
          }
        }
        if (c !== '_') {
          plain += c;
          i++;
          continue;
        }
      }
      if (c === '\\' && i + 1 < text.length && /[\\*_~|`#>@:[\]()<-]/.test(text[i + 1])) {
        plain += text[i + 1];
        i += 2;
        continue;
      }
      if (c === '`') {
        const code = codeEnd(text, i);
        if (code) {
          push({ t: 'code', v: text.slice(code.from, code.to) });
          i = code.end;
          continue;
        }
        while (text[i] === '`') plain += text[i++];
        continue;
      }
      if ((c === '@' || c === '#') && !letter(text[i - 1])) {
        const word = nameAt(text, i + 1);
        if (word) {
          push({ t: c === '@' ? 'user' : 'room', v: word });
          i += 1 + word.length;
          continue;
        }
      }
      if (c === '[' && !missing.has('](')) {
        const mid = text.indexOf('](', i + 1);
        if (mid < 0) missing.add('](');
        else {
          const href = linkAt(text, mid + 2),
            label = text.slice(i + 1, mid);
          // Un libellé qui ressemble lui-même à une adresse pourrait tromper le lecteur.
          if (
            href &&
            text[mid + 2 + href.length] === ')' &&
            label.trim() &&
            !/[[\]\n]|https?:|www\./i.test(label)
          ) {
            push({ t: 'a', href, c: depth < DEPTH ? parseInline(label, DEPTH) : [{ t: 'text', v: label }] });
            i = mid + 3 + href.length;
            continue;
          }
        }
      }
      if (depth < DEPTH)
        for (const [mark, kind] of spans) {
          if (!text.startsWith(mark, i) || missing.has(mark)) continue;
          const from = i + mark.length;
          if (mark.length === 1 && blank(text[from])) continue;
          if (mark === '_' && letter(text[i - 1])) continue;
          const to = closing(text, from, mark);
          if (to < 0) {
            missing.add(mark);
            continue;
          }
          const inside = text.slice(from, to);
          if (!/[^\s*_~|]/.test(inside)) continue;
          push({ t: kind, c: parseInline(inside, depth + 1) });
          i = to + mark.length;
          continue scan;
        }
      let hit = null;
      for (const fn of inline) {
        hit = fn({ text, index: i });
        if (hit?.length > 0) break;
        hit = null;
      }
      if (hit) {
        push({ t: 'html', html: String(hit.html), v: hit.plain ?? text.slice(i, i + hit.length) });
        i += hit.length;
        continue;
      }
      // Un marqueur sans fin reste du texte, en entier, pour ne pas en former un autre.
      let run = 1;
      if ('*_~|'.includes(c)) while (text[i + run] === c) run++;
      plain += text.slice(i, i + run);
      i += run;
    }
    flush();
    return out;
  }

  const bullet = /^( {0,12})([-*]|\d{1,9}\.) +(\S.*)$/;
  function list(lines) {
    const root = [],
      stack = [];
    for (const line of lines) {
      const [, space, mark, text] = bullet.exec(line);
      const ordered = mark.length > 1,
        indent = space.length;
      while (stack.length > 1 && indent < stack.at(-1).indent) stack.pop();
      let top = stack.at(-1);
      if (top && indent >= top.indent + 2 && stack.length < 5) {
        const home = top.list.items.at(-1).sub;
        const next = { t: 'list', ordered, start: parseInt(mark, 10) || 1, items: [] };
        home.push(next);
        stack.push((top = { indent, list: next, home }));
      } else if (!top || top.list.ordered !== ordered) {
        const home = top?.home || root;
        const next = { t: 'list', ordered, start: parseInt(mark, 10) || 1, items: [] };
        home.push(next);
        if (top) stack.pop();
        stack.push((top = { indent: top?.indent ?? indent, list: next, home }));
      }
      top.list.items.push({ c: parseInline(text), sub: [] });
    }
    return root;
  }
  function parse(value, quoted = false) {
    let text = String(value ?? '');
    if (!quoted) text = text.slice(0, LIMIT).replace(/\r\n?/g, '\n');
    const out = [];
    let lines = [],
      unclosed = false,
      pos = 0;
    const flush = () => {
      if (lines.length && (lines.length > 1 || lines[0])) out.push({ t: 'p', c: parseInline(lines.join('\n')) });
      lines = [];
    };
    const add = (...nodes) => {
      flush();
      out.push(...nodes);
    };
    const lineAt = (from) => {
      const end = text.indexOf('\n', from);
      return end < 0 ? text.length : end;
    };
    while (pos < text.length) {
      const end = lineAt(pos),
        line = text.slice(pos, end);
      let m;
      if (!quoted && line.startsWith('>>> ')) {
        add({ t: 'quote', b: parse(text.slice(pos + 4), true) });
        break;
      }
      if (!quoted && /^> |^>$/.test(line)) {
        const inside = [];
        while (pos < text.length) {
          const stop = lineAt(pos),
            next = text.slice(pos, stop);
          if (!/^> |^>$/.test(next)) break;
          inside.push(next.slice(2));
          pos = stop + 1;
        }
        add({ t: 'quote', b: parse(inside.join('\n'), true) });
        continue;
      }
      const fence = unclosed ? -1 : line.indexOf('```');
      if (fence >= 0) {
        const from = pos + fence + 3,
          to = text.indexOf('```', from);
        if (to < 0) unclosed = true;
        else if (text.slice(from, to).trim()) {
          let body = text.slice(from, to),
            lang = '';
          const first = body.indexOf('\n');
          if (first >= 0 && /^[a-z0-9+#._-]{0,20}$/i.test(body.slice(0, first).trim())) {
            lang = body.slice(0, first).trim();
            body = body.slice(first + 1);
          }
          if (fence) lines.push(line.slice(0, fence));
          add({ t: 'pre', lang, v: body.replace(/\n$/, '') });
          pos = to + 3;
          if (text[pos] === '\n') pos++;
          continue;
        }
      }
      if ((m = /^(#{1,3}) +(\S.*)$/.exec(line))) add({ t: 'h', n: m[1].length, c: parseInline(m[2]) });
      else if ((m = /^-# +(\S.*)$/.exec(line))) add({ t: 'small', c: parseInline(m[1]) });
      else if (bullet.test(line)) {
        const items = [line];
        let next = end + 1;
        while (next < text.length) {
          const stop = lineAt(next),
            other = text.slice(next, stop);
          if (!bullet.test(other)) break;
          items.push(other);
          next = stop + 1;
        }
        add(...list(items));
        pos = next;
        continue;
      } else lines.push(line);
      pos = end + 1;
    }
    flush();
    return out;
  }

  // Un nom peut être suivi d'un point ou d'un tiret de phrase : « @lune. »
  function resolve(word, find) {
    for (let end = word.length; end; end--) {
      const hit = find(word.slice(0, end));
      if (hit) return { hit, rest: word.slice(end) };
      if (!/[._-]/.test(word[end - 1])) break;
    }
    return null;
  }
  const none = () => null;
  // options : user(nom), room(nom) renvoient du HTML sûr ou null ; t traduit ; revealed(n) garde
  // un texte masqué ouvert.
  function render(value, options = {}) {
    const { user = none, room = none, t = (s) => s, revealed = () => false } = options;
    let spoilers = 0;
    const nodes = (list) => list.map(node).join('');
    const known = (mark, word, find) => {
      const found = resolve(word, find);
      return found ? found.hit + esc(found.rest) : esc(mark + word);
    };
    const tags = { b: 'strong', i: 'em', u: 'u', s: 's' };
    function items(l) {
      const tag = l.ordered ? 'ol' : 'ul';
      return (
        '<' +
        tag +
        (l.ordered && l.start !== 1 ? ' start="' + l.start + '"' : '') +
        '>' +
        l.items.map((x) => '<li>' + nodes(x.c) + x.sub.map(items).join('') + '</li>').join('') +
        '</' +
        tag +
        '>'
      );
    }
    function node(n) {
      switch (n.t) {
        case 'text':
          return esc(n.v);
        case 'b':
        case 'i':
        case 'u':
        case 's':
          return '<' + tags[n.t] + '>' + nodes(n.c) + '</' + tags[n.t] + '>';
        case 'code':
          return '<code>' + esc(n.v) + '</code>';
        case 'user':
          return known('@', n.v, user);
        case 'room':
          return known('#', n.v, room);
        case 'html':
          return n.html;
        case 'a':
          return (
            '<a href="' +
            esc(n.href) +
            '"' +
            (n.c ? ' title="' + esc(n.href) + '"' : '') +
            ' target="_blank" rel="noopener noreferrer">' +
            (n.c ? nodes(n.c) : esc(n.href)) +
            '</a>'
          );
        case 'spoiler': {
          const index = spoilers++;
          if (revealed(index)) return '<span class="md-spoiler open"><span>' + nodes(n.c) + '</span></span>';
          return (
            '<span class="md-spoiler" data-spoiler="' +
            index +
            '" role="button" tabindex="0" aria-label="' +
            esc(t('Texte masqué. Afficher')) +
            '"><span inert>' +
            nodes(n.c) +
            '</span></span>'
          );
        }
        case 'p':
          return '<div class="md-p">' + nodes(n.c) + '</div>';
        case 'h':
          return '<div class="md-h' + n.n + '" role="heading" aria-level="' + (n.n + 2) + '">' + nodes(n.c) + '</div>';
        case 'small':
          return '<div class="md-small">' + nodes(n.c) + '</div>';
        case 'quote':
          return '<blockquote>' + nodes(n.b) + '</blockquote>';
        case 'list':
          return items(n);
        case 'pre':
          return (
            '<div class="md-code"><div><span>' +
            esc(n.lang) +
            '</span><button type="button" data-copy-code>' +
            esc(t('Copier')) +
            '</button></div><pre tabindex="0"><code>' +
            esc(n.v) +
            '</code></pre></div>'
          );
      }
      return '';
    }
    const tree = parse(value);
    return tree.length === 1 && tree[0].t === 'p' ? nodes(tree[0].c) : nodes(tree);
  }
  // Texte sans marqueurs, pour les extraits. Un passage masqué le reste.
  function plain(value) {
    const flat = (list) => list.map(one).join('');
    function one(n) {
      if (n.t === 'spoiler') return '▒▒▒▒';
      if (n.t === 'user') return '@' + n.v;
      if (n.t === 'room') return '#' + n.v;
      if (n.t === 'a') return n.c ? flat(n.c) : n.href;
      if (n.t === 'list') return n.items.map((x) => '• ' + flat(x.c) + ' ' + flat(x.sub)).join('');
      if (n.b) return n.b.map((x) => one(x) + ' ').join('');
      return n.c ? flat(n.c) : n.v || '';
    }
    return parse(value)
      .map(one)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  // Pseudos cités après un @, hors du code.
  function mentions(value) {
    const found = new Set();
    const walk = (n) => {
      if (n.t === 'user') found.add(n.v);
      for (const child of n.c || n.b || []) walk(child);
      for (const item of n.items || []) {
        item.c.forEach(walk);
        item.sub.forEach(walk);
      }
    };
    if (String(value ?? '').includes('@')) parse(value).forEach(walk);
    return [...found];
  }
  return { parse, render, plain, mentions, resolve, inline, esc };
})();
if (typeof module !== 'undefined') module.exports = KumoMarkdown;
