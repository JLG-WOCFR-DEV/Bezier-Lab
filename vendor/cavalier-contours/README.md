# Cavalier Contours — copie distribuée

Cette arborescence contient le bundle navigateur utilisé par Bézier Lab et les licences amont.

- Paquet : `cavalier-contours-js@0.1.1`
- Source : <https://github.com/msurguy/cavalier-contours-js>
- Licence : MIT ou Apache-2.0
- Sortie générée : `cavalier-contours.iife.js`

Ne pas modifier directement le bundle. Après une installation npm propre :

```text
npm run build:geometry
npm run check:geometry
```

Le point d'entrée contrôlé est `scripts/cavalier-entry.js` et le processus déterministe est décrit dans `scripts/build-cavalier.mjs`.
