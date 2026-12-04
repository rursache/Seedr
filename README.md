# Seedr (fork)

<img src="assets/logo.svg" alt="logo" width="150">

Ce dépôt est un fork personnel de [Seedr](https://github.com/rursache/Seedr) par [rursache](https://github.com/rursache).

Pour tout ce qui concerne le projet lui-même (fonctionnement, installation, configuration, variables d'environnement, profils de clients, thèmes, API, avertissements d'usage), référez-vous au [README du projet original](https://github.com/rursache/Seedr#readme). Ce fichier ne décrit que les changements apportés dans ce fork.

## Image Docker

Le fork publie sa propre image. Pour l'utiliser, remplacez l'image d'origine par celle-ci dans `docker-compose.yml` ou dans votre commande `docker run` :

```yaml
image: ghcr.io/bobthebignose/seedr:latest
```

Tout le reste de l'installation est identique au projet original.

## Changements dans ce fork

### Objectif de ratio tiré entre un minimum et un maximum

- Le réglage unique d'objectif de ratio est remplacé par une plage **Min Ratio / Max Ratio** dans les Settings
- Chaque torrent tire son propre objectif dans cette plage au moment où il est ajouté, pour que les torrents ne s'arrêtent pas tous au même ratio. Le tirage est conservé dans `state.json`, donc l'objectif ne change pas au redémarrage, et il se déplace proportionnellement si la plage est modifiée
- Mettre la même valeur en min et max donne un objectif fixe, -1 des deux côtés désactive l'objectif de ratio
- L'objectif peut être remplacé torrent par torrent en cliquant dessus dans la liste (-1 = illimité), et le bouton Auto revient à la plage
- Un ancien `config.json` avec `uploadRatioTarget` est migré automatiquement vers une plage fixe

### Objectif de temps de seed tiré de la même façon

- Nouvelle plage **Min Seed Time / Max Seed Time** (en heures) dans les Settings, qui fonctionne comme le ratio : chaque torrent tire son objectif dans la plage à l'ajout, le tirage est conservé, -1 sur une borne rend l'autre fixe et -1 des deux côtés désactive l'objectif
- L'objectif peut aussi être remplacé torrent par torrent depuis sa ligne
- Le temps de seed n'avance que lorsque le torrent est actif et que sa dernière annonce a réussi

### Torrent terminé seulement quand les deux objectifs sont atteints

- Un torrent qui atteint son ratio ne reçoit plus de bande passante (le ratio ne dépasse donc pas l'objectif), mais il continue d'annoncer jusqu'à atteindre son temps de seed, pour éviter un hit and run sur les trackers privés. Il est alors affiché **Ratio met**
- Le badge **Completed** n'apparaît que lorsque le ratio et le temps de seed sont tous deux atteints

### Suppression automatique après la fin

- Nouveau réglage **Delete After Goal Reached** (en jours) : un torrent terminé est supprimé (annonce `stopped`, retrait de la liste et suppression du fichier `.torrent`) X jours après avoir atteint ses objectifs. -1 désactive la suppression
- La ligne du torrent indique quand la suppression aura lieu (**Deletes in ...**)

### Seed des torrents privés uniquement

- Seuls les torrents privés sont annoncés. Un torrent est privé si son fichier porte le drapeau `private=1` (BEP 27) ou si l'un de ses trackers figure dans la liste blanche
- Nouvelle section **Settings > Private Trackers** avec une liste blanche (trackers considérés comme privés) et une liste noire (trackers considérés comme publics, prioritaire sur le drapeau et la liste blanche). Un domaine couvre aussi ses sous-domaines
- Un torrent public est ajouté inactif avec le badge **Public** : il n'est jamais annoncé et le délai de suppression automatique démarre immédiatement
- Le bouton **Seed anyway** sur la ligne d'un torrent public force son seed malgré tout

### Liste des torrents groupée par état d'objectif

La liste n'est plus groupée par tracker mais en blocs selon l'avancement des objectifs :

- **Seeding (Ratio + Seeding Time)** : ratio et temps de seed encore à atteindre
- **Seeding (Ratio)** : temps de seed atteint, ratio encore à atteindre
- **Seeding (Seeding Time)** : ratio atteint, le torrent annonce sans upload jusqu'à son temps de seed
- **Seeding (No Goal)** : affiché seulement si un torrent n'a aucun objectif
- **Completed** : les deux objectifs sont atteints, avec le compte à rebours de suppression si un délai est réglé
- **Excluded** : tracker public ou en liste noire, jamais annoncé

### Raccourcis de liste blanche et liste noire

Chaque ligne affiche le nom de son tracker avec deux raccourcis : un clic ajoute l'hôte du tracker à la liste blanche ou à la liste noire des Settings (et le retire de l'autre liste), un nouveau clic sur le raccourci actif le retire.

### Ratio et temps de seed regroupés

Chaque ligne affiche le ratio et le temps de seed sous la forme **actuel / objectif**, précédés d'une petite icône (flèches pour le ratio, chronomètre pour le temps de seed, libellé complet au survol), et le compte à rebours de suppression avec une icône de corbeille en rouge. Un clic sur l'objectif permet toujours de le remplacer pour ce torrent.

### Choix des torrents privés et publics

Deux interrupteurs dans **Settings > Private and Public Trackers** : **Seed private torrents** (activé par défaut) et **Seed public torrents** (désactivé par défaut). Les torrents d'un type désactivé vont dans le bloc **Excluded**, ne sont jamais annoncés et sont supprimés après le délai, sauf clic sur **Seed anyway**. Les listes blanche et noire décident toujours de ce qui compte comme privé.
