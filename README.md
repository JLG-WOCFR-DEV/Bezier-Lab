<!-- readme-explicatif-fr -->

# Bézier Lab · Du point d’ancrage à la forme

Apprendre l’outil Plume dans l’Académie, reproduire des silhouettes dans les défis puis composer et exporter en SVG dans l’Atelier.

*Version documentée sur la branche `main`, révision `905fc259`.*

![Le cours d’anatomie des courbes et leurs points de contrôle](docs/readme/01-apercu.webp)

*Le cours d’anatomie des courbes et leurs points de contrôle* [Source](https://github.com/JLG-WOCFR-DEV/Bezier-Lab/blob/905fc259442dfb8d81a7ce07ef4b8933f7d70f99/previews/course-anatomy-1440.png)

![Exercice de l’Académie sur les poignées](docs/readme/02-apercu.webp)

*Exercice de l’Académie sur les poignées* [Source](https://github.com/JLG-WOCFR-DEV/Bezier-Lab/blob/905fc259442dfb8d81a7ce07ef4b8933f7d70f99/previews/preview-academy-mirrors.png)

## L’idée centrale

Les poignées déterminent la tangente au départ et à l’arrivée d’une courbe cubique. Les courbes SVG restent la référence éditable, tandis qu’un contour dérivé alimente la géométrie constructive.

## Suivre le code

- [`geometry-core.js`](https://github.com/JLG-WOCFR-DEV/Bezier-Lab/blob/905fc259442dfb8d81a7ce07ef4b8933f7d70f99/geometry-core.js)
- [`geometry-loader.js`](https://github.com/JLG-WOCFR-DEV/Bezier-Lab/blob/905fc259442dfb8d81a7ce07ef4b8933f7d70f99/geometry-loader.js)
- [`geometry-worker.js`](https://github.com/JLG-WOCFR-DEV/Bezier-Lab/blob/905fc259442dfb8d81a7ce07ef4b8933f7d70f99/geometry-worker.js)
- [`state-codecs.js`](https://github.com/JLG-WOCFR-DEV/Bezier-Lab/blob/905fc259442dfb8d81a7ce07ef4b8933f7d70f99/state-codecs.js)

## Stack technique

HTML, CSS, JavaScript et SVG natifs, Cavalier Contours chargé dans un Worker, outils de construction Node.js.

## Quatre points suffisent pour une courbe cubique

Deux extrémités `P0` et `P3` et leurs points de contrôle `P1` et `P2` déterminent la courbe `B(t)`, avec `t` entre 0 et 1.

```text
B(t) = (1−t)³ P0 + 3(1−t)²t P1 + 3(1−t)t² P2 + t³ P3
```

À gauche, la tangente suit `P1 − P0`. À droite, elle suit `P3 − P2`. Aligner les poignées de part et d’autre d’une ancre donne une tangente commune. Leur longueur influe sur la façon dont la courbe quitte l’ancre ou y arrive. Le contour dérivé utilisé par Cavalier Contours est calculé dans le Worker. Le document SVG conserve ses points de contrôle pour continuer à éditer la forme.

## Essayer

Ouvrir `index.html`. Placer deux points, tirer les poignées, fermer le chemin. Observer le remplissage et essayer un décalage signé dans l’Atelier.

Ouvrir la page avec le dossier complet.

## Pour aller plus loin

- [Guide d’origine](README-GUIDE.md)
- [Tutoriel Nodevember de yapitw, modèle éditorial](https://github.com/yapitw/nodevember/blob/main/2026/day02-furniture-v3-corner/tutorial/README.md)
