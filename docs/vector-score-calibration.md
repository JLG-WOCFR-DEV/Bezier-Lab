# Calibration du score vectoriel

- Contrat : `VEC-301` à `VEC-305`
- Version : 1
- Mode livré : `shadow`
- Gate D : **NO-GO — bascule différée**

## Décision

Le score visible, les seuils de validation et la maîtrise restent calculés par le mécanisme raster historique. Après une évaluation, un calcul différé compare silencieusement son IoU raster à un IoU vectoriel Cavalier. Le résultat vectoriel n'influence ni l'interface, ni la progression, ni les recommandations.

La Gate D est fermée pour cette livraison. Même une forme simple déclarée `supported` alimente seulement le rapport shadow : aucune famille n’est activée progressivement et aucune réussite ne dépend du score vectoriel.

La pondération de référence reste inchangée : contour `0,64`, silhouette `0,26`, efficacité `0,10`. Les seuils `passScore`, le seuil de maîtrise et les bornes de validation locale ne changent pas dans ce lot.

## Catégories éligibles

Une comparaison vectorielle est déclarée `supported` seulement si les deux formes :

- sont fermées ;
- possèdent exactement un extérieur normalisé ;
- ne contiennent ni trou, ni îlot, ni contour rejeté ;
- disposent d'un chemin SVG/Bézier canonique pour l'utilisateur et la solution experte.

Les chemins ouverts, formes composées et géométries ambiguës conservent le raster et apparaissent comme non prises en charge dans le rapport. Ce choix rend la Gate D explicite : aucune nouvelle famille ne peut basculer sans étendre le corpus et documenter sa calibration.

## Paramètres

| Paramètre | Valeur | Justification |
|---|---:|---|
| Tolérance d'aplatissement | `0,35` unité SVG | Plus fine que les tolérances pédagogiques, cohérente avec le diagnostic continu et bornée par le contrat d'aplatissement. |
| Écart IoU shadow surveillé | `≤ 0,025` | Un écart de 2,5 points de silhouette ne déplace au maximum que 0,65 point du score pondéré. |
| Budget `geometry.score` p95 | `≤ 60 ms` | Même enveloppe que les comparaisons et booléens existants. |
| Politique d'erreur | raster | Une erreur, une aire d'union vide ou une topologie non validée ne modifie jamais le résultat utilisateur. |

## Corpus et preuves

Le corpus automatisé vérifie :

- identité de deux carrés : IoU `1` ;
- rectangles chevauchants : intersection `3 000`, union `12 600`, IoU `0,23809523809523808` ;
- déterminisme des aires et de l'IoU sur deux appels ;
- rejet explicite d'un chemin ouvert et d'une forme composée ;
- niveau `angles-nets` reproduit exactement : rapport par niveau et famille, score visible inchangé et écart dans la borne de calibration ;
- correction réelle ramenée à un segment Bézier et à `t ∈ [0,1]`.

Le banc navigateur publie les mesures courantes de `geometry.score`, `geometry.flatten` et `geometry.boolean` dans `QA-PERFORMANCE.json`, après séries froides et chaudes sur le corpus de complexité. Le chargement initial reste nul : Cavalier est matérialisé seulement au premier score fermé éligible.

## Rapport exportable

`BezierLab.getVectorShadowReport()` renvoie le format `bezier-lab-vector-shadow-report` avec :

- un enregistrement par niveau ;
- la famille pédagogique ;
- IoU raster et vectoriel, delta IoU ;
- score historique, score vectoriel simulé et delta ;
- agrégats globaux et par famille ;
- version et paramètres de calibration.

Le même rapport est inclus dans l'export `bezier-lab-results` version 2. Les dernières métriques shadow sont conservées dans la progression version 3, mais ne sont jamais relues pour décider d'une réussite.

## Réouverture éventuelle de Gate D

Le statut actuel est **NO-GO** et ne constitue pas un plan d’activation. Une décision future distincte ne pourra être instruite qu’après : corpus représentatif complet, écarts documentés sous la borne, budgets verts dans les trois modes, prise en charge explicite de la topologie, audit des fallbacks et absence de déplacement non justifié des seuils de validation.
