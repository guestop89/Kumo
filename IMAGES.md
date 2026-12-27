# Identité visuelle

Le [ciel étoilé](dist/assets/sky.webp) était une illustration générée par IA pour une version antérieure de Kumo. Il reste réservé à Galaxy. La teinte bleu nuit est appliquée dans les styles, sans modifier le fichier original.

Les autres décors sont des dessins vectoriels originaux, sans photographie ni image générée par IA. Le [logo principal](dist/assets/kumo.svg) et ses sept déclinaisons sont servis localement. Les trois mouvements de la mascotte, les transitions et les retours au clic suivent les préférences de réduction des animations.

L’étoile de la commande de fête a été modélisée et animée dans Blender 4.5. Le [script de rendu](tools/star.py) décrit la géométrie, le matériau, l’éclairage et les images clés. ImageMagick assemble les 32 rendus en [planche WebP](dist/assets/stellar.webp). Cette planche n’est plus affichée : `/sana` utilise les [dessins SVG originaux](dist/festival-art.js) écrits à la main pour Kumo.

Une photo importée dans le thème Perso ou comme fond des discussions reste locale. Les avatars, les bannières et les photos de serveur sont destinés aux autres utilisateurs. Le partage facultatif de pochettes musicales est décrit dans le [guide](README.md#activité-et-partage).

## Licences

Les icônes proviennent de [Lucide](dist/assets/lucide-license.txt). La police principale est [DM Sans](dist/assets/dm-sans-license.txt). Les polices Nunito, Fraunces, Inter, Manrope, Quicksand et Grenze Gotisch sont accompagnées de leurs licences dans le [dossier des thèmes](dist/assets/themes). Les polices sont chargées localement.

## Décors dessinés

Liquid Frutiger, Dark Matter, Light et Neko ont chacun un décor SVG composé forme par forme dans [tools/decors.cjs](tools/decors.cjs). Relance `node tools/decors.cjs` après une modification. Nuit et Save n’ont pas de décor. Le fond par défaut de Perso est un dégradé CSS calculé à partir des couleurs choisies.

Le chat du cadre Chat de nuage vient de l’estampe « Shironeko » de Takahashi Hiroaki (1924, domaine public) ; ses nuages sont dessinés dans [dist/frames.js](dist/frames.js). Nébuleuse et Éclipse sont peints par script ([tools/cadres](tools/cadres)) à partir de photos du domaine public ou CC0, listées dans [credits.txt](dist/assets/cadres/credits.txt). Aucun de ces cadres n’est généré par IA.
