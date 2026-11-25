# TxtMapper

TxtMapper anime des textes et les déforme pour les caler sur une surface de projection. L’aperçu et l’export vidéo utilisent le même rendu en 1920 × 1080. L’interface est en français.

## Démarrage

```sh
git clone https://github.com/alchymi/txtMapper.git
cd txtMapper
```

Ouvrez [`index.html`](index.html) dans un navigateur récent avec WebGL activé. L’application fonctionne directement depuis les fichiers, sans installation ni compilation. Chrome a servi aux vérifications du rendu et de l’export vidéo.

1. Saisissez un texte par ligne dans **Textes**. Les lignes vides sont ignorées et l’aperçu lit la séquence en boucle.
2. Choisissez la police, la taille et les couleurs. Les polices système sont disponibles hors ligne. Les polices Google sont chargées à la demande quand une connexion est disponible.
3. Dans **Animation**, réglez les côtés d’entrée et de sortie, les courbes d’accélération et la durée de chaque phase. **Défilement central** et **Course centrale** règlent la direction et l’amplitude du mouvement au centre.
4. Activez **Plein écran** et ouvrez la grille pour caler le rendu sur la surface. Faites glisser le titre **Réglages** pour déplacer le panneau.

![Aperçu de TxtMapper et panneau de réglages](docs/screenshots/studio.png)

## Calage de la projection

Dans **Déformation**, choisissez de 1 à 24 subdivisions par axe. La grille démarre à 4 × 4. Activez **Modifier la grille** et déplacez les points, y compris ceux du bord. Les nouvelles subdivisions reprennent le calage existant par interpolation. Une grille moins dense peut perdre une partie des corrections locales. **Réinitialiser** remet les points en place et conserve le nombre de subdivisions.

| Raccourci | Action |
| --- | --- |
| **F** | Active ou quitte le plein écran. |
| **Espace** | Met en pause ou relance la lecture. |
| **G** | Affiche ou masque la grille. |
| **H** | Affiche ou masque le panneau de réglages. |
| **O** | Masque la grille, le panneau et la barre de commandes. Une seconde pression restaure leur état. |
| **Page précédente / suivante** | Sélectionne un point lorsque la grille a le focus. |
| **Flèches** | Déplace le point sélectionné. Maintenez **Maj** pour un pas plus grand. |

![Grille de calibration superposée à la projection](docs/screenshots/calibration.png)

## Effets

Le menu **Animation → Effet** regroupe les effets de motion design et les effets classiques. **Construction typographique** ouvre un choix de variantes, de l’**Affiche éditoriale** au **Tableau à palettes**. Le groupe **Motion design** propose notamment **Éclats de lettres**, **Presse oblique**, **Contreforme** et **Prisme plié**. Ajustez **Intensité** pour moduler l’effet, puis utilisez **Repartir du début** pour revoir l’entrée.

[Voir la galerie des 27 animations](docs/animations.md).

![Composition typographique animée dans TxtMapper](docs/screenshots/motion-design.png)

## Sauvegarde et export

- **JSON** — Dans **Fichiers**, exportez un fichier `txtmapper.json` pour transmettre les textes, leurs réglages, la grille et la cadence vidéo. **Importer JSON** recharge ces paramètres. Le navigateur conserve aussi les réglages localement quand son stockage est disponible.
- **Vidéo** — Sélectionnez **60 i/s** ou **30 i/s**, puis lancez **Exporter la séquence en vidéo**. Le téléchargement démarre après la dernière ligne. La vidéo comprend la déformation, sans grille ni commandes. Avec WebCodecs et VP8, l’encodage produit un WebM à cadence fixe. Le mode de secours utilise la capture en temps réel et la cadence peut varier selon le navigateur.
- **Compatibilité JSON** — Le format actuel est en version 1. Les champs absents retrouvent leur valeur par défaut. Les points sont des couples `[x, y]` normalisés entre 0 et 1, rangés de gauche à droite puis de haut en bas. Une grille de `columns × rows` cellules comporte `(columns + 1) × (rows + 1)` points. Si les points importés sont invalides, TxtMapper utilise une grille régulière.

## Reprendre le développement

| Fichier | Rôle |
| --- | --- |
| [`index.html`](index.html) et [`style.css`](style.css) | Structure et style de l’interface, ordre de chargement des scripts. |
| [`app.js`](app.js) | État, validation JSON, interface, animation, grille WebGL et pilotage de l’enregistrement. |
| [`motion-composition.js`](motion-composition.js) | Effets de composition pour mots et lettres. |
| [`motion-graphic.js`](motion-graphic.js) | Effets de découpe, de pliage et de cadrage. |
| [`webm.js`](webm.js) | Assemble les images VP8 encodées en un fichier WebM. |
| [`google-fonts.js`](google-fonts.js) | Catalogue des familles Google Fonts utilisé par le sélecteur. |

`paint(settings, sequence, time)` dessine une image sur un canvas 2D. Le moteur WebGL initialisé par `createRenderer()` projette ensuite cette image sur un maillage triangulé. `renderFrame()` relie ces étapes et sert à l’aperçu comme à l’export. La grille de réglage est dessinée sur un canvas distinct.

Pour ajouter un effet de motion design, ajoutez une entrée `{ label, draw }` avec un identifiant stable dans `motionCompositionEffects` ou `motionGraphicEffects`. Le menu et la validation JSON récupèrent automatiquement ces entrées. La fonction `draw(ink, settings, message, frame, strength)` reçoit un contexte 2D local au texte, la phase en cours et une intensité de 0 à 1. Basez le mouvement sur `frame.phase` et `frame.visibility` pour retrouver le même résultat à un instant donné dans l’aperçu et la vidéo.

### Vérifier une modification

1. Ouvrez l’application, saisissez quelques lignes accentuées et testez l’effet pendant l’entrée, au centre et à la sortie. Modifiez aussi l’intensité.
2. Déplacez plusieurs points de la grille, y compris près du bord. Exportez puis réimportez le JSON et vérifiez qu’il reproduit les réglages.
3. Exportez une courte séquence à 30 puis à 60 i/s. Ouvrez les vidéos et vérifiez le format 1920 × 1080, l’ordre des textes et la déformation.

Avec Node.js, vous pouvez vérifier la syntaxe des scripts avant l’essai dans le navigateur.

```sh
node --check app.js
node --check motion-composition.js
node --check motion-graphic.js
node --check webm.js
node --check google-fonts.js
```
