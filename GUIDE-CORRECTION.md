# Guide de correction — Bézier Lab 2.3

## 1. Travailler sans révéler immédiatement la solution

L’aide progressive se trouve dans le panneau **Propriétés**, section **Affichage**. La touche `H` permet également de passer au niveau suivant.

### Niveau 0 — Aucune

Utilisez uniquement la cible et le corridor de tolérance. C’est le mode de référence pour une tentative notée sans assistance.

### Niveau 1 — Nœuds

Des halos indiquent les zones d’ancrage de la solution experte. Ils ne révèlent ni le contour exact ni les poignées.

Ce niveau sert surtout à corriger :

- un excès de nœuds ;
- des nœuds placés au milieu d’une courbe ;
- l’absence de nœud à un changement de direction.

### Niveau 2 — Tangentes

Les directions des poignées apparaissent avec une longueur normalisée. La véritable longueur reste cachée.

Ce niveau sert à comprendre :

- la direction de départ et d’arrivée d’une courbe ;
- les tangentes horizontales ou verticales ;
- les points d’inflexion ;
- les ruptures de tangente.

### Niveau 3 — Solution exacte

Le contour expert, les nœuds et les poignées complètes sont affichés. Utilisez ce niveau comme correction finale ou démonstration.

Le score n’est pas artificiellement diminué. En revanche, le niveau maximal d’aide utilisé est enregistré dans le résultat et l’export JSON.

## 2. Lire le plan de reprise

Après **Vérifier**, le panneau de score affiche jusqu’à trois corrections prioritaires.

Chaque entrée contient :

- un numéro de priorité ;
- une zone spatiale ;
- un diagnostic ;
- un écart en pixels ;
- un écart relatif à la taille de la cible.

### Déborde à l’extérieur

Une partie du tracé utilisateur se trouve hors de la silhouette cible. Réduisez la poignée qui pousse la courbe vers l’extérieur ou rapprochez l’ancre.

### Rentre trop à l’intérieur

La courbe coupe la silhouette. Allongez ou réorientez la poignée vers l’extérieur.

### Laisse une partie de la cible non couverte

La cible possède une zone éloignée de tout point du tracé utilisateur. Ce cas apparaît notamment lorsqu’une pointe, un sommet ou une bosse est trop aplati.

## 3. Centrer une correction

Cliquez une entrée du plan, ou utilisez **Voir la zone prioritaire** dans le résultat.

Bézier Lab :

1. ferme le résultat ;
2. passe en Sélection directe ;
3. centre le canevas sur l’erreur ;
4. zoome entre 225 et 275 % selon la gravité ;
5. sélectionne le nœud utilisateur le plus proche ;
6. trace un vecteur rouge entre le tracé et la cible.

Le message local reste visible jusqu’à la prochaine modification.

## 4. Ordre de correction conseillé

1. Corrigez d’abord les zones indiquées comme critiques.
2. Vérifiez l’emplacement des nœuds avec l’aide de niveau 1.
3. Réglez les directions avec le niveau 2.
4. Comparez les longueurs au niveau 3 seulement si nécessaire.
5. Relancez la vérification après chaque groupe de modifications.

## 5. Interpréter les métriques

- **Contour** : proximité géométrique bidirectionnelle.
- **Silhouette** : intersection des surfaces pour un contour fermé.
- **Économie** : respect du nombre idéal de nœuds.
- **Erreur moyenne** : tendance générale.
- **Erreur locale P95** : défauts importants sans être dominés par un seul point extrême.

Un bon score moyen peut encore cacher une pointe locale. Le plan de reprise et le P95 sont donc plus utiles que le score seul pour affiner les poignées.
