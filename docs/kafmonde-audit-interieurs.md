# Audit des récits d’intérieurs

Référence : les neuf fiches « Le Plateau » à « Le Kafsetup » de `kafmonde-engagements.md`, comparées aux récits et aux hooks des cartes.

| Lieu | État vérifié | Écart restant |
|---|---|---|
| Plateau | Buzzer sur la zone déclenche le récit; la régie transmet votes et compte à rebours. La caméra choisit ensuite un pupitre ou le cadre large. Noël change palette et habillage. | L’essai de caméra sur le mauvais pupitre n’est pas déclenché par un événement de décor identifiable; le cadrage d’essai reste une oscillation générique. Aucun indice de réponse n’est dessiné par le récit. |
| Kafboîte | La danse dans la zone produit des pas; plusieurs danseurs élargissent les anneaux. Variante Noël et plancher sans scintillement animé en mode calme. | Le DJ qui montre puis cède le pas et la photo facultative ne sont pas représentés explicitement. Les dalles sont des anneaux, pas des motifs d’appuis mémorisés. |
| Ancienne Kafboîte | Le même plancher rétro ouvre des rideaux; les combinaisons de pas construisent un générique à silhouettes. Noël préserve le dessin de fond. | La bobine et l’accessoiriste ne constituent pas le disque retourné/épousseté; le générique ne reprend pas précisément le dernier pas de chaque personne. Pas de carte `vieilleboite.js` distincte : le récit est enregistré dans `recits-interieurs.js`. |
| Oubliettes | Le levier réel transmet l’opérateur et une personne à la chaîne; le dessin de plan et Miette sont présents. Les lignes de Tocar ont leur variante Noël. | Le mécanisme du récit montre un plan, mais aucune seconde page déclenchée par le duo; le retour de Tocar au point de départ n’est pas animé par cette scène. |
| Égouts | Le hook réel transmet vanne, baignoire et partenaire; le récit dessine le convoi/chaussette avec décor Noël. | La cascade, la récupération successive des canetons et la distinction visuelle objets décoratifs/ramassables ne sont pas matérialisées dans le récit. |
| Salle du trône | Révérences déclenchent le banquet en duo; la scène ajoute maintenant trois portraits encadrés, dont le dernier mime la couronne. La carte gère déjà les bonnets de Noël. | Les armures qui s’inclinent/perdent l’équilibre et les chemins de sortie/trappe restent gérés par la carte, hors scène du récit. |
| Kafkanap | Clap, rebond/spot et affiche à deux poses sont dessinés; habillage Noël sans cadeau ajouté au sapin. | L’accessoiriste se déplace sur une ligne, sans escalader les coutures; l’affiche est une scène transitoire, mais titre saisonnier fixe à Noël. La lumière peut couvrir la photo de fond via un halo très large. |
| Kafkuisine | Ventilateur, goutte, torchon et chaussette sont dessinés; recette/vaisselle Noël présente. | Le robinet n’a pas de hook récit dédié : le duo s’appuie sur assise détectée. Pas de traversée en tasse ni retour par la hotte; la bûche n’a pas de garde de zone mesurable. |
| Kafsetup | Webcam et micro déclenchent les phases; équipe, générique réfléchi et palette Noël visibles. Les hooks n’accèdent qu’aux assises fictives. | Le câble est une courbe décorative fixe et ne rejoint pas une prise visible; aucun essai de prise à l’autre bout. Le reflet existe, mais la statue ne termine pas sa phrase au silence. |

Contrôle ciblé : `node tests/monde-recits.cjs`.
