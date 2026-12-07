# Planning Crèche

Prototype statique compatible avec GitHub Pages.

## Publication sur GitHub Pages

1. Crée un dépôt GitHub, par exemple `planning-creche`.
2. Ajoute `index.html` à la racine du dépôt.
3. Ouvre **Settings → Pages**.
4. Dans **Build and deployment**, sélectionne **Deploy from a branch**.
5. Choisis la branche `main` et le dossier `/ (root)`, puis valide.
6. Après quelques minutes, GitHub fournit l'adresse publique du site.

## Fonctionnalités du prototype

- Saisie des postes de travail variables pour deux parents, y compris les postes de nuit.
- Création manuelle des créneaux de crèche.
- Proposition de brouillons pour les jours de semaine d'un mois.
- Suivi des statuts de réservation.
- Paramètres d'ouverture de la crèche, trajets et échéance.
- Export de calendrier `.ics` et sauvegarde/restauration JSON.

## Limites importantes

Cette version est un prototype local : les données sont enregistrées dans le stockage du navigateur (`localStorage`). Elles ne sont pas partagées entre les appareils ni entre les comptes de Benjamin et Noémie. L'export ICS est manuel ; il ne constitue pas une synchronisation Google Agenda. Les notifications push automatiques nécessitent un service serveur.

Ne stockez pas d'informations sensibles dans cette version et ne considérez pas le site comme un espace familial sécurisé multi-utilisateur.

## Évolution prévue

Pour une vraie version familiale partagée : connecter l'interface à Supabase (Auth, PostgreSQL, règles RLS), puis ajouter une fonction serveur pour la synchronisation Google Calendar et les notifications programmées. Les secrets OAuth et les clés privées ne doivent jamais être placés dans le code public du dépôt.
