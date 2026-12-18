# Kumo 0.4.0

Kumo est une application de discussion en français pour petits groupes. Au premier lancement, le thème **Bleu nuit** s’affiche. Aucun profil fictif et aucune conversation de démonstration ne sont ajoutés.

## Installation

- **Linux x64** · Si Kumo est déjà installé sur ce PC, ouvre **Mises à jour** puis **Installer et redémarrer**. Pour une installation portable, extrais l’archive `tar.gz` dans un dossier accessible en écriture et lance `./kumo`. Le script facultatif `Installer-raccourci.sh` crée le lanceur du bureau.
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

Le premier compte de chaque hôte est le fondateur. Il reçoit le badge **ADMIN** et peut accorder ou révoquer ce rôle sous **Paramètres → Administration → Comptes**. Les autres administrateurs peuvent gérer les badges décoratifs, changer les badges de langue, modérer les profils, retirer un membre d’un espace, déconnecter un compte et le bannir. Les comptes protégés et les droits sont vérifiés par le service. Un badge personnalisé ne donne aucun droit.

Un bannissement reste actif jusqu’à sa levée manuelle. Il ferme les sessions et retire les amitiés. L’utilisateur ne peut plus accéder à ce compte. La levée du bannissement ne rétablit pas les liens supprimés. Les administrateurs voient le journal des cent dernières actions. Ils ont accès aux listes de membres des espaces, sans accès supplémentaire aux contenus des messages privés.

## Choisir une apparence

Clique sur **Apparence**, essaie un thème, règle la visibilité du décor et choisis **Appliquer**. **Annuler** restaure le choix précédent. Kumo retient les préférences par compte sur l’appareil. La page de connexion affiche le dernier thème appliqué. Le bleu nuit initial n’est remplacé qu’après un choix.

| Thème | Décor |
| --- | --- |
| Bleu nuit | Nuages bleus et croissant de lune |
| Graphite | Paysage de montagne en encre noire |
| Crème | Collines de papier et pin japonais |
| Aurore | Lumières polaires sur un lac |
| Neko | Chat noir à la fenêtre, prune et rose poudré |
| Pixel | Quai de gare au coucher du soleil |

Les thèmes ont été conçus pour Kumo avec des fonds originaux et des logos vectoriels. Le sélecteur reprend l’idée de l’aperçu des [paramètres d’apparence de Discord](https://support.discord.com/hc/fr/articles/207260127) et des palettes de [Slack](https://slack.com/intl/fr-fr/help/articles/205166337-Changer-le-design-dans-Slack).

## Discuter à plusieurs

- **Amis → Créer un groupe** ouvre un fil commun. Sélectionne tes amis ou invite-les plus tard. Le propriétaire gère le nom, l’icône et les membres.
- Le **+** de la barre des serveurs ouvre un assistant. Pars de zéro ou choisis un des six modèles, sélectionne le public ou passe cette étape, puis personnalise l’image et le nom de ton serveur. Dans le menu du serveur, tu peux inviter des amis, gérer les membres et créer des salons textuels ou vocaux. Le premier espace personnel est disponible dès l’inscription.
- Le propriétaire peut générer un code dans le menu du serveur en choisissant **Ajouter un membre**. Choisis une validité de 1 h, 24 h ou 7 jours et une limite d’utilisations. Le destinataire utilise **+ → Rejoindre un serveur**. Le propriétaire peut révoquer un code et réadmettre directement une personne exclue. Les parcours s’inspirent de la [création de serveur](https://support.discord.com/hc/fr/articles/204849977-Comment-puis-je-cr%C3%A9er-un-serveur) et des [invitations](https://support.discord.com/hc/fr/articles/208866998-Invitations-101) de Discord.
- L’icône de sondage du champ de message propose de deux à huit choix. **Proposer les 7 prochains jours** permet de comparer les disponibilités de chacun et d’identifier des dates communes. Les votes sont nominatifs et modifiables avant la clôture.
- Les nouveaux membres voient l’historique des salons ou du groupe. Les groupes, serveurs, réactions et anciens messages privés restent lisibles sur l’ordinateur hôte. Le chiffrement de bout en bout concerne le contenu des nouveaux messages privés entre deux amis.

Les parcours ont été comparés aux [discussions de groupe](https://support.discord.com/hc/fr/articles/223657667-Discussions-et-appels-de-groupe) et aux [sondages de Discord](https://support.discord.com/hc/fr/articles/22163184112407-FAQ-sur-les-Sondages).

## Accès et récupération du compte

- **Profil → E-mail et sécurité** permet d’ajouter ou de modifier son adresse et de créer une clé de secours. La clé est affichée une seule fois. Range-la hors de l’application. La renouveler désactive l’ancienne.
- À la connexion, **Mot de passe oublié ?** accepte cette clé et, lorsque l’envoi est configuré, un code envoyé à une adresse vérifiée. Le changement de mot de passe ferme les sessions et invalide la clé de secours. Il ne récupère pas la phrase de chiffrement des messages privés.
- Sans expéditeur configuré, l’adresse sert d’identifiant et reste non vérifiée. **Crée une clé de secours dès l’inscription**. Sans cette clé ni adresse vérifiée avec envoi actif, il n’y a pas de réinitialisation automatique.

### Activer l’envoi d’e-mails

Le premier compte du PC hôte peut ouvrir **Profil → E-mail et sécurité → Configurer l’envoi d’e-mails**. Saisis le serveur SMTP, l’adresse d’envoi et le mot de passe d’application. Le bouton **Tester et activer** teste la connexion. Pour Gmail, utilise `smtp.gmail.com`, le port 465 et un [mot de passe d’application Google](https://support.google.com/accounts/answer/185833?hl=fr) si ton compte le permet. L’adresse d’envoi est visible des destinataires. Choisis une boîte dédiée.

Kumo utilise [Nodemailer](https://nodemailer.com/smtp) avec TLS sur 465 ou STARTTLS obligatoire sur 587. Quand le [trousseau sécurisé d’Electron](https://www.electronjs.org/docs/latest/api/safe-storage) est disponible, les réglages sont chiffrés dans `sender.bin`. À défaut, ils restent en mémoire uniquement pour cette session. Les variables `KUMO_SMTP_HOST`, `KUMO_SMTP_PORT`, `KUMO_SMTP_FROM`, `KUMO_SMTP_USER` et `KUMO_SMTP_PASSWORD` permettent aussi de configurer le serveur depuis son environnement. Ne place aucun secret dans les sources, les captures ou l’archive.

Une fois l’envoi activé, chaque nouvelle inscription et chaque changement d’adresse demandent une vérification par code. Les comptes déjà créés peuvent vérifier leur adresse depuis le profil. Le code à six chiffres expire au bout de dix minutes ou de cinq tentatives et s’utilise une seule fois. Le renvoi est limité à une fois par minute. La récupération suit les principes de la [fiche OWASP sur les mots de passe oubliés](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html).

## Inviter une personne sur le même réseau

Le premier compte créé dans l’application installée peut activer le **Partage sur le réseau local** depuis Amis ou depuis son profil. Communique le lien temporaire à une personne de confiance. Elle l’ouvre dans un navigateur sur le même réseau et y crée son propre compte. Tous les détenteurs du lien sur ce réseau peuvent s’inscrire.

Le lien HTTPS utilise un certificat autosigné créé en mémoire avec [Forge](vendor/node-forge/LICENSE). **Avant de saisir des identifiants**, comparez l’empreinte SHA-256 du certificat dans le navigateur à celle affichée par l’hôte, par un canal indépendant. Si la comparaison est impossible ou si les valeurs diffèrent, ferme la page. Les [instructions de vérification](CHIFFREMENT.md) distinguent cette empreinte de celle de la conversation privée.

Laisse Kumo ouvert sur l’ordinateur hôte. Une invitation expire après 24 h au maximum. L’arrêt du partage, la fermeture de cette fenêtre, la déconnexion de l’hôte et le redémarrage invalident aussi le lien. Les comptes et discussions restent sur le PC hôte. Le pare-feu et l’isolation des clients du Wi-Fi peuvent empêcher une connexion. Le vocal WebRTC fonctionne sans relais TURN.


## Mises à jour

Clique sur **Mises à jour** à l’écran de connexion ou sur l’icône circulaire en bas à gauche. À partir de la version 0.4.0, Kumo consulte son canal au démarrage, au retour au premier plan et toutes les minutes. La détection d’une version plus récente avec signature valide bloque l’interface et le partage. L’installation se lance par un clic et redémarre Kumo. Le paquet validé est conservé pour permettre l’installation hors ligne. Si le canal est inaccessible ou absent, une version encore inconnue ne peut pas être détectée. Les comptes sont stockés séparément.

Le fichier signé se trouve par défaut dans `~/.local/share/kumo/releases/latest.json` sous Linux ou `%LOCALAPPDATA%\kumo\releases\latest.json` sous Windows. Le projet peut produire de nouvelles versions via `node release.cjs`. Avant une publication, augmente la version dans `package.json`, `dist/version.json` et `dist/entry.js`, puis exécute `node --test`. Le premier lancement de l’outil de publication a créé une clé Ed25519 privée dans le dossier de configuration utilisateur `kumo-release`. Elle reste sur le poste de publication. La clé publique `release.pub` est distribuée avec l’application.

Pour utiliser un canal distant, l’éditeur peut héberger le même fichier signé et fournir son URL HTTPS via la variable d’environnement `KUMO_UPDATE_URL`. Aucun canal Internet public n’est configuré par défaut. Les mises à jour concernent les fichiers de Kumo. Le moteur Electron est installé séparément. Dans le navigateur, le bouton consulte la version du serveur et exige un rechargement en cas de version plus récente. Le serveur refuse les requêtes des anciens clients.

## Données et exécution depuis les sources

- L’application Linux conserve ses données dans `~/.config/Kumo/kumo-accounts.json` par défaut. Son processus principal dérive les mots de passe avec PBKDF2-HMAC-SHA-256, 600 000 itérations et un sel aléatoire par compte. Les nouveaux messages privés et leurs images sont stockés chiffrés. Les autres conversations et les adresses de compte restent accessibles au processus hôte. Le PC hôte doit être de confiance. Les anciennes données de démonstration restent isolées dans l’ancien stockage IndexedDB.
- Le serveur local facultatif se lance avec **Node.js 22 ou plus récent** et `node server.cjs` depuis le dossier du projet. Ouvre [Kumo en local](http://127.0.0.1:4177/) dans deux navigateurs. Son historique est dans `kumo-accounts.json` dans le dossier du projet. Ce serveur ne partage pas les données de l’application installée.
- L’aperçu web privé et [dist/index.html](dist/index.html) utilisent le stockage du navigateur. Les comptes de l’aperçu servent à essayer l’interface entre onglets du même profil de navigateur. Ils ne sont pas synchronisés avec l’application installée. Une personne ayant accès à ce profil peut consulter le stockage local.
- Le code de bureau se trouve dans `main.cjs` et `preload.cjs`. Il se lance avec Electron 45 et la commande `electron .`. Les contrôles de session sont dans `service.cjs`, les règles d’accès dans `dist/model.js` et l’interface dans `dist/`. Le stockage et la diffusion de l’historique complet conviennent aux petits groupes. La dépendance SMTP est livrée dans [vendor/nodemailer](vendor/nodemailer/LICENSE). Les tests se lancent avec `node --test` et utilisent des comptes temporaires et des envois simulés.
- [Illustration et licences](IMAGES.md)
