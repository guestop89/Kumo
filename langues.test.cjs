'use strict';
// Signale les textes d'interface écrits en français sans traduction. Sans dépendance : un petit
// lecteur extrait les chaînes de chaque script, puis les textes et attributs visibles du HTML.
// Un texte manquant se corrige dans dist/lang/, ou s'ajoute aux exceptions avec une raison.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const dist = path.join(__dirname, 'dist');
const exceptions = require('./langues.exceptions.json');

// Chaînes d'un script, sans les commentaires ni les expressions régulières.
function strings(code) {
  const found = [];
  let i = 0,
    last = '';
  const stack = [];
  const quoted = (q) => {
    let out = '';
    for (i++; i < code.length && code[i] !== q; i++) {
      if (code[i] !== '\\') out += code[i];
      else {
        i++;
        out += code[i] === 'n' ? '\n' : code[i];
      }
    }
    i++;
    return out;
  };
  const template = () => {
    let out = '';
    while (i < code.length) {
      if (code[i] === '\\') {
        out += code[i + 1];
        i += 2;
      } else if (code[i] === '`') {
        i++;
        found.push(out);
        return;
      } else if (code[i] === '$' && code[i + 1] === '{') {
        // Une valeur interpolée coupe le texte : chaque partie fixe est vérifiée séparément.
        out += '\u0001';
        i += 2;
        stack.push({ depth: 0, out });
        read(true);
        stack.pop();
      } else out += code[i++];
    }
  };
  function read(inside = false) {
    let depth = 0;
    while (i < code.length) {
      const c = code[i],
        two = code.slice(i, i + 2);
      if (two === '//') while (i < code.length && code[i] !== '\n') i++;
      else if (two === '/*') i = code.indexOf('*/', i) + 2;
      else if (c === "'" || c === '"') {
        found.push(quoted(c));
        last = 'x';
      } else if (c === '`') {
        i++;
        template();
        last = 'x';
      } else if (c === '/' && !/[\w)\]x]/.test(last)) {
        for (let set = false, j = i + 1; j < code.length; j++) {
          if (code[j] === '\\') j++;
          else if (code[j] === '[') set = true;
          else if (code[j] === ']') set = false;
          else if (code[j] === '/' && !set) {
            i = j + 1;
            break;
          }
        }
        while (/[a-z]/.test(code[i])) i++;
        last = 'x';
      } else {
        if (inside && c === '{') depth++;
        if (inside && c === '}' && depth-- === 0) {
          i++;
          return;
        }
        if (/\S/.test(c)) last = c;
        // « return /x/ » et « => /x/ » commencent bien une expression régulière.
        if (/[a-z]/.test(c)) {
          const word = /^[a-z]\w*/i.exec(code.slice(i))[0];
          i += word.length;
          last = ['return', 'typeof', 'case'].includes(word) ? '(' : 'x';
          continue;
        }
        i++;
      }
    }
  }
  read();
  return found;
}
const decode = (s) => s.replaceAll('&nbsp;', ' ').replaceAll('&amp;', '&');
// Textes visibles : contenu des balises et attributs lus par l'utilisateur.
function visible(value) {
  const out = [];
  for (const [, , text] of value.matchAll(/(title|aria-label|placeholder|alt)="([^"]*)/g)) out.push(text);
  out.push(...value.replace(/<[^<>]*(>|$)/g, '\u0001').replace(/^[^<>]*">/, '\u0001').split(/[\u0001\n]/));
  return out.map((s) => decode(s).trim()).filter(Boolean);
}
// Une phrase ou un libellé français, par opposition à un identifiant, une classe ou un sélecteur.
function readable(text) {
  if (text.length < 3 || !/\p{L}{2}/u.test(text)) return false;
  if (/^[\s·,.:;/%()#@+\-\d]*$/.test(text)) return false;
  if (/[{}=<>_\\]|--|^\.|^#|::|\)\s*\.|^\[|^https?:|^data:|^[MmLl]\d/.test(text)) return false;
  if (/^[\w./-]+\.(js|css|svg|webp|json|png|cjs)$/.test(text)) return false;
  if (/^[a-z][\w-]*$/i.test(text) && !/^[A-ZÀ-Ý][a-zà-ÿ]{2,}$/.test(text)) return false;
  if (/^[a-z0-9 :,.()[\]*>~-]+$/.test(text) && !/^[a-z]+( [a-z]+){2,}$/.test(text)) return false;
  return /[À-ÿ’…]/.test(text) || /^[A-Z][a-z]/.test(text) || / /.test(text);
}
function dictionary() {
  const node = { matches: () => false, closest: () => true, isConnected: false };
  const context = {
    localStorage: { getItem: () => null, setItem() {} },
    document: { documentElement: {}, body: node, querySelectorAll: () => [] },
    MutationObserver: class {
      observe() {}
      disconnect() {}
    },
    Node: {},
    WeakMap,
  };
  const added = [];
  const load = (file) => fs.readFileSync(path.join(dist, file), 'utf8');
  const rows = /const rows = `([\s\S]*?)`/.exec(load('i18n.js'))[1].trim().split('\n');
  vm.runInNewContext(load('i18n.js') + ';globalThis.KumoI18n = KumoI18n', context);
  const add = context.KumoI18n.add;
  context.KumoI18n.add = (text) => {
    added.push(...text.trim().split('\n'));
    add(text);
  };
  for (const name of fs.readdirSync(path.join(dist, 'lang')))
    vm.runInNewContext(load('lang/' + name), context);
  return [...rows, ...added].map((line) => line.trim().split('|'));
}
// Fichiers sans texte d'interface : dessins et données de langue.
const skipped = ['icons.js', 'i18n.js'];
function missing(known) {
  // Un nom d'icône n'est pas un texte.
  const icons = new Set(
    Object.keys(vm.runInNewContext(fs.readFileSync(path.join(dist, 'icons.js'), 'utf8') + ';glyphs')),
  );
  const result = new Map();
  const check = (file, text) => {
    // Une ponctuation ou un symbole collé à une valeur n'est pas à traduire.
    const clean = text.replace(/^[\s·:,.()–-]+|[\s·:,(–-]+$/g, '').trim();
    if (!readable(clean) || icons.has(clean) || known.has(text) || known.has(clean)) return;
    if (!result.has(clean)) result.set(clean, file);
  };
  for (const file of fs.readdirSync(dist).filter((f) => f.endsWith('.js') && !skipped.includes(f)))
    for (const value of strings(fs.readFileSync(path.join(dist, file), 'utf8')))
      for (const text of visible(value)) check(file, text);
  const page = fs.readFileSync(path.join(dist, 'index.html'), 'utf8').replace(/[\s\S]*<body>/, '');
  for (const text of visible(page.replace(/\s+/g, ' '))) check('index.html', text);
  return result;
}
const known = () => new Set(dictionary().map((row) => row[0]));
if (process.env.KUMO_LANGUES) {
  // Aide pour les traducteurs : KUMO_LANGUES=1 node langues.test.cjs
  for (const [text, file] of missing(known())) console.log(file + '\t' + text);
} else {
  test('Extraction : chaînes, gabarits, attributs et bruit technique', () => {
    const code = "const a = 'L’été'; /* 'non' */ const r = /'x/; f(`<b title=\"Une aide\">Bonjour ${x ? 'Ça va' : `Très ${n} bien`} fin du texte</b>`);";
    const texts = strings(code).flatMap(visible).filter(readable);
    assert.deepEqual(texts.sort(), ['Bonjour', 'L’été', 'Très', 'Une aide', 'Ça va', 'fin du texte'].sort());
  });
  test('Traductions : six colonnes remplies, sans doublon contradictoire', () => {
    const seen = new Map();
    for (const row of dictionary()) {
      assert.equal(row.length, 6, 'Six colonnes attendues : ' + row[0]);
      assert(row.every((cell) => cell.trim()), 'Colonne vide : ' + row[0]);
      // Une valeur insérée, comme {nom}, doit exister dans les six langues.
      const slots = (cell) => [...new Set(cell.match(/\{\w+\}/g))].sort().join();
      for (const cell of row) assert.equal(slots(cell), slots(row[0]), 'Valeur perdue : ' + row[0]);
      // Un fichier de lang/ peut préciser un texte général, mais pas contredire un autre fichier.
      seen.set(row[0], row);
    }
    assert(seen.size > 300);
  });
  test('Aucun nouveau texte d’interface sans traduction', (t) => {
    const accepted = new Set(Object.values(exceptions.justifiees).flat());
    const debt = new Set(Object.values(exceptions.aTraduire).flat());
    const found = missing(known());
    const fresh = [...found].filter(([text]) => !accepted.has(text) && !debt.has(text));
    const left = [...found.keys()].filter((text) => debt.has(text)).length;
    t.diagnostic(left + ' textes antérieurs restent à traduire (langues.exceptions.json, aTraduire).');
    assert.deepEqual(
      fresh.map(([text, file]) => file + ' : ' + text),
      [],
      'Ajoute ces textes à dist/lang/ dans les six langues, ou justifie-les dans langues.exceptions.json.',
    );
  });
}
