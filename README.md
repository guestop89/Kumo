# Kumo 0.6.2 · Pré-alpha

Kumo est une messagerie en français pour petits groupes. Chaque hôte gère ses comptes, ses salons et ses conversations. Le premier lancement utilise le thème Galaxy, sans profil fictif ni conversation de démonstration.

[Versions Windows et Linux](https://github.com/guestop89/Kumo/releases) · [Guide du chiffrement](CHIFFREMENT.md)

Cette pré-alpha change l’organisation des salons et ajoute les sons et les badges aux données de l’hôte. Avant de tester sur un hôte existant, conserve une copie du dossier de profil une fois Kumo fermé. Une ancienne version ne connaît pas les nouveaux réglages.

## Discuter à distance

**[Kumo Internet](https://kumo-entre-amis.topsiren2.chatgpt.site/)** ouvre dans le navigateur une instance hébergée distincte basée sur la 0.5.1. Chacun se connecte avec ChatGPT puis crée un pseudo sur cette instance. Utilise **Amis → Copier mon lien d’ami** ou indique ton pseudo à tes proches. Les comptes et les messages du PC ne sont pas transférés. Le vocal direct dépend des réseaux des participants. Aucun relais TURN n’est fourni.

## Organiser un serveur

Clique sur la roue dentée de la bannière pour accéder aux onglets **Général**, **Salons**, **Rôles** et **Membres**.

- Le propriétaire et les administrateurs du serveur peuvent renommer un salon par clic droit, le déplacer par glisser-déposer ou avec **Alt + ↑ / ↓**. Les flèches dans **Salons** permettent aussi de le faire au toucher. Une catégorie peut mélanger salons textuels et vocaux. Le déplacement conserve le type du salon et ses messages. Choisis une couleur de serveur, une couleur de catégorie et au besoin une couleur par salon. Pour retirer une catégorie, déplace d’abord ses salons. Garde au moins un salon textuel ouvert à tous.
- Dans **Rôles**, règle les droits communs, puis crée des rôles colorés. Les permissions des rôles se cumulent. Leur ordre détermine le badge principal et la hiérarchie des exclusions. Le propriétaire est le seul à pouvoir nommer des administrateurs du serveur.
- Dans **Membres**, sélectionne un compte et coche ses rôles. Vérifie l’aperçu des salons accessibles avant d’enregistrer. Dans la fiche d’un salon, choisis qui peut le voir et qui peut écrire. Les administrateurs du serveur ont accès à tous ses salons.
- Le rôle administrateur d’un serveur reste limité à ce serveur. Le badge **ADMIN** de Kumo donne accès à l’administration de l’hôte.

## Vocal et soundboard

- Dans la liste du vocal, clique sur un participant pour régler son volume local. Un administrateur du serveur peut aussi bloquer son micro ou le placer en sourdine, y compris depuis **Membres**. La sourdine bloque l’émission et l’écoute. Les restrictions persistent à la reconnexion. Leur retrait ne rouvre pas automatiquement le micro.
- Ouvre **Soundboard** dans les réglages du serveur ou via la note de musique pendant un appel. Trois sons personnels et seize sons partagés par serveur sont disponibles. Les administrateurs du serveur gèrent la collection commune. Choisis une piste compatible avec ton appareil, par exemple un MP4 contenant du son, de 8 Mo et 60 secondes maximum. Sélectionne jusqu’à cinq secondes et écoute l’extrait avant de valider.
- Le serveur conserve l’extrait audio mono et son nom. La vidéo d’origine reste sur ton ordinateur. Un son personnel est accessible à son propriétaire puis audible par les autres participants lors de sa diffusion. Le volume du soundboard peut être réglé à zéro. Un délai empêche la superposition des sons.

## Navigation et profils

Dans **Paramètres → Apparence**, place la barre à gauche, à droite, en haut ou en bas. La barre horizontale peut afficher les noms des serveurs sur ordinateur. La molette fait défiler les serveurs. Clique sur un avatar pour ouvrir le grand profil. La bio entière, les activités partagées, les rôles et les notes sont accessibles dans la fiche. Un clic sur un badge ouvre la collection, avec ses conditions, ses dates connues et la progression. Les sept nouveaux objectifs commencent à la mise à jour. Appuie sur **Échap** pour revenir.

## Activité et partage

Ouvre **Activité** avec l’icône des ondes près du logo. Choisis 7 jours, 30 jours ou **Total**. Les totaux incluent les durées disponibles lors de la mise à jour, puis les nouveaux cumuls. Seuls les 30 derniers jours gardent leur détail. Le décompte des messages, images et réactions repose sur les conversations encore accessibles. Survole une barre pour consulter le détail de la journée.

- Les durées et moyennes sont locales au compte sur cet appareil. Le temps sur Kumo correspond à la fenêtre au premier plan. Le vocal compte pendant la connexion au salon, y compris en sourdine. La diffusion compte uniquement quand ton écran est partagé. Ces temps peuvent se chevaucher. La moyenne inclut les jours sans utilisation depuis le début du relevé dans la période, y compris la journée en cours. Les veilles et suspensions prolongées peuvent entraîner un sous-comptage.
- Les périodes déjà effacées avant la 0.6 ne peuvent pas être reconstituées. Tu peux le suspendre ou effacer les relevés. Les titres écoutés ne figurent pas dans l’historique.
- Le partage en direct est désactivé par défaut. Active **Afficher mon activité**, puis **Musique en cours**, **Jeux en cours** ou **Vocal et partage d’écran**. Seuls tes amis acceptés peuvent recevoir ces informations en direct. Le statut libre du profil suit les réglages de visibilité du profil. Tu peux masquer l’activité des autres séparément.
- La musique utilise les métadonnées des lecteurs compatibles MPRIS sous Linux (playerctl ou busctl) et des sessions multimédias Windows via Windows PowerShell. Le titre d’une vidéo peut aussi apparaître. Un lecteur qui n’expose pas ses métadonnées ne sera pas détecté.
- Les pochettes ont leur propre interrupteur. Sous Windows, Kumo lit la miniature fournie par le lecteur. Sous Linux, il peut télécharger une pochette Spotify à partir de son identifiant sur `i.scdn.co`, qui reçoit alors ton adresse IP. En l’absence de pochette compatible, un disque remplace l’image. Les miniatures sont envoyées aux amis pendant l’écoute et ne sont pas enregistrées dans la base.
- Sur ordinateur, les jeux sont reconnus par le nom du processus parmi les programmes du compte système. Si un titre manque, utilise **Mes jeux personnalisés** pour définir jusqu’à douze correspondances locales. Évite les processus génériques comme `java`, partagés entre plusieurs applications. Seul le titre choisi est partagé avec tes amis. Jeu et écoute sont mesurés quand le partage correspondant est actif, avec un échantillonnage toutes les huit secondes. Un jeu en arrière-plan peut être comptabilisé.
- En vocal, clique sur le moniteur puis choisis explicitement une fenêtre ou un écran. Tous les participants actuels et futurs du salon peuvent voir la diffusion. Le son système est exclu. Clique à nouveau pour arrêter. La réception nécessite une connexion WebRTC directe.

## Installation

- **Linux x64** · Si une mise à jour signée est disponible sur ton canal, ouvre **Mises à jour** puis **Installer et redémarrer**. Pour une installation portable, extrais l’archive `tar.gz` dans un dossier accessible en écriture et lance `./kumo`. Le script facultatif `Installer-raccourci.sh` crée le lanceur du bureau.
- **Windows x64** · Extrais toute l’archive ZIP dans un dossier accessible en écriture et lance `Kumo.exe`. Le fichier facultatif `Installer-raccourcis.cmd` ajoute des liens au Bureau et au menu Démarrer. Le binaire Windows n’est pas signé avec Authenticode. Les empreintes SHA-256 sont fournies avec les deux archives.
- Le serveur et le stockage sont propres à chaque installation hôte. Pour discuter ensemble, utilise le lien HTTPS de l’ordinateur hôte. Chaque personne y crée son compte depuis son navigateur. Un code de serveur fonctionne entre comptes du même hôte.

## Premiers pas

1. Lance **Kumo**, puis **Créer un compte**. Choisis ton badge de langue et indique une adresse e-mail, un pseudo unique (2 à 24 lettres, chiffres, points, tirets ou tirets bas) et un mot de passe réservé à Kumo de 8 caractères minimum. Un compte existant peut toujours se connecter avec son pseudo. Une adresse e-mail est obligatoire avant d’accéder aux discussions, y compris pour les anciens comptes.
2. Va dans **Amis → Ajouter un ami**. Indique le pseudo exact d’une personne inscrite sur le même serveur Kumo. Elle retrouve la demande sous **Demandes**.
3. Pour les messages privés, ouvre la conversation et clique sur **Activer**. Chacun choisit sa propre phrase secrète de 12 caractères minimum, différente de son mot de passe. Conserve-la dans un endroit sûr. Ouvre le bouclier pour vérifier ensemble l’empreinte de conversation. Le [guide du chiffrement](CHIFFREMENT.md) explique ce que protège Kumo et quoi faire en cas de perte de clé.
4. Clique sur ton avatar pour ouvrir ta fiche ou sur l’engrenage pour les réglages et la déconnexion. Le bouton palette est aussi accessible sur la page de connexion.

**Ctrl + N** ouvre une autre fenêtre pour une deuxième session. **Ctrl + K** recherche des messages dans la discussion ou le serveur. **Maj + Entrée** insère un saut de ligne. Pour joindre une image, utilise le bouton **+**, le collage ou le glisser-déposer. Les images sont limitées à 3 Mo.

## Profil et réglages

- **Paramètres → Profil** permet de choisir une photo, une bannière, une couleur, un nom, une bio, une activité, un statut et un badge de langue. Les images sont recadrées et redimensionnées sur ton appareil. L’identifiant K reste fixe quand tu changes de nom. Le choix de langue est un badge public. L’interface reste en français.
- Survole le badge d’ancienneté ou sélectionne-le au clavier pour connaître le nombre d’années révolues et la date d’inscription. Pour les comptes antérieurs à la 0.4.0, la date d’origine n’était pas enregistrée. Kumo indique une ancienneté minimale à partir du premier message conservé ou du début du suivi.
- Clique sur un profil pour enregistrer une note personnelle. Seul ton compte reçoit cette note via l’application. Les notes ne sont pas chiffrées de bout en bout et restent lisibles dans les fichiers de l’hôte.
- **Ctrl + ,** ouvre les paramètres. Tu peux modifier la confidentialité, l’apparence, la taille du texte, le contraste, les animations, les notifications, l’envoi au clavier, le volume et le traitement du micro. Les options de la page Voix et son précisent quand elles prennent effet.
- Dans **Amis**, recherche un pseudo, affiche les personnes en ligne, les demandes reçues ou envoyées et les comptes bloqués. Utilise l’étoile pour placer une conversation en favori. Le blocage met fin à l’amitié et empêche les demandes dans les deux sens. Les salons partagés restent communs.

## Administration

Dans un serveur, ouvre le **bouclier** en haut de la discussion ou **Paramètres du serveur → Console**. Les administrateurs du serveur y trouvent les comptes par pseudo ou identifiant, les rôles et les accès par salon. Ils peuvent suspendre les échanges écrits des membres, révoquer une invitation ou lever une exclusion. Le propriétaire conserve le contrôle des rôles administrateurs. Les 100 dernières actions de gestion par serveur sont consultables à partir de cette version. Les messages, adresses e-mail, notes privées et codes d’invitation restent hors du journal.

Le bouton vert **`>_`** ouvre la console de modération. Elle propose uniquement des commandes Kumo. On peut notamment administrer les comptes et leurs droits individuels, les badges, les espaces et les règles, ou consulter le journal. Tu peux suspendre les envois d’un compte, fermer les inscriptions, passer un espace en lecture seule, révoquer ses invitations ou régler le délai entre deux messages. Une règle séparée contrôle l’envoi de messages privés. Le mode lent des salons ne s’y applique pas. Une suspension individuelle s’applique aussi aux envois privés. Les administrateurs de l’hôte sont exemptés des restrictions collectives.

L’administration globale est réservée au fondateur. La première inscription ne donne aucun privilège. Les anciennes délégations sont ignorées. La copie du fondateur vérifie un certificat local conservé hors des téléchargements. Sur Kumo Internet, le service vérifie séparément le compte activé. Chaque membre peut gérer ses propres serveurs sans obtenir de droits sur le reste de Kumo.

Un bannissement reste actif jusqu’à sa levée manuelle. Il ferme les sessions et retire les amitiés. L’utilisateur ne peut plus accéder à ce compte. La levée du bannissement ne rétablit pas les liens supprimés. Les administrateurs voient le journal des cent dernières actions. Ils ont accès aux listes de membres des espaces, sans accès supplémentaire aux contenus des messages privés.

## Choisir une apparence

Clique sur **Apparence**, essaie un thème, règle la visibilité du décor et choisis **Appliquer**. **Annuler** restaure le choix précédent. Kumo retient les préférences par compte sur l’appareil. La page de connexion affiche le dernier thème appliqué. Le thème Galaxy initial n’est remplacé qu’après un choix.

**Galaxy** garde le ciel étoilé historique et des tons bleu nuit. **Liquid Frutiger** propose des bulles et du verre translucide, **Dark Matter** un trou noir animé, **Light** une palette gris perle et **Neko** des chats au crépuscule. **Save** coupe les effets et privilégie la police système. **Perso** permet de choisir une image locale, des couleurs, les polices et les arrondis. L’image personnelle d’un compte reste sur cet appareil.

Au démarrage, la mascotte change de chorégraphie. Envoie `/sana` seul dans une discussion pour lancer une pluie d’étoiles sur les écrans qui consultent le fil. L’effet respecte les animations réduites, le thème Save, le mode occupé et les salons silencieux. Il s’interrompt avec **Échap** ou **Passer**. Il ne se rejoue pas à la lecture de l’historique.

## Discuter à plusieurs

- **Amis → Créer un groupe** ouvre un fil commun. Sélectionne tes amis ou invite-les plus tard. Le propriétaire gère le nom, l’icône et les membres.
- Le **+** de la barre des serveurs ouvre un assistant. Pars de zéro ou choisis un des six modèles, sélectionne le public ou passe cette étape, puis personnalise l’image et le nom de ton serveur. Dans le menu du serveur, tu peux inviter des amis, gérer les membres et créer des salons textuels ou vocaux. Le premier espace personnel est disponible dès l’inscription.
- Un membre avec le droit d’invitation peut générer un code dans le menu du serveur en choisissant **Ajouter un membre**. Choisis une validité de 1 h, 24 h ou 7 jours et une limite d’utilisations. Le destinataire utilise **+ → Rejoindre un serveur**. Le propriétaire peut révoquer un code et réadmettre directement une personne exclue. Les parcours s’inspirent de la [création de serveur](https://support.discord.com/hc/fr/articles/204849977-Comment-puis-je-cr%C3%A9er-un-serveur) et des [invitations](https://support.discord.com/hc/fr/articles/208866998-Invitations-101) de Discord.
- L’icône de sondage du champ de message propose de deux à huit choix. **Proposer les 7 prochains jours** permet de comparer les disponibilités de chacun et d’identifier des dates communes. Les votes sont nominatifs et modifiables avant la clôture.
- Les nouveaux membres voient l’historique des salons auxquels ils ont accès ou celui du groupe. Les groupes, serveurs, réactions et anciens messages privés restent lisibles sur l’ordinateur hôte. Le chiffrement de bout en bout concerne le contenu des nouveaux messages privés entre deux amis.

Les parcours ont été comparés aux [discussions de groupe](https://support.discord.com/hc/fr/articles/223657667-Discussions-et-appels-de-groupe) et aux [sondages de Discord](https://support.discord.com/hc/fr/articles/22163184112407-FAQ-sur-les-Sondages).

## Accès et récupération du compte

- **Profil → E-mail et sécurité** permet d’ajouter ou de modifier son adresse et de créer une clé de secours. La clé est affichée une seule fois. Range-la hors de l’application. La renouveler désactive l’ancienne.
- À la connexion, **Mot de passe oublié ?** accepte cette clé et, lorsque l’envoi est configuré, un code envoyé à une adresse vérifiée. Le changement de mot de passe ferme les sessions et invalide la clé de secours. Il ne récupère pas la phrase de chiffrement des messages privés.
- Sans expéditeur configuré, l’adresse sert d’identifiant et reste non vérifiée. **Crée une clé de secours dès l’inscription**. Sans cette clé ni adresse vérifiée avec envoi actif, il n’y a pas de réinitialisation automatique.

### Activer l’envoi d’e-mails

Le fondateur sur son PC peut ouvrir **Profil → E-mail et sécurité → Configurer l’envoi d’e-mails**. Saisis le serveur SMTP, l’adresse d’envoi et le mot de passe d’application. Le bouton **Tester et activer** teste la connexion. Pour Gmail, utilise `smtp.gmail.com`, le port 465 et un [mot de passe d’application Google](https://support.google.com/accounts/answer/185833?hl=fr) si ton compte le permet. L’adresse d’envoi est visible des destinataires. Choisis une boîte dédiée.

Kumo utilise [Nodemailer](https://nodemailer.com/smtp) avec TLS sur 465 ou STARTTLS obligatoire sur 587. Quand le [trousseau sécurisé d’Electron](https://www.electronjs.org/docs/latest/api/safe-storage) est disponible, les réglages sont chiffrés dans `sender.bin`. À défaut, ils restent en mémoire uniquement pour cette session. Les variables `KUMO_SMTP_HOST`, `KUMO_SMTP_PORT`, `KUMO_SMTP_FROM`, `KUMO_SMTP_USER` et `KUMO_SMTP_PASSWORD` permettent aussi de configurer le serveur depuis son environnement. Ne place aucun secret dans les sources, les captures ou l’archive.

Une fois l’envoi activé, chaque nouvelle inscription et chaque changement d’adresse demandent une vérification par code. Les comptes déjà créés peuvent vérifier leur adresse depuis le profil. Le code à six chiffres expire au bout de dix minutes ou de cinq tentatives et s’utilise une seule fois. Le renvoi est limité à une fois par minute. La récupération suit les principes de la [fiche OWASP sur les mots de passe oubliés](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html).

## Inviter une personne sur le même réseau

Le fondateur sur son PC peut activer le **Partage sur le réseau local** depuis Amis ou depuis son profil. Communique le lien temporaire à une personne de confiance. Elle l’ouvre dans un navigateur sur le même réseau et y crée son propre compte. Tous les détenteurs du lien sur ce réseau peuvent s’inscrire.

Le lien HTTPS utilise un certificat autosigné créé en mémoire avec [Forge](vendor/node-forge/LICENSE). **Avant de saisir des identifiants**, comparez l’empreinte SHA-256 du certificat dans le navigateur à celle affichée par l’hôte, par un canal indépendant. Si la comparaison est impossible ou si les valeurs diffèrent, ferme la page. Les [instructions de vérification](CHIFFREMENT.md) distinguent cette empreinte de celle de la conversation privée.

Laisse Kumo ouvert sur l’ordinateur hôte. Une invitation expire après 24 h au maximum. L’arrêt du partage, la fermeture de cette fenêtre, la déconnexion de l’hôte et le redémarrage invalident aussi le lien. Les comptes et discussions restent sur le PC hôte. Le pare-feu et l’isolation des clients du Wi-Fi peuvent empêcher une connexion. Le vocal WebRTC fonctionne sans relais TURN.


## Mises à jour

Clique sur **Mises à jour** à l’écran de connexion ou sur l’icône circulaire de la barre de navigation. À partir de la version 0.4.0, Kumo consulte son canal au démarrage, au retour au premier plan et toutes les minutes. La détection d’une version plus récente avec signature valide bloque l’interface et le partage. L’installation se lance par un clic et redémarre Kumo. Le paquet validé est conservé pour permettre l’installation hors ligne. Si le canal est inaccessible ou absent, une version encore inconnue ne peut pas être détectée. Les comptes sont stockés séparément.

Le fichier signé se trouve par défaut dans `~/.local/share/kumo/releases/latest.json` sous Linux ou `%LOCALAPPDATA%\kumo\releases\latest.json` sous Windows. Le projet peut produire de nouvelles versions via `node release.cjs`. Avant une publication, augmente la version dans `package.json`, `dist/version.json` et `dist/entry.js`, puis exécute `node --test`. Le premier lancement de l’outil de publication a créé une clé Ed25519 privée dans le dossier de configuration utilisateur `kumo-release`. Elle reste sur le poste de publication. La clé publique `release.pub` est distribuée avec l’application.

Pour utiliser un canal distant, l’éditeur peut héberger le même fichier signé et fournir son URL HTTPS via la variable d’environnement `KUMO_UPDATE_URL`. Aucun canal Internet public n’est configuré par défaut. Les mises à jour concernent les fichiers de Kumo. Le moteur Electron est installé séparément. Dans le navigateur, le bouton consulte la version du serveur et exige un rechargement en cas de version plus récente. Le serveur refuse les requêtes des anciens clients.

## Données et exécution depuis les sources

- L’application Linux conserve ses données dans `~/.config/Kumo/kumo-accounts.json` par défaut. Son processus principal dérive les mots de passe avec PBKDF2-HMAC-SHA-256, 600 000 itérations et un sel aléatoire par compte. Les nouveaux messages privés et leurs images sont stockés chiffrés. Les autres conversations et les adresses de compte restent accessibles au processus hôte. Le PC hôte doit être de confiance. Les anciennes données de démonstration restent isolées dans l’ancien stockage IndexedDB.
- Le serveur local facultatif se lance avec **Node.js 22 ou plus récent** et `node server.cjs` depuis le dossier du projet. Ouvre [Kumo en local](http://127.0.0.1:4177/) dans deux navigateurs. Son historique est dans `kumo-accounts.json` dans le dossier du projet. Ce serveur ne partage pas les données de l’application installée.
- L’aperçu web privé et [dist/index.html](dist/index.html) utilisent le stockage du navigateur. Les comptes de l’aperçu servent à essayer l’interface entre onglets du même profil de navigateur. Ils ne sont pas synchronisés avec l’application installée. Une personne ayant accès à ce profil peut consulter le stockage local.
- Le code de bureau se trouve dans `main.cjs` et `preload.cjs`. Il se lance avec Electron 45 et la commande `electron .`. Les contrôles de session sont dans `service.cjs`, les règles d’accès dans `dist/model.js` et l’interface dans `dist/`. Le stockage et la diffusion de l’historique complet conviennent aux petits groupes. La dépendance SMTP est livrée dans [vendor/nodemailer](vendor/nodemailer/LICENSE). Les tests se lancent avec `node --test` et utilisent des comptes temporaires et des envois simulés.
- [Illustration et licences](IMAGES.md)
