# Chiffrement dans Kumo

À l’ouverture d’une discussion privée, choisis si tu veux chiffrer les nouveaux messages. Pour discuter en clair, les deux personnes doivent accepter. Le serveur peut alors lire les messages et pièces jointes. Chacun peut réactiver le chiffrement. Une fois le mode chiffré choisi, les deux correspondants doivent préparer leurs clés avant d’échanger.

Le mode chiffré protège sur l’appareil le texte, les images jointes et leur nom. Un changement de mode ne réécrit pas l’historique. Les messages chiffrés restent chiffrés et les anciens messages en clair restent lisibles sur le serveur, comme les messages des groupes et salons.

## Activer et vérifier les MP

1. Dans ton profil, ouvre **Messages privés**. Choisis une phrase secrète de 12 à 256 caractères, longue, imprévisible et différente du mot de passe de connexion. Garde-la dans un gestionnaire de mots de passe. Ton ami active aussi ses clés.
2. Ouvrez votre discussion et cliquez sur le symbole du bouclier ou du cadenas. Comparez les huit groupes de quatre caractères de **l’empreinte de conversation** en personne ou par un appel indépendant. L’empreinte personnelle affichée dans chaque profil est différente.
3. En cas de changement de la clé de ton ami, Kumo bloque l’envoi. Ne confirme la nouvelle empreinte qu’après avoir comparé tous les groupes avec ton ami. Si les valeurs diffèrent, arrête la discussion et vérifie avec lui sur un autre canal.
4. Sur un appareil partagé, utilise **Verrouiller les messages privés** et déconnecte-toi après usage.

Le premier contact repose sur la confiance initiale. La vérification manuelle est particulièrement utile avant un échange sensible, comme l’illustre le [guide des numéros de sécurité de Signal](https://support.signal.org/hc/en-us/articles/360007060632-What-is-a-safety-number-and-why-do-I-see-that-it-changed). Le navigateur mémorise la clé publique du correspondant localement, par origine du site. Une nouvelle adresse de partage, un nouveau profil ou l’effacement des données du navigateur peuvent supprimer ce repère. Si possible, Kumo retrouve alors la clé du dernier MP envoyé et authentifié dans l’historique.

## Mot de passe et phrase secrète

- Une récupération du **mot de passe du compte** par e-mail (ou clé de secours en mode local) conserve le coffre et les messages. Pour les lire, il faut toujours la phrase secrète.
- **Changer de phrase secrète** nécessite la phrase actuelle et le mot de passe du compte. Kumo protège la même clé privée avec la nouvelle phrase. Les empreintes restent identiques. Les autres sessions se verrouillent à leur prochain rafraîchissement.
- Si la phrase est perdue, **Remplacer mes clés** supprime le coffre après confirmation du mot de passe. La nouvelle clé ne déchiffrera plus les anciens MP. Les amis qui ont conservé leur propre clé peuvent encore lire leur copie. Une réinitialisation ne révoque pas les copies déjà téléchargées.

## Inviter sur le réseau local

Le premier compte de l’application installée peut activer **Partage sur le réseau local**. Chaque partage utilise une adresse IPv4 privée, un port choisi par le système, un lien aléatoire et un certificat HTTPS autosigné produit en mémoire avec [Forge](vendor/node-forge/LICENSE). Le partage prend fin au bout de 24 h au plus, ou dès que l’hôte l’arrête, ferme sa fenêtre ou se déconnecte.

Le navigateur invité peut afficher un avertissement. **Avant de saisir des identifiants**, ouvre les détails du certificat dans le navigateur et compare toute son [empreinte SHA-256](https://nodejs.org/docs/latest-v24.x/api/crypto.html#x509fingerprint256) avec celle affichée sur l’ordinateur hôte, en personne ou par un canal indépendant. Si la comparaison est impossible ou si une valeur diffère, ferme la page. Cette empreinte de 32 octets change à chaque partage. Elle identifie le certificat du serveur. L’empreinte des MP identifie les deux clés de la conversation.

Le serveur de développement accepte HTTP sur `127.0.0.1` uniquement. Le client vérifie la présence de WebCrypto dans un [contexte sécurisé](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts). Le partage HTTPS ne nécessite pas d’installer OpenSSL ou PowerShell.

## Format cryptographique et limites

- Chaque compte crée sa paire de clés ECDH P-256 avec WebCrypto. Le [coffre de la clé privée](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/unwrapKey) utilise PKCS#8 sous AES-256-GCM et une clé dérivée de la phrase par [PBKDF2-HMAC-SHA-256 avec 600 000 itérations](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) et un sel aléatoire de 16 octets. Kumo remet au serveur la clé publique et le coffre chiffré. Une phrase faible reste exposée aux tentatives de devinette hors ligne.
- Le client calcule un secret partagé par [ECDH](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey). À chaque envoi ou modification, [HKDF-SHA-256](https://www.rfc-editor.org/rfc/rfc5869.html) dérive une clé avec un nouveau sel aléatoire de 16 octets, les deux clés publiques et l’identifiant de conversation. [AES-256-GCM](https://developer.mozilla.org/en-US/docs/Web/API/AesGcmParams) emploie un vecteur d’initialisation aléatoire de 12 octets et un tag de 128 bits. Les données authentifiées lient la version, le canal, l’auteur, les clés, l’identifiant du message, la référence de réponse, l’état de modification, le sel et le vecteur.
- L’hôte voit les identifiants, les participants, les horaires, les tailles, les réponses liées, les réactions et les épingles. Une base altérée peut masquer, réordonner ou rétablir d’anciens messages. Le contrôle d’intégrité protège le contenu chiffré de chaque enveloppe.
- Le protocole utilise des clés de compte persistantes. Une clé privée compromise peut exposer l’historique chiffré correspondant. Il n’y a pas de renouvellement automatique de type [Double Ratchet](https://signal.org/docs/specifications/doubleratchet/). Le client web suppose un hôte de confiance pour distribuer son code. Un appareil compromis ou un client modifié peut lire les messages ouverts et intercepter la phrase. Cette implémentation n’a pas fait l’objet d’un audit indépendant.

Les tests ciblés s’exécutent depuis le répertoire du projet avec `node --test e2ee.test.cjs https.test.cjs`. Ils utilisent des comptes fictifs, un serveur en boucle locale et des fichiers temporaires.
