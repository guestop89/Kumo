# Chiffrement dans Kumo

Les messages privés sont chiffrés de bout en bout automatiquement. Il n’y a ni phrase ni clé à gérer : ton mot de passe suffit. Le texte, les images jointes et leur nom sont chiffrés sur ton appareil. Les messages des groupes et des salons, eux, sont lisibles par le serveur.

## Ce que fait ton mot de passe

Ton mot de passe reste dans la page ou l’application. Kumo en tire deux secrets indépendants :

- une **preuve de connexion**, envoyée au serveur, qui n’en garde qu’une empreinte ;
- une **clé de coffre**, jamais envoyée, qui protège la clé privée de tes messages.

Connaître la preuve ne permet pas de calculer la clé de coffre. En revanche, une personne qui possède la base du serveur peut essayer des mots de passe un par un. **Un mot de passe faible reste donc devinable** : choisis-le long et unique.

## Changement, oubli et clé de secours

- **Changer de mot de passe** réemballe le même coffre dans la même écriture. Tes messages restent lisibles. Les autres sessions se ferment et la clé de secours précédente est annulée.
- **Mot de passe oublié, avec une clé de secours récente** : le compte et les messages privés sont restaurés. La clé est créée sur ton appareil. Le serveur garde seulement une empreinte et une copie du coffre que cette clé seule peut ouvrir.
- **Mot de passe oublié, avec un code par e-mail** : personne ne peut ouvrir l’ancien coffre. Kumo crée de nouvelles clés et **tes anciens messages privés deviennent illisibles** pour toi. Tes amis gardent leur copie lisible.
- **Remplacer mes clés**, dans Sécurité, a le même effet sur l’historique.

Si la clé d’un ami change, Kumo bloque l’envoi et t’avertit. C’est normal après un mot de passe oublié. En cas de doute, comparez les huit groupes du **code de sécurité** en personne ou pendant un appel, comme l’explique le [guide de Signal](https://support.signal.org/hc/en-us/articles/360007060632-What-is-a-safety-number-and-why-do-I-see-that-it-changed). Le premier contact repose sur la confiance : ce code est la seule façon de vérifier que le serveur a transmis la bonne clé.

## Rester connecté

La case est cochée par défaut. Décoche-la sur un appareil partagé.

- Le serveur garde l’empreinte SHA-256 d’un jeton aléatoire de 256 bits, jamais le jeton. Il expire après 30 jours sans visite. Il est révoqué par un changement de mot de passe, un bannissement, une déconnexion ou **Fermer les autres sessions**.
- Sur le Web, le jeton est dans le stockage local du navigateur et la clé privée dans IndexedDB, marquée non exportable. Un script ne peut pas la copier par les moyens normaux, mais un script malveillant dans la page pourrait s’en servir. **Une personne ou un logiciel qui accède aux fichiers de ta session d’ordinateur peut aussi récupérer ces données.** Protège l’appareil par un mot de passe et le chiffrement du disque.
- Au bureau, le jeton est chiffré par le trousseau du système. Sans trousseau, Kumo ne l’enregistre pas.
- Sans la case, rien de durable n’est écrit. La session s’arrête avec l’onglet, au redémarrage du serveur ou après 12 h d’inactivité. Recharger la page redemande le mot de passe pour ouvrir les messages privés.

## Comptes créés avant cette version

- Au premier démarrage, le serveur protège les anciennes empreintes de mot de passe. À la première connexion, l’appareil envoie une ancienne preuve une dernière fois, puis enregistre la nouvelle avec un nouveau sel. Le mot de passe lui-même n’est plus envoyé.
- Si tu utilisais une **phrase secrète**, Kumo la demande une dernière fois. La clé reste la même, tes messages et tes amis ne voient aucune différence. Tant qu’elle n’est pas saisie, l’ancien coffre reste intact. Si elle est perdue, tu peux créer de nouvelles clés.
- Une clé de secours créée avant cette version ouvre encore le compte, mais ne restaure pas les messages privés. Crée-en une nouvelle.
- Une conversation que vous aviez **tous les deux** choisie sans chiffrement reste ainsi jusqu’à ce que l’un de vous réactive le chiffrement. Kumo ne le propose plus. Les anciens messages en clair restent en clair sur le serveur.
- **Pour l’hébergeur :** les sauvegardes faites avant cette version contiennent les anciennes empreintes, utilisables pour ouvrir les comptes qui ne se sont pas encore reconnectés. Supprime-les une fois la mise à jour vérifiée.

## Inviter sur le réseau local

Le premier compte de l’application installée peut activer **Partage sur le réseau local**. Chaque partage utilise une adresse IPv4 privée, un port choisi par le système, un lien aléatoire et un certificat HTTPS autosigné produit en mémoire avec [Forge](vendor/node-forge/LICENSE). Le partage prend fin au bout de 24 h au plus, ou dès que l’hôte l’arrête, ferme sa fenêtre ou se déconnecte.

Le navigateur invité peut afficher un avertissement. **Avant de saisir des identifiants**, ouvre les détails du certificat dans le navigateur et compare toute son [empreinte SHA-256](https://nodejs.org/docs/latest-v24.x/api/crypto.html#x509fingerprint256) avec celle affichée sur l’ordinateur hôte, en personne ou par un canal indépendant. Si la comparaison est impossible ou si une valeur diffère, ferme la page. Cette empreinte de 32 octets change à chaque partage. Elle identifie le certificat du serveur. L’empreinte des MP identifie les deux clés de la conversation.

Le serveur de développement accepte HTTP sur `127.0.0.1` uniquement. Le client vérifie la présence de WebCrypto dans un [contexte sécurisé](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts). Le partage HTTPS ne nécessite pas d’installer OpenSSL ou PowerShell.

## Format cryptographique et limites

- **Mot de passe** : [PBKDF2-HMAC-SHA-256, 600 000 itérations](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), sel aléatoire de 16 octets précédé d’un préfixe propre à cette version. HKDF-SHA-256 sépare ensuite la preuve et la clé de coffre. L’appareil refuse moins de 600 000 itérations. Le préfixe empêche un serveur malveillant d’obtenir la racine en annonçant un ancien compte.
- **Coffre** : clé privée ECDH P-256 au format PKCS#8 sous AES-256-GCM, avec une clé HKDF et un sel propres à chaque emballage. Le compte et la clé publique sont authentifiés.
- **Clé de secours** : 128 bits aléatoires. Sa preuve est une empreinte SHA-256, sa clé de coffre vient de HKDF.
- **Messages** : le client calcule un secret partagé par [ECDH](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey). À chaque envoi ou modification, [HKDF-SHA-256](https://www.rfc-editor.org/rfc/rfc5869.html) dérive une clé avec un nouveau sel aléatoire de 16 octets. [AES-256-GCM](https://developer.mozilla.org/en-US/docs/Web/API/AesGcmParams) emploie un vecteur aléatoire de 12 octets et un tag de 128 bits. La version, le canal, l’auteur, les clés, l’identifiant, la réponse liée et l’état de modification sont authentifiés.
- **Le serveur voit** les identifiants, les participants, les horaires, les tailles, les réponses liées, les réactions et les épingles. Il peut masquer, réordonner ou rétablir d’anciens messages. Avant la première connexion, il peut aussi indiquer si un compte ancien existe.
- **Un serveur web malveillant ou piraté peut servir un autre code** qui enverrait ton mot de passe ou tes messages. Le chiffrement dans une page web ne protège pas contre cela. L’application de bureau garde son propre code et n’installe que des mises à jour signées, ce qui réduit ce risque.
- **Pas de renouvellement automatique des clés** de type [Double Ratchet](https://signal.org/docs/specifications/doubleratchet/) : une clé privée volée ouvre tout l’historique correspondant.
- Un appareil compromis peut lire ce que tu lis. Cette implémentation n’a pas fait l’objet d’un audit indépendant.

Les tests s’exécutent depuis le répertoire du projet avec `node --test compte.test.cjs e2ee.test.cjs https.test.cjs`. Ils utilisent des comptes fictifs, un serveur en boucle locale et des fichiers temporaires.

## Fichiers joints

Dans une conversation chiffrée, chaque fichier est chiffré dans le navigateur (AES-GCM 256 bits, par parties numérotées) avec une clé à usage unique. Le nom, le type et la clé voyagent dans la charge chiffrée du message. L’hôte connaît seulement l’auteur, la conversation, la date et la taille. Un GIF ou un sticker envoyé ici devient aussi un fichier chiffré, mais la recherche de GIF et le téléchargement qui précède l’envoi passent par l’hôte.
