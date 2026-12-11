# 👶 Planning Crèche — Gestion Familiale

Application web progressive (PWA) légère et autonome permettant de croiser les plannings professionnels de deux parents, de calculer automatiquement les besoins de garde en crèche, de suivre les réservations et de gérer les échéances annuelles.

---

## ✨ Fonctionnalités principales

### 🗓️ Tableau de bord & Calendrier familial
* **Synthèse « Qui dépose, qui récupère ? »** : affichage immédiat pour aujourd'hui et demain du parent responsable du dépôt et de la récupération, ainsi que des éventuels relais (grands-parents, nounou).
* **Double vue calendrier** : navigation fluide en vue **mensuelle** (avec numéros de semaines ISO) ou **hebdomadaire**.
* **Saisie rapide** : clic direct sur n'importe quelle case du calendrier pour ajouter, modifier ou supprimer un poste en un clic.
* **Détection proactive d'alertes** : signalement des dépassements d'horaires d'ouverture/fermeture, des réservations devenues inutiles, des jours de fermeture de crèche sans relais et des échéances imminentes.

### 💼 Gestion des plannings & Import Excel/CSV
* **Saisie manuelle et postes types en série** : application rapide de modèles personnalisables (ex. *Jour 07:00–19:00*, *Nuit 19:00–07:00*, *Transverse*) sur plusieurs jours du mois.
* **Gestion native des postes de nuit** : tout poste dont l'heure de fin est inférieure ou égale à l'heure de début (ex. `21:00 → 06:45`) est automatiquement basculé sur le lendemain avec prise en compte du temps de récupération configurable.
* **Import Excel (`.xlsx`, `.xls`) et `.csv`** : mapping automatique ou manuel des colonnes, mémorisation des formats d'import habituels et filtrage automatique des doublons.

### ⚡ Calcul automatique & Suivi des réservations
* **Moteur de calcul des besoins** : détermine les créneaux de garde théoriques en croisant les horaires des deux parents, les temps de trajet (*Domicile ↔ Crèche ↔ Travail*), la marge de transmission en fin de poste, la récupération post-garde de nuit et la durée minimale d'accueil.
* **Suivi du cycle de vie des créneaux** : distinction entre le besoin théorique calculé, l'horaire souhaité et l'horaire confirmé par la crèche (`À réserver` → `Réservé` → `À modifier` → `Annulé`).
* **Fermetures, relais & estimation financière** : gestion des périodes de fermeture de la structure, des relais familiaux et estimation mensuelle du coût selon le tarif horaire.
* **Exports pratiques** :
  * Copie en un clic d'un récapitulatif formaté prêt à être envoyé par e-mail à la crèche.
  * Export calendrier `.ics` séparé pour les gardes crèche, les plannings des parents et les dates butoirs.

### ⏰ Échéancier annuel crèche
* Importation directe du calendrier annuel des dates butoirs (par lots de semaines ISO).
* Rappels visuels à J-7, J-3 et le jour J, et validation en lot (« Valider lot ») basculant automatiquement les créneaux des semaines concernées au statut *Réservé*.

### ☁️ Synchronisation multi-appareils & Hors ligne
* **Local-first** : fonctionnement complet hors ligne avec persistance dans `localStorage` et sauvegarde/restauration intégrale au format `.json`.
* **Synchronisation Firebase (optionnelle)** : partage en temps réel du foyer via **Firebase Authentication** (e-mail/mot de passe) et **Cloud Firestore** (API REST), avec fusion intelligente (3-way merge) pour éviter les conflits d'édition simultanée.

---

## 🛠️ Architecture technique

L'application est conçue pour être **zéro-dépendance côté serveur** et déployable immédiatement sur n'importe quel hébergement statique (GitHub Pages, Netlify, Vercel) :

* **Frontend** : HTML5, CSS3 (Variables CSS, Grid/Flexbox, mode impression `@media print`), JavaScript Vanilla (ES2022+).
* **PWA** : fichier `manifest.webmanifest` et icônes pour installation sur écran d'accueil (Android / iOS).
* **Parseur tableur** : chargement dynamique à la demande de [SheetJS (`xlsx`)](https://sheetjs.com/) via CDN avec repli CSV natif.
* **Backend Cloud** : appels directs aux API REST Firebase Identity Toolkit & Firestore (aucun SDK lourd requis).

---
