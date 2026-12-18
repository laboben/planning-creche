# Planning Crèche — structure technique

Application web statique (HTML + CSS + JavaScript sans framework, sans étape de build), hébergée sur GitHub Pages.
Les données sont enregistrées dans le navigateur (`localStorage`) et, si activée, synchronisées avec Firebase (Firestore).

## Arborescence

```
index.html                 Balisage de la page (onglets, formulaires, boîtes de dialogue) + chargement des fichiers
css/                       Feuilles de style (à charger dans l'ordre des numéros)
  01-tokens.css            Variables : couleurs, rayons, ombres, thème sombre
  02-base.css              Base, en-tête, mise en page générale
  03-forms.css             Formulaires, boutons, messages, pastilles de statut
  04-components.css        Statistiques, cartes d'entrée, barre d'onglets
  05-calendar.css          Calendrier mensuel / hebdomadaire et pastilles
  06-overlays.css          Tableaux, notifications (toast), boîtes de dialogue
  07-responsive.css        Écran large, tablette, téléphone (barre d'onglets basse, grille compacte)
  08-sections.css          Menus dépliants, échéancier, créneaux de garde (cartes)
  09-accessibility.css     Appareils tactiles, réduction des animations
  10-print.css             Modèle d'impression « Synthèse crèche »
js/                        Scripts classiques (à charger dans l'ordre des numéros)
  01-utils.js              $, dates du jour, identifiants, échappement HTML, chargement de la bibliothèque Excel
  02-dates.js              Semaines ISO, périodes de réservation, calculs en minutes
  03-state.js              État par défaut, chargement local, mois et vue actifs
  04-sync-firebase.js      Sauvegarde locale, synchronisation Firebase, fusion à trois voies
  05-firebase-ui.js        Connexion / synchronisation (interface)
  06-navigation.js         Notifications, onglets, vue et mois du calendrier
  07-settings.js           Réglages (parents, crèche, trajets)
  08-shifts.js             Postes de travail : ajout, suppression, liste
  09-import-planning.js    Import Excel / CSV des plannings
  10-holidays.js           Jours fériés français et jours de fermeture
  11-needs.js              Besoin de garde et calcul automatique des créneaux
  12-slots.js              Créneaux de garde (statuts, horaires, cartes)
  13-deadlines.js          Échéancier annuel, dates butoirs, export .ics
  14-calendar.js           Calendrier et tableau de bord
  15-exports.js            Exports .ics / JSON, modèle CSV, récapitulatif, réinitialisation
  16-closures-relays.js    Fermetures exceptionnelles, relais, alertes « garde à trouver »
  17-models.js             Postes types (modèles)
  18-quick-add.js          Saisie rapide depuis le calendrier
  19-shift-edit.js         Modification d'un poste
  20-print.js              Impression de la synthèse
  21-app.js                Rendu global (renderAll) et démarrage — toujours en dernier
```

Les fichiers `icon.png`, `icon1.png` et `manifest.webmanifest` restent à la racine du dépôt, à côté de `index.html`.

## Principes

- **Scripts classiques, pas de modules** : tous les fichiers partagent la même portée globale (`state`, `$`, `notify`, `renderAll`…). C'est nécessaire car le HTML utilise des attributs `onclick="…"` qui appellent des fonctions globales.
- **L'ordre de chargement compte** pour le code exécuté au chargement (déclarations `const` / `let`, gestionnaires `$("…").onclick = …`). Les fonctions peuvent, elles, être appelées de n'importe quel fichier une fois la page chargée.
- **`21-app.js` démarre l'application** : `renderAll()` = `renderCore()` + `renderExtras()` + `renderModels()`. Tout nouveau bloc d'affichage s'ajoute dans l'un de ces trois appels (il n'y a plus de surcharge de `renderAll` à plusieurs endroits).
- **Version de cache** : les liens ont un suffixe `?v=1`. Après un déploiement, remplacer `v=1` par `v=2`, etc. dans `index.html` (rechercher/remplacer) pour forcer les navigateurs à recharger les fichiers.

## Où modifier quoi

| Besoin | Fichier |
| --- | --- |
| Couleurs, thème clair/sombre | `css/01-tokens.css` |
| Disposition téléphone / tablette | `css/07-responsive.css` |
| Aspect du calendrier et des pastilles | `css/05-calendar.css` (+ règles téléphone dans `07-responsive.css`) |
| Cartes des créneaux et de l'échéancier | `css/08-sections.css` + `js/12-slots.js`, `js/13-deadlines.js` |
| Règles de calcul du besoin de garde | `js/11-needs.js` |
| Jours fériés / fermetures | `js/10-holidays.js`, `js/16-closures-relays.js` |
| Alertes du tableau de bord | `js/16-closures-relays.js` (`renderExtras`) |
| Impression A4 | `js/20-print.js` + `css/10-print.css` |
| Synchronisation Firebase | `js/04-sync-firebase.js`, `js/05-firebase-ui.js` |
| Import Excel / CSV | `js/09-import-planning.js`, `js/13-deadlines.js` |

## Déploiement (GitHub Pages)

1. Envoyer **tout le contenu du dossier** dans le dépôt, en conservant les sous-dossiers `css/` et `js/` (bouton « Add file → Upload files », glisser le dossier ou son contenu).
2. Vérifier que `index.html`, `css/`, `js/`, ainsi que `icon.png`, `icon1.png` et `manifest.webmanifest` sont bien à la racine du dépôt.
3. Attendre la fin du déploiement (onglet *Actions*, coche verte), puis ouvrir le site en navigation privée.
4. En cas de doute, ouvrir `https://…/js/21-app.js` : le fichier doit s'afficher en entier (il se termine par `pullFromFirebase(true); }`).

Les fichiers étant courts (30 à 240 lignes), une troncature à l'envoi est beaucoup plus simple à repérer qu'avec l'ancien fichier unique de 140 Ko.

## Vérification rapide après modification

1. Ouvrir la console du navigateur : aucune erreur rouge au chargement.
2. Parcourir les cinq onglets, ajouter un poste, lancer « Calculer les besoins », recharger la page : les données doivent être conservées.
3. Tester en largeur téléphone (≈ 390 px), en mode clair et sombre.
4. Cliquer sur « Imprimer / Synthèse » et vérifier l'aperçu.

## Points d'attention

- **Clé Firebase** : `apiKey` figure dans `js/04-sync-firebase.js`. Pour une application web Firebase, cette clé n'est pas secrète, mais la protection des données repose entièrement sur les **règles de sécurité Firestore**. Elles doivent n'autoriser la lecture et l'écriture qu'aux comptes du foyer.
- **Données personnelles** : le plus sûr est de ne jamais déposer d'export JSON de données réelles dans le dépôt public.
