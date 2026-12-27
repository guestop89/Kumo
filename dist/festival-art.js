'use strict';
// Dessins originaux de la surprise /sana : mascottes nuages, étoiles, planètes et ciel de Kumo.
// SVG écrits à la main, servis en data: pour ne rien télécharger.
const KumoFestivalArt = (() => {
  const wrap = (body, box = '0 0 64 64') =>
    'data:image/svg+xml,' +
    encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="160" height="160" fill="none">${body}</svg>`);
  const puff = 'M17 48C5 48 4 32 15 30a16 16 0 0 1 31-2 11 11 0 0 1 2 20Z';
  const eyes = '<path d="M25 33v5m13-5v5" stroke="#364fbd" stroke-linecap="round" stroke-width="4"/>';
  const cheeks = '<ellipse cx="20" cy="41" rx="3" ry="1.8" fill="#ffb3d1"/><ellipse cx="43" cy="41" rx="3" ry="1.8" fill="#ffb3d1"/>';
  const mouth = '<path d="M28 40q3.500 4 7 0" stroke="#364fbd" stroke-width="2" stroke-linecap="round"/>';
  const cloud = (face, extra = '', tone = ['#fff', '#cfdcff'], id = 'a') =>
    wrap(
      `<defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${tone[0]}"/><stop offset="1" stop-color="${tone[1]}"/></linearGradient></defs><path d="${puff}" fill="url(#${id})"/>${face}${extra}`,
    );
  const star = (fill, edge, face = '') =>
    wrap(
      `<path d="M32 5c3 0 6 14 9 17s17 3 18 6-11 11-12 15 4 17 1 19-13-7-16-7-13 9-16 7 2-15 1-19S4 31 5 28s15-3 18-6 6-17 9-17Z" fill="${fill}" stroke="${edge}" stroke-width="2.5" stroke-linejoin="round"/>${face}`,
    );
  const spark = (fill) => wrap(`<path d="M32 3q3 26 29 29-26 3-29 29-3-26-29-29 26-3 29-29Z" fill="${fill}"/>`);
  const small = '<path d="M26 31v4m12-4v4" stroke="#5a3a12" stroke-width="3.500" stroke-linecap="round"/><path d="M29 38q3 3 6 0" stroke="#5a3a12" stroke-width="2" stroke-linecap="round"/>';
  const images = {
    kumo: cloud(eyes + cheeks + mouth),
    wink: cloud('<path d="M25 33v5" stroke="#364fbd" stroke-linecap="round" stroke-width="4"/><path d="M35 36q3-3 6 0" stroke="#364fbd" stroke-width="2.600" stroke-linecap="round"/>' + cheeks + '<path d="M28 40q3.500 6 7 0Z" fill="#364fbd"/>', '', ['#fff', '#e6d4ff'], 'b'),
    wow: cloud('<circle cx="25" cy="35" r="3.200" fill="#364fbd"/><circle cx="38" cy="35" r="3.200" fill="#364fbd"/><circle cx="26" cy="34" r="1" fill="#fff"/><circle cx="39" cy="34" r="1" fill="#fff"/><ellipse cx="31.500" cy="42" rx="2.200" ry="2.800" fill="#364fbd"/>' + cheeks, '', ['#fff', '#c5f0ff'], 'c'),
    sleepy: cloud('<path d="M22 36q3 3 6 0m7 0q3 3 6 0" stroke="#364fbd" stroke-width="2.600" stroke-linecap="round"/>' + cheeks, '<path d="M48 8h7l-7 8h7M41 19h4l-4 5h4" stroke="#ffe39a" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>', ['#fff', '#d2d8f5'], 'd'),
    party: cloud(eyes + cheeks + mouth, '<path d="M24 23 34 4l8 19Z" fill="#ff8fbf"/><path d="m29 14 9 3m-12 3 14 2" stroke="#fff3c4" stroke-width="2.500"/><circle cx="34" cy="5" r="3.500" fill="#ffe39a"/>', ['#fff', '#ffd9ea'], 'e'),
    rain: cloud(eyes + mouth, '<path d="M20 52v6M31 53v8M42 52v6" stroke="#8fd0ff" stroke-width="3" stroke-linecap="round"/>', ['#f1f6ff', '#aebfea'], 'f'),
    star: star('#ffe08a', '#ffb84d', small),
    pink: star('#ffb7d8', '#ff7fb6', small.replaceAll('#5a3a12', '#7a2450')),
    mint: star('#b8f5dc', '#5fd3a8'),
    spark: spark('#fff6d6'),
    blue: spark('#a9d4ff'),
    comet: wrap('<path d="M4 6 42 36l-8 9Z" fill="#8fb4ff" opacity=".55"/><path d="M14 4 47 34l-6 8Z" fill="#cfe0ff" opacity=".6"/><path d="M45 31q3 9 13 12-9 4-10 14-6-8-15-8 7-7 5-16 4 2 7-2Z" fill="#ffe9a8" stroke="#ffc65c" stroke-width="2" stroke-linejoin="round"/>'),
    saturn: wrap('<defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#ffd3a1"/><stop offset="1" stop-color="#e67fa8"/></linearGradient></defs><circle cx="32" cy="32" r="17" fill="url(#g)"/><path d="M17 26q15 6 30-2M17 38q14 5 29 0" stroke="#fff" stroke-opacity=".45" stroke-width="2.500"/><path d="M16 38C5 45 3 50 6 51c6 3 48-19 52-26 2-4-4-4-12-2" stroke="#ffe7b0" stroke-width="4" stroke-linecap="round"/>'),
    ocean: wrap('<defs><linearGradient id="h" x2="1" y2="1"><stop stop-color="#7be3ff"/><stop offset="1" stop-color="#4a63e8"/></linearGradient></defs><circle cx="32" cy="32" r="22" fill="url(#h)"/><path d="M13 27q8-9 15-3t12-3q5-4 8 0M15 42q9-7 16-1t17-4" stroke="#d9fbff" stroke-opacity=".75" stroke-width="4" stroke-linecap="round"/>'),
    violet: wrap('<defs><linearGradient id="i" x2="1" y2="1"><stop stop-color="#cba6ff"/><stop offset="1" stop-color="#6a3fd0"/></linearGradient></defs><circle cx="32" cy="32" r="21" fill="url(#i)"/><circle cx="24" cy="25" r="5" fill="#5730b4" opacity=".45"/><circle cx="41" cy="35" r="7" fill="#5730b4" opacity=".4"/><circle cx="27" cy="43" r="3" fill="#5730b4" opacity=".45"/>'),
    moon: wrap('<path d="M42 6a27 27 0 1 0 16 38A23 23 0 0 1 42 6Z" fill="#ffeeb5" stroke="#ffd06b" stroke-width="2"/><path d="M22 34q3 3 6 0" stroke="#8a6420" stroke-width="2.400" stroke-linecap="round"/><circle cx="33" cy="47" r="2.500" fill="#ffd06b"/>'),
    rainbow: wrap('<path d="M8 48a24 24 0 0 1 48 0" stroke="#ff9cc2" stroke-width="5"/><path d="M13 48a19 19 0 0 1 38 0" stroke="#ffe08a" stroke-width="5"/><path d="M18 48a14 14 0 0 1 28 0" stroke="#8fd8ff" stroke-width="5"/><path d="M5 54a6 6 0 0 1 4-10 7 7 0 0 1 13 3 5 5 0 0 1 0 8ZM42 54a6 6 0 0 1 3-9 7 7 0 0 1 13 1 5 5 0 0 1 1 8Z" fill="#fff"/>'),
    balloon: wrap('<path d="M32 4c13 0 18 9 18 18 0 11-10 17-18 23-8-6-18-12-18-23C14 13 19 4 32 4Z" fill="#a78bff"/><path d="M32 4c5 0 8 9 8 18 0 10-4 17-8 23-4-6-8-13-8-23 0-9 3-18 8-18Z" fill="#ffd9ea"/><path d="M27 44v7m10-7v7" stroke="#fff" stroke-width="1.500"/><rect x="25" y="51" width="14" height="9" rx="3" fill="#ffc46b"/>'),
  };
  return Object.freeze({
    images,
    // Les mascottes sont plus grandes et plus fréquentes que le reste.
    heroes: ['kumo', 'wink', 'wow', 'sleepy', 'party', 'rain'],
    sky: ['star', 'pink', 'mint', 'spark', 'blue', 'comet', 'saturn', 'ocean', 'violet', 'moon', 'rainbow', 'balloon'],
  });
})();
