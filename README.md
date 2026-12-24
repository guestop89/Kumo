# Kumo 0.6.4 · Pré-alpha

Kumo est une messagerie en français pour Windows, Linux et le Web. Retrouve tes amis, tes groupes et tes salons depuis l’application, même si vous êtes sur des réseaux différents.

[**Télécharger la dernière version**](https://github.com/guestop89/Kumo/releases/latest) · [**Ouvrir Kumo sur le Web**](https://kumo-entre-amis.topsiren2.chatgpt.site/) · [Chiffrement des messages privés](CHIFFREMENT.md)

## Premiers pas

1. Sélectionne **Créer un compte**. Indique ton pseudo, ton e-mail, ta langue et ton mot de passe. Conserve ta clé de secours en lieu sûr. **Mot de passe oublié** utilise cette clé à usage unique. Le service ne vérifie pas les adresses et n’envoie pas d’e-mail. Pour te reconnecter, utilise ton e-mail ou ton pseudo et ton mot de passe.
2. Dans **Amis**, indique le pseudo de ton ami ou partage **Copier mon lien d’ami**. La personne qui reçoit une demande la retrouve dans **Demandes**.
3. Pour discuter à plusieurs, crée un groupe ou invite tes amis dans un salon. Pour les messages privés, chacun active ses clés avec une phrase secrète de 12 caractères minimum. Conserve-la précieusement.
4. Clique sur ton avatar pour ouvrir ta fiche ou sur l’engrenage pour les réglages.

Le service en ligne fonctionne indépendamment du PC de la personne qui a créé le salon. Les appels directs dépendent du réseau des participants. Aucun relais TURN n’est fourni.

## Installation

- **Windows x64** · Extrais toute l’archive ZIP dans un dossier accessible en écriture. Lance `Kumo.exe`. Le script facultatif `Installer-raccourcis.cmd` ajoute les raccourcis. Le fichier exécutable ne porte pas de signature Authenticode.
- **Linux x64** · Extrais l’archive `tar.gz` puis lance `./kumo`. Le script facultatif `Installer-raccourci.sh` crée le lanceur du bureau.

Ferme l’ancienne version avant de démarrer la nouvelle et conserve une sauvegarde de ton profil. Le fichier SHA256 accompagne les deux archives.

## Mode local

**Utiliser le mode local** sur la page de connexion ouvre les comptes conservés sur cet ordinateur. Les comptes, mots de passe et conversations des anciennes installations restent sur le PC. Ils ne sont jamais transférés automatiquement au service en ligne. Pour rejoindre tes contacts en ligne, clique sur **Se connecter en ligne** dans Amis.

## Conversations

- Crée des serveurs depuis le bouton **+** et organise les salons en catégories. Glisse un salon pour le déplacer ou utilise **Alt + ↑ / ↓**.
- Crée un groupe depuis **Amis**, ajoute des réactions ou lance un sondage pour choisir une date.
- En vocal, clique sur le moniteur pour choisir une fenêtre à partager. La boîte à sons permet de garder trois extraits personnels et de découvrir les sons du serveur.
- **Ctrl + K** recherche des messages. **Ctrl + N** ouvre une autre fenêtre.

## Navigation et profils

Dans **Paramètres → Apparence**, place la barre à gauche, à droite, en haut ou en bas. La barre horizontale peut afficher les noms des serveurs sur ordinateur. La molette fait défiler les serveurs. Clique sur un avatar pour ouvrir le grand profil. La bio entière, les activités partagées et les notes sont accessibles dans la fiche. Un clic sur un badge ouvre la collection, avec ses conditions, ses dates connues et la progression. Les sept nouveaux objectifs commencent à la mise à jour. Appuie sur **Échap** pour revenir.

## Activité et partage

Ouvre **Activité** avec l’icône des ondes près du logo. Choisis 7 jours, 30 jours ou **Total**. Les totaux incluent les durées disponibles lors de la mise à jour, puis les nouveaux cumuls. Seuls les 30 derniers jours gardent leur détail. Le décompte des messages, images et réactions repose sur les conversations encore accessibles. Survole une barre pour consulter le détail de la journée.

- Les durées et moyennes sont locales au compte sur cet appareil. Le temps sur Kumo correspond à la fenêtre au premier plan. Le vocal compte pendant la connexion au salon, y compris en sourdine. La diffusion compte uniquement quand ton écran est partagé. Ces temps peuvent se chevaucher. La moyenne inclut les jours sans utilisation depuis le début du relevé dans la période, y compris la journée en cours. Les veilles et suspensions prolongées peuvent entraîner un sous-comptage.
- Les périodes déjà effacées avant la 0.6 ne peuvent pas être reconstituées. Tu peux le suspendre ou effacer les relevés. Les titres écoutés ne figurent pas dans l’historique.
- Le partage en direct est désactivé par défaut. Active **Afficher mon activité**, puis **Musique en cours**, **Jeux en cours** ou **Vocal et partage d’écran**. Seuls tes amis acceptés peuvent recevoir ces informations en direct. Le statut libre du profil suit les réglages de visibilité du profil. Tu peux masquer l’activité des autres séparément.
- La musique utilise les métadonnées des lecteurs compatibles MPRIS sous Linux (playerctl ou busctl) et des sessions multimédias Windows via Windows PowerShell. Le titre d’une vidéo peut aussi apparaître. Un lecteur qui n’expose pas ses métadonnées ne sera pas détecté.
- Les pochettes ont leur propre interrupteur. Sous Windows, Kumo lit la miniature fournie par le lecteur. Sous Linux, il peut télécharger une pochette Spotify à partir de son identifiant sur `i.scdn.co`, qui reçoit alors ton adresse IP. En l’absence de pochette compatible, un disque remplace l’image. Les miniatures sont envoyées aux amis pendant l’écoute et ne sont pas enregistrées dans la base.
- Sur ordinateur, les jeux sont reconnus par le nom du processus parmi les programmes du compte système. Si un titre manque, utilise **Mes jeux personnalisés** pour définir jusqu’à douze correspondances locales. Évite les processus génériques comme `java`, partagés entre plusieurs applications. Seul le titre choisi est partagé avec tes amis. Jeu et écoute sont mesurés quand le partage correspondant est actif, avec un échantillonnage toutes les huit secondes. Un jeu en arrière-plan peut être comptabilisé.
- En vocal, clique sur le moniteur puis choisis explicitement une fenêtre ou un écran. Tous les participants actuels et futurs du salon peuvent voir la diffusion. Le son système est exclu. Clique à nouveau pour arrêter. La réception nécessite une connexion WebRTC directe.

## Profil et réglages

- **Paramètres → Profil** permet de choisir une photo, une bannière, une couleur, un nom, une bio, une activité, un statut et un badge de langue. Les images sont recadrées et redimensionnées sur ton appareil. L’identifiant K reste fixe quand tu changes de nom. Le choix de langue est un badge public. L’interface reste en français.
- Survole le badge d’ancienneté ou sélectionne-le au clavier pour connaître le nombre d’années révolues et la date d’inscription. Pour les comptes antérieurs à la 0.4.0, la date d’origine n’était pas enregistrée. Kumo indique une ancienneté minimale à partir du premier message conservé ou du début du suivi.
- Clique sur un profil pour enregistrer une note personnelle. Seul ton compte reçoit cette note via l’application. Les notes ne sont pas chiffrées de bout en bout et restent lisibles dans les fichiers de l’hôte.
- **Ctrl + ,** ouvre les paramètres. Tu peux modifier la confidentialité, l’apparence, la taille du texte, le contraste, les animations, les notifications, l’envoi au clavier, le volume et le traitement du micro. Les options de la page Voix et son précisent quand elles prennent effet.
- Dans **Amis**, recherche un pseudo, affiche les personnes en ligne, les demandes reçues ou envoyées et les comptes bloqués. Utilise l’étoile pour placer une conversation en favori. Le blocage met fin à l’amitié et empêche les demandes dans les deux sens. Les salons partagés restent communs.

## Choisir une apparence

Clique sur **Apparence**, essaie un thème, règle la visibilité du décor et choisis **Appliquer**. **Annuler** restaure le choix précédent. Kumo retient les préférences par compte sur l’appareil. La page de connexion affiche le dernier thème appliqué. Le thème Galaxy initial n’est remplacé qu’après un choix.

**Galaxy** garde le ciel étoilé historique et des tons bleu nuit. **Liquid Frutiger** propose des bulles et du verre translucide, **Dark Matter** un trou noir animé, **Light** une palette gris perle et **Neko** des chats au crépuscule. **Save** coupe les effets et privilégie la police système. **Perso** permet de choisir une image locale, des couleurs, les polices et les arrondis. L’image personnelle d’un compte reste sur cet appareil.

Au démarrage, la mascotte change de chorégraphie. Envoie `/sana` seul dans une discussion pour lancer une pluie d’étoiles sur les écrans qui consultent le fil. L’effet respecte les animations réduites, le thème Save, le mode occupé et les salons silencieux. Il s’interrompt avec **Échap** ou **Passer**. Il ne se rejoue pas à la lecture de l’historique.

## Mises à jour

Clique sur **Mises à jour** à l’écran de connexion ou sur l’icône circulaire de la barre de navigation. À partir de la version 0.4.0, Kumo consulte son canal au démarrage, au retour au premier plan et toutes les minutes. La détection d’une version plus récente avec signature valide bloque l’interface et le partage. L’installation se lance par un clic et redémarre Kumo. Le paquet validé est conservé pour permettre l’installation hors ligne. Si le canal est inaccessible ou absent, une version encore inconnue ne peut pas être détectée. Les comptes sont stockés séparément.

Le fichier signé se trouve par défaut dans `~/.local/share/kumo/releases/latest.json` sous Linux ou `%LOCALAPPDATA%\kumo\releases\latest.json` sous Windows. Le projet peut produire de nouvelles versions via `node release.cjs`. Avant une publication, augmente la version dans `package.json`, `dist/version.json` et `dist/entry.js`, puis exécute `node --test`. Le premier lancement de l’outil de publication a créé une clé Ed25519 privée dans le dossier de configuration utilisateur `kumo-release`. Elle reste sur le poste de publication. La clé publique `release.pub` est distribuée avec l’application.

Pour utiliser un canal distant, l’éditeur peut héberger le même fichier signé et fournir son URL HTTPS via la variable d’environnement `KUMO_UPDATE_URL`. Aucun canal Internet public n’est configuré par défaut. Les mises à jour concernent les fichiers de Kumo. Le moteur Electron est installé séparément. Dans le navigateur, le bouton consulte la version du serveur et exige un rechargement en cas de version plus récente. Le serveur refuse les requêtes des anciens clients.

## Développement

Le client de bureau utilise Electron 45. Lance `electron .` depuis la racine du projet. Les tests se lancent avec `node --test` sous Node.js 22 ou plus récent. La commande `node server.cjs` démarre un serveur de développement local avec ses propres données.

[Illustration et licences](IMAGES.md)
