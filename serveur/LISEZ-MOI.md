# Ton serveur Kumo

Un serveur à toi, indépendant de tout autre hébergement. Tes amis s’y connectent depuis un navigateur ou l’application de bureau.

## Ce qu’il faut

- Une machine Linux allumée en permanence avec une adresse IPv4 publique, par exemple un petit VPS (1 Go de mémoire).
- Un nom de domaine, ou un sous-domaine, dont l’enregistrement **A** pointe vers l’adresse IP de cette machine.
- [Docker](https://docs.docker.com/engine/install/) avec Compose.
- Ces ports ouverts dans le pare-feu : **80** et **443** en TCP, **443** en UDP, **3478** en TCP et UDP, **49160 à 49360** en UDP.

Pour un essai sans nom de domaine, utilise `IP.sslip.io` en remplaçant les points de l’IP par des tirets, comme `203-0-113-7.sslip.io`.

## Installer

```sh
git clone https://github.com/guestop89/Kumo.git
cd Kumo/serveur
sh installer.sh
```

Le script demande le domaine, démarre le serveur et affiche le **code du propriétaire**. Ouvre `https://ton-domaine`, saisis ce code et crée ton compte : il devient l’administrateur. Ensuite, tes amis s’inscrivent sans code. Tu peux fermer les inscriptions dans les paramètres d’administration.

Pour revoir le code : `docker compose logs kumo`. Il change à chaque redémarrage et disparaît après la création du premier compte.

## Application de bureau

À la première connexion, l’application demande l’adresse du serveur. Le bouton **Changer de serveur** permet de la modifier. L’application et le serveur doivent avoir la même version.

Pour que tes amis n’aient rien à saisir, écris l’adresse dans `dist/server.json` avant de préparer l’application : `{ "url": "https://ton-domaine" }`

### Publier une mise à jour de l’application

Ton serveur distribue lui-même les mises à jour, sans autre site. L’application vérifie la signature du paquet avec `release.pub` : le serveur ne peut ni le modifier, ni imposer une version antérieure.

1. Augmente la version dans `package.json`, `dist/version.json` et `dist/entry.js`.
2. Sur l’ordinateur qui possède la clé de signature, prépare le paquet : `node release.cjs --sortie kumo.json`
3. Mets d’abord le serveur à jour, puis envoie-lui `kumo.json` et publie-le depuis le dossier `serveur` :

```sh
docker compose exec -T kumo node release.cjs recevoir < kumo.json
```

Le serveur refuse un paquet mal signé ou plus ancien que celui déjà publié. Il le propose à l’adresse `https://ton-domaine/mises-a-jour/latest.json`. Sans Docker, utilise `node release.cjs --serveur ./donnees`.

La clé de signature reste sur ton ordinateur, dans `~/.config/kumo-release/`. Ne la copie jamais sur le serveur. Si elle est perdue, les applications installées ne pourront plus se mettre à jour seules.

## E-mails (facultatif)

Sans e-mail, chacun crée une clé de secours dans ses paramètres. Pour envoyer les codes par e-mail, ajoute ces lignes à `serveur/.env`, puis relance `sh installer.sh` :

```sh
KUMO_SMTP_HOST=smtp.exemple.fr
KUMO_SMTP_PORT=465
KUMO_SMTP_USER=kumo@exemple.fr
KUMO_SMTP_PASSWORD='mot de passe d’application'
KUMO_SMTP_FROM=kumo@exemple.fr
```

## Fichiers et GIF

Les fichiers joints sont gardés dans `/data/fichiers`, sous un nom aléatoire. Un fichier est effacé avec son message, son salon ou son serveur. Ces lignes de `serveur/.env` changent les limites, en mégaoctets :

```sh
KUMO_FICHIER_MO=50
KUMO_QUOTA_COMPTE_MO=1024
KUMO_QUOTA_TOTAL_MO=10240
```

Les envois passent par parties de 2 Mo : la limite de taille du `Caddyfile` n’a pas besoin de changer.

La recherche de GIF est désactivée tant qu’aucune clé n’est donnée. Le reste du panneau fonctionne sans elle.

```sh
KUMO_GIF_PROVIDER=klipy
KUMO_GIF_KEY=ta-clé
```

`KUMO_GIF_PROVIDER` accepte `klipy` ou `giphy`. Les recherches et les images passent par ton serveur : le fournisseur ne voit ni la clé dans les navigateurs, ni l’adresse IP de tes amis.

> **Avant d’activer les GIF :** les conditions de KLIPY et de GIPHY demandent que les requêtes partent directement de l’appareil de chaque personne. Un relais ou un cache comme celui de Kumo nécessite leur **accord écrit** (pour KLIPY : developers@klipy.com). Demande-le avant de renseigner la clé. `KUMO_GIF_CACHE=0` désactive le cache, mais pas le relais.

## Entretien

Toutes les commandes se lancent depuis le dossier `serveur`.

- **Mettre à jour :** `git pull && sh installer.sh`. Les appareils où « Rester connecté » est coché se reconnectent seuls.
- **Récupérer les sauvegardes :** `docker compose cp kumo:/data/sauvegardes ./sauvegardes`. La progression des membres (niveaux, flammes, succès) est dans un fichier `.progression` à côté de chaque copie. Une copie est faite au démarrage puis chaque jour, et les sept dernières sont gardées. Conserve-en une ailleurs que sur le serveur. Le dossier `sauvegardes/fichiers` contient les fichiers joints de ces copies. Un fichier supprimé y reste donc jusqu’à sept jours.
- **Restaurer une sauvegarde, ou reprendre un `kumo-accounts.json` existant :**

```sh
docker compose stop kumo
docker compose run --rm -T kumo sh -c 'rm -f /data/kumo-accounts.json.log; cat > /data/kumo-accounts.json' < fichier.json
docker compose up -d
```

Pour remettre aussi les fichiers joints, avant de relancer le serveur :

```sh
docker compose run --rm -T kumo sh -c 'mkdir -p /data/fichiers && cp -n /data/sauvegardes/fichiers/* /data/fichiers/'
```

Pour rendre aussi les niveaux, envoie de la même façon le fichier `.progression` de la même date vers `/data/kumo-accounts.json.progression`, serveur arrêté.

Le tout premier compte du fichier devient l’administrateur de ce serveur.

## À savoir

- Les salons et les messages en clair sont lisibles par la personne qui administre la machine. Les messages privés chiffrés ne le sont pas, tant que le code servi n’est pas modifié : voir [CHIFFREMENT.md](../CHIFFREMENT.md).
- En musique, chaque participant d’un appel envoie jusqu’à 128 kb/s à chacun des autres. Le relais vocal transporte ce débit pour les membres qui ne peuvent pas se joindre directement.
- Le fichier `kumo-accounts.json.sessions` contient les empreintes des appareils connectés. Le supprimer, serveur arrêté, déconnecte tout le monde.
- Le fichier `.env` contient un secret. Ne le publie pas.
