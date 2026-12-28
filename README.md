# Kumo 0.8.4 · Alpha

Kumo est une messagerie pour Windows, Linux et le Web. Crée un espace pour tes amis, organise tes salons et partage une activité ou un appel.

**Version minimale pour se connecter au serveur Kumo : 0.8.2.** [Ouvrir Kumo dans le navigateur](https://kumo-entre-amis.topsiren2.chatgpt.site/v8/)


[Windows x64](https://kumo-entre-amis.topsiren2.chatgpt.site/updates/Kumo-0.8.4-Setup.exe) · [Linux x64](https://kumo-entre-amis.topsiren2.chatgpt.site/updates/Kumo-0.8.4-Linux-x64.run) · [AppImage](https://kumo-entre-amis.topsiren2.chatgpt.site/updates/Kumo-0.8.4-x86_64.AppImage) · [Empreintes SHA-256](https://kumo-entre-amis.topsiren2.chatgpt.site/updates/SHA256-0.8.4.txt)

## Installer Kumo

Ferme l’ancienne version avant l’installation. Garde une sauvegarde de ton profil.

- **Windows x64** · Lance `Kumo-0.8.4-Setup.exe`. Le programme ajoute des raccourcis au bureau et au menu Démarrer. Il n’est pas signé avec un certificat Authenticode.
- **Linux x64** · Rends `Kumo-0.8.4-Linux-x64.run` exécutable dans ses propriétés puis lance-le, ou utilise `sh Kumo-0.8.4-Linux-x64.run`. Le programme installe l’application dans ton espace utilisateur et ajoute un lanceur au menu.

## Première connexion

1. Crée ton compte avec un pseudo, un e-mail et un mot de passe. Conserve tes identifiants. Le service d’envoi des liens de récupération est en attente de configuration.
2. Choisis la langue de l’interface et, si tu le souhaites, tes pronoms. Modifie-les dans les paramètres. Certaines commandes et explications restent en français.
3. Depuis **Amis**, indique le pseudo de ton ami ou partage ton lien. Les invitations sont dans **Demandes**.
4. Les messages privés sont chiffrés de bout en bout automatiquement, avec ton mot de passe. Crée une clé de secours pour pouvoir les retrouver en cas d’oubli.

L’hébergement fonctionne indépendamment du PC du créateur du salon. Les comptes locaux des anciennes installations restent sur leur appareil. Les appels directs dépendent du réseau des participants. Le serveur public de `serveur/` fournit un relais STUN/TURN. Le partage local n’en utilise pas.

## Conversations

- Crée des serveurs depuis le bouton **+** et organise les salons en catégories. Glisse un salon pour le déplacer ou utilise **Alt + ↑ / ↓**.
- Crée un groupe depuis **Amis**, ajoute des réactions ou lance un sondage pour choisir une date.
- En vocal, clique sur le moniteur pour choisir une fenêtre à partager. La boîte à sons permet de garder trois extraits personnels et de découvrir les sons du serveur.
- **Ctrl + K** recherche des messages. **Ctrl + N** ouvre une autre fenêtre.

## Navigation et profils

Dans **Paramètres → Apparence**, place la barre à gauche, à droite, en haut ou en bas. La barre horizontale peut afficher les noms des serveurs sur ordinateur. La molette fait défiler les serveurs. Clique sur un avatar pour ouvrir le grand profil. La bio entière, les activités partagées et les notes sont accessibles dans la fiche. Un clic sur un badge ouvre la collection, avec ses conditions, ses dates connues et la progression. Le badge OG sera accessible pendant les quatorze premiers jours suivant la réouverture. Appuie sur **Échap** pour revenir.

## Activité et partage

Ouvre **Activité** avec l’icône des ondes près du logo. Choisis 7 jours, 30 jours ou **Total**. Les totaux incluent les durées disponibles lors de la mise à jour, puis les nouveaux cumuls. Seuls les 30 derniers jours gardent leur détail. Le décompte des messages, images et réactions repose sur les conversations encore accessibles. Survole une barre pour consulter le détail de la journée.

- Les durées et moyennes sont locales au compte sur cet appareil. Le temps sur Kumo inclut les périodes où la fenêtre reste ouverte en arrière-plan. Le vocal compte pendant la connexion au salon, y compris en sourdine. La diffusion compte uniquement quand ton écran est partagé. Ces temps peuvent se chevaucher. La moyenne inclut les jours sans utilisation depuis le début du relevé dans la période, y compris la journée en cours. Les veilles et suspensions prolongées peuvent entraîner un sous-comptage.
- Les périodes déjà effacées ne peuvent pas être reconstituées. Tu peux suspendre le suivi ou effacer les relevés. Les titres écoutés ne figurent pas dans l’historique.
- Le partage en direct est désactivé par défaut. Active **Afficher mon activité**, puis **Musique en cours**, **Jeux en cours** ou **Vocal et partage d’écran**. Seuls tes amis acceptés peuvent recevoir ces informations en direct. Le statut libre du profil suit les réglages de visibilité du profil. Tu peux masquer l’activité des autres séparément.
- La musique utilise les métadonnées des lecteurs compatibles MPRIS sous Linux (playerctl ou busctl) et des sessions multimédias Windows via Windows PowerShell. Le titre d’une vidéo peut aussi apparaître. Un lecteur qui n’expose pas ses métadonnées ne sera pas détecté.
- Les pochettes ont leur propre interrupteur. Sous Windows, Kumo lit la miniature fournie par le lecteur. Sous Linux, il peut télécharger une pochette Spotify à partir de son identifiant sur `i.scdn.co`, qui reçoit alors ton adresse IP. En l’absence de pochette compatible, un disque remplace l’image. Les miniatures sont envoyées aux amis pendant l’écoute et ne sont pas enregistrées dans la base.
- Sur ordinateur, Kumo détecte les applications connues et utilise aussi les manifestes Steam disponibles. Si un titre manque, utilise **Mes jeux personnalisés** pour définir jusqu’à douze correspondances locales. Évite les processus génériques comme `java`, partagés entre plusieurs applications. Seul le titre choisi est partagé avec tes amis. Jeu et écoute sont mesurés quand le partage correspondant est actif, avec un échantillonnage toutes les huit secondes. Un jeu en arrière-plan peut être comptabilisé.
- En vocal, clique sur le moniteur puis choisis explicitement une fenêtre ou un écran. Tous les participants actuels et futurs du salon peuvent voir la diffusion. Le son système est exclu. Clique à nouveau pour arrêter. La réception nécessite une connexion WebRTC directe.

## Profil et réglages

- **Paramètres → Profil** permet de choisir une photo, une bannière, une couleur, un nom, une bio, une activité, un statut et un badge de langue. Les images sont recadrées et redimensionnées sur ton appareil. L’identifiant K reste fixe quand tu changes de nom. Le choix de langue est un badge public. Le choix de langue de l’interface est indépendant du badge.
- Survole le badge d’ancienneté ou sélectionne-le au clavier pour connaître le nombre d’années révolues et la date d’inscription. Pour les comptes antérieurs à la 0.4.0, la date d’origine n’était pas enregistrée. Kumo indique une ancienneté minimale à partir du premier message conservé ou du début du suivi.
- Ton propre profil s’ouvre sur **Personnaliser** : bulle du jour (elle disparaît après 24 heures), deux couleurs, cadres gratuits et jeux favoris.
- Clique sur un profil pour enregistrer une note personnelle. Seul ton compte reçoit cette note via l’application. Les notes ne sont pas chiffrées de bout en bout et restent lisibles dans les fichiers de l’hôte.
- **Ctrl + ,** ouvre les paramètres. Tu peux modifier la confidentialité, l’apparence, la taille du texte, le contraste, les animations, les notifications, l’envoi au clavier, le volume et le traitement du micro. Les options de la page Voix et son précisent quand elles prennent effet.
- Dans **Amis**, recherche un pseudo, affiche les personnes en ligne, les demandes reçues ou envoyées et les comptes bloqués. Utilise l’étoile pour placer une conversation en favori. Le blocage met fin à l’amitié et empêche les demandes dans les deux sens. Les salons partagés restent communs.

## Gérer un serveur ou toute la messagerie

- La **roue** près du nom d’un serveur ouvre ses réglages en plein écran : profil, salons, rôles, membres, invitations, exclusions, journal et zone de danger. La petite roue de chaque salon règle son nom, sa catégorie, ses accès, sa couleur et, en vocal, le nombre maximal de participants. Le serveur refuse une place en trop.
- La **couronne** ouvre le panneau du fondateur. Il gère les comptes, les serveurs, les badges, les politiques et le lien de dons. Écris `/` dans sa recherche pour voir les commandes au clavier. Les 400 dernières actions sont conservées dans le journal.
- Le fondateur peut nommer des **modérateurs**. Ils peuvent bannir, suspendre, exclure d’un serveur, supprimer un message et gérer les rôles, jamais contre le fondateur ou un autre modérateur. Ils ne lèvent pas une sanction du fondateur.
- Le fondateur peut lire les messages des salons de serveur. Les modérateurs lisent seulement les salons sans accès limité. **Les messages privés et les groupes ne sont jamais consultables depuis ce panneau**, et aucun mot de passe n’y apparaît.
- **Soutenir Kumo** affiche le domaine choisi par le fondateur, puis l’ouvre dans le navigateur. Kumo n’encaisse aucun paiement. Les cœurs de donateur sont attribués à la main.

## Choisir une apparence

Clique sur **Apparence**, essaie un thème, règle la visibilité du décor et choisis **Appliquer**. **Annuler** restaure le choix précédent. Kumo retient les préférences par compte sur l’appareil. La page de connexion affiche le dernier thème appliqué. Le thème Galaxy initial n’est remplacé qu’après un choix.

**Galaxy** garde le ciel étoilé historique et des tons bleu nuit. **Liquid Frutiger** propose des bulles et du verre translucide, **Dark Matter** un trou noir animé, **Light** une palette gris perle et **Neko** des chats au crépuscule. **Nuit** se limite à des gris neutres, sans décor, flou ni animation. **Save** coupe les effets et privilégie la police système. Chaque thème, sauf Galaxy et Perso, propose une option qui lui est propre sous la grille. **Perso** permet de choisir une image locale, des couleurs, les polices et les arrondis, de partir d’une palette prête, puis d’exporter ou d’importer le résultat. L’image personnelle d’un compte reste sur cet appareil.

Au démarrage, la mascotte change de chorégraphie. Envoie `/sana` seul dans une discussion pour lancer une ronde de nuages, d’étoiles et de planètes, relançable sans attente, sur les écrans qui consultent le fil. L’effet respecte les animations réduites, le thème Save, le mode occupé et les salons silencieux. Il s’interrompt avec **Échap** ou **Passer**. Il ne se rejoue pas à la lecture de l’historique.

## Mises à jour

Clique sur **Mises à jour** à l’écran de connexion ou sur l’icône circulaire de la barre de navigation. À partir de la version 0.4.0, Kumo consulte son canal au démarrage, au retour au premier plan et toutes les minutes. La détection d’une version plus récente avec signature valide bloque l’interface et le partage. L’installation se lance par un clic et redémarre Kumo. Le paquet validé est conservé pour permettre l’installation hors ligne. Si le canal est inaccessible ou absent, une version encore inconnue ne peut pas être détectée. Les comptes sont stockés séparément.

Le fichier signé se trouve par défaut dans `~/.local/share/kumo/releases/latest.json` sous Linux ou `%LOCALAPPDATA%\kumo\releases\latest.json` sous Windows. Quand un serveur Kumo est choisi, l’application prend les paquets signés sur ce serveur : voir [Publier une mise à jour](serveur/LISEZ-MOI.md). Le projet peut produire de nouvelles versions via `node release.cjs`. Avant une publication, augmente la version dans `package.json`, `dist/version.json` et `dist/entry.js`, puis exécute `node --test`. Le premier lancement de l’outil de publication a créé une clé Ed25519 privée dans le dossier de configuration utilisateur `kumo-release`. Elle reste sur le poste de publication. La clé publique `release.pub` est distribuée avec l’application.

Pour utiliser un canal distant, l’éditeur peut héberger le même fichier signé et fournir son URL HTTPS via la variable d’environnement `KUMO_UPDATE_URL`. Aucun canal Internet public n’est configuré par défaut. Les mises à jour concernent les fichiers de Kumo. Le moteur Electron est installé séparément. Dans le navigateur, le bouton consulte la version du serveur et exige un rechargement en cas de version plus récente. Le serveur refuse les requêtes des anciens clients.

## Publier une mise à jour

Sur l'ordinateur qui possède la clé de signature (`~/.config/kumo-release/signing.pem`) :

```sh
node release.cjs --github                     # signe et prépare mises-a-jour/
git add mises-a-jour && git commit -m "Publication" && git push
```

Les mises à jour signées sont proposées dans Kumo. Pour une ancienne AppImage en lecture seule, télécharge la nouvelle AppImage. Si FUSE est indisponible, lance-la avec `APPIMAGE_EXTRACT_AND_RUN=1 ./Kumo-0.8.4-x86_64.AppImage`.
```sh
node release.cjs --pont074 ~/.local/share/kumo/releases/required.json
```

puis relance Kumo.

## Nouveautés de la 0.8

Refonte de Kumo 0.7.4, en gardant ses comptes, ses niveaux et ses serveurs.

- **Messages** : titres `#`, mise en forme, spoilers, citations, dates comme sur Discord, « en train d’écrire », mentions @ (et @everyone sous permission), fils de discussion, notifications système, raccourcis modifiables, `/sana` sans attente.
- **Médias** : fichiers de tout type, téléchargement des images, recherche de GIF (clé à configurer sur le serveur), stickers et émojis de serveur, animés ou non.
- **Progression** : niveaux plus durs avec emblèmes, quêtes du jour, flamme quotidienne, succès, badges ronds avec drapeaux, badge Nouvel An 2027 (1er janvier, 00:00 à 00:10, heure de Paris).
- **Apparence** : thèmes retravaillés (Galaxy inchangé), nouveau thème sombre « Nuit », page de profil, couleurs de profil, bulle du jour, boutique et inventaire de cadres gratuits.
- **Compte et voix** : rester connecté, messages privés chiffrés sans phrase à retenir, mises à jour servies par ton serveur Kumo, sons +20 %, réglages de qualité vocale, effets d’appel. Les appels privés et la vue du salon vocal de la 0.7.4 sont conservés.
- **Serveur** : beaucoup plus rapide (seules les différences sont envoyées), installable sur ta propre machine (`serveur/`).

À la première connexion d’un compte 0.7.4, ses niveaux, sa flamme, son statut, ses cadres et ses messages privés sont repris automatiquement.

## Serveur public

Le dossier [`serveur/`](serveur/LISEZ-MOI.md) installe un serveur Kumo indépendant sur ta propre machine, avec HTTPS, relais vocal et sauvegardes. Le client de bureau demande l’adresse du serveur à la première connexion. Pour la fournir d’avance à tes amis, renseigne `dist/server.json` avant de préparer l’application.

## Développement

Le client de bureau utilise Electron 45. Lance `electron .` depuis la racine du projet. Les tests se lancent avec `node --test` sous Node.js 22 ou plus récent. La commande `node server.cjs` démarre un serveur de développement local avec ses propres données.

[Illustration et licences](IMAGES.md)
