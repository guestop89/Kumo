'use strict';
// Journal des mises à jour : un bouton papier dans la barre du haut, à côté du trou de la salle de jeux.
const KumoJournal = (() => {
  const t = (s) => KumoI18n.t(s);
  const seen = 'kumo.journal';
  const log = [
    ['0.9.2', '2027-01-02', [
      ['TvMinimalPlay', 'Affichage en jeu refait', 'Maj + F1 l’ouvre par-dessus ton jeu : déplace les blocs, règle les volumes, regarde les partages, réponds aux messages. Ce que tu épingles reste visible en jouant.'],
      ['AudioWaveform', 'Voix nette', 'Un réseau de neurones efface clavier, souris, ventilateur et rue pendant que tu parles. Le bouton est dans la page du vocal.'],
      ['Volume2', 'Partage d’écran avec le son', 'Tes amis entendent ton jeu, avec un volume à part. Les voix de l’appel n’y passent pas.'],
      ['Monitor', 'Partage en 1080p à 60 images', 'Nouvelle qualité Maximale, débit plus haut pour les jeux, et le nombre de spectateurs sur ton partage.'],
      ['Gamepad2', 'Kumo sait quand tu quittes le jeu', 'L’affichage se cache dès qu’une autre fenêtre passe devant, et revient avec le jeu.'],
      ['ShieldCheck', 'Tes messages restent à toi', 'La discussion affichée en jeu n’apparaît pas dans tes partages d’écran.'],
    ]],
    ['0.9.1', '2026-12-29', [
      ['ScrollText', 'Journal des mises à jour', 'Ce bouton papier. Il garde l’explication de chaque version.'],
      ['Monitor', 'Plein écran des partages refait', 'Il ne coupe plus rien. Échap revient au vocal, les autres partages restent en petit en bas à gauche.'],
      ['Search', 'Zoom où tu veux', 'Molette, pincement ou double-clic sur une image ou un partage : le zoom part de l’endroit que tu vises.'],
      ['Video', 'Caméra en vocal', 'Un bouton dans la page du vocal. Elle est éteinte tant que tu ne cliques pas.'],
      ['Gamepad2', 'Vrai détecteur de jeux', 'Le jeu en cours s’affiche avec son image sur ton profil. Il faut l’application installée.'],
      ['TvMinimalPlay', 'Affichage par-dessus les jeux', 'Les personnes du vocal et les partages en petit pendant que tu joues. Il se coupe dans Voix et son.'],
      ['Bell', 'Notifications hors de Kumo', 'Un petit message avec un son, en haut à droite de l’écran, quand Kumo n’est pas devant toi.'],
      ['Music', 'Steam et Spotify', 'Lie ton profil Steam et montre ce que tu écoutes, depuis Paramètres, Confidentialité.'],
      ['Cloud', 'Petit nuage : 14 animations et un menu', 'Clic droit sur lui pour jouer. Il y a aussi cinq façons d’être KO et des scènes surprises.'],
      ['Sparkles', 'Nouveaux effets de souris', 'Sandy, Encre vivante, Constellation, et le curseur pixel en huit couleurs avec traînée arc-en-ciel.'],
      ['Star', 'Badges refaits', 'Des médailles avec une rareté. Mets tes préférés en avant depuis ta collection.'],
      ['Crown', 'Équipe Kumo', 'Cofondateurs, admins et modérateurs, avec annonces, avertissements et un tableau de qui peut faire quoi.'],
    ]],
    ['0.9.0', '2026-12-29', [
      ['Monitor', 'Plusieurs partages d’écran côte à côte dans le vocal'],
      ['Mic', 'Suppression de bruit et écoute de ton micro en direct'],
      ['Gamepad2', 'Snake, avec un mode infini, dans la salle de jeux'],
      ['Cloud', 'Un petit nuage à lancer, à habiller et à mettre KO'],
      ['Sparkles', 'De nouvelles animations un peu partout'],
    ]],
    ['0.8.51', '2026-12-28', [
      ['Cloud', 'Chat compagnon et petit nuage redessinés en pixels'],
      ['Heart', 'Le chat marche de face, de dos et de profil'],
    ]],
    ['0.8.5', '2026-12-28', [
      ['Gamepad2', 'Une salle de jeux derrière le mur, en haut à droite'],
      ['Palette', 'Thèmes refaits, dont Frutiger Aero en verre liquide et Colosse'],
      ['Sparkles', 'Onglet Spécial : chat, curseurs et nuage qui se balade'],
      ['Star', 'Pseudos et halos à débloquer avec ton niveau'],
      ['House', 'Kumo reste ouvert près de l’horloge, avec des raccourcis partout'],
    ]],
    ['0.8.3', '2026-12-28', [
      ['Bell', 'Effets de notification et d’arrivée en vocal'],
      ['MessageCircle', 'Points d’écriture à la couleur du statut'],
      ['Settings', 'Serveurs et soundboards à personnaliser'],
      ['Download', 'Mises à jour directement dans l’application'],
    ]],
  ];
  const known = () => { try { return localStorage.getItem(seen) || ''; } catch { return ''; } };
  const button = () => {
    const label = esc(t('Journal des mises à jour'));
    return `<button type="button" class="icon jo-papier" data-journal title="${label}" aria-label="${label}">${icon('ScrollText', 19)}${known() === log[0][0] ? '' : '<i class="jo-point"></i>'}</button>`;
  };
  function open() {
    const day = (d) => new Date(d + 'T12:00').toLocaleDateString(KumoI18n.code, { day: 'numeric', month: 'long', year: 'numeric' });
    modal(
      t('Journal des mises à jour'),
      `<div class="jo-liste">${log
        .map(
          ([version, date, lines], i) => `<details ${i ? '' : 'open'}><summary><strong translate="no">Kumo ${version}</strong><span>${esc(day(date))}</span>${version === currentRelease ? `<em>${esc(t('Ta version'))}</em>` : ''}</summary>
          <ul>${lines.map(([glyph, title, note]) => `<li>${icon(glyph, 18)}<div><strong>${esc(t(title))}</strong>${note ? `<p>${esc(t(note))}</p>` : ''}</div></li>`).join('')}</ul></details>`,
        )
        .join('')}</div>`,
      'jo-fenetre',
    );
    try { localStorage.setItem(seen, log[0][0]); } catch { /* Le point reviendra. */ }
    document.querySelector('.jo-point')?.remove();
  }
  document.addEventListener('click', (e) => e.target.closest?.('[data-journal]') && open());
  return { button, open, log };
})();
