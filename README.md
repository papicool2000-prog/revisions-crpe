# Révisions CRPE 2027

Application web installable (PWA) pour préparer les écrits du CRPE 2027 (voies bac+3 et bac+5) : planning calé sur le 30 mars 2027, fiches par notion avec renvoi au manuel, cartes en répétition espacée, quiz, sujets blancs chronométrés, suivi et simulateur de moyenne, module arts, carnet d'erreurs, journal de bord, bibliographie, rappels et minuteur Pomodoro. Fonctionne hors ligne après la première ouverture.

## Fichiers
- `index.html` : structure et thème (variables CSS « Cahier et encre »)
- `app.js` : logique de l'application
- `content.js` : contenu (notions du référentiel, points clés, cartes, quiz, œuvres, sujets blancs originaux)
- `config.js` : configuration Firebase (vide = données sur l'appareil uniquement)
- `sw.js`, `manifest.webmanifest`, `icons/`, `fonts/`, `vendor/` : hors ligne et installation

## Activer la synchronisation PC / téléphone (Firebase, gratuit)
1. Sur https://console.firebase.google.com : « Créer un projet » (Google Analytics inutile).
2. Build > Authentication > Commencer > Sign-in method : activer « E-mail/Mot de passe » puis « Lien envoyé par e-mail (connexion sans mot de passe) ».
3. Authentication > Settings > Domaines autorisés : ajouter `papicool2000-prog.github.io`.
4. Build > Firestore Database > Créer une base : mode production, emplacement UE (par exemple `eur3` ou `europe-west9` Paris).
5. Firestore > Règles : coller le contenu de `firestore.rules`, publier.
6. Paramètres du projet > Vos applications > icône Web `</>` : enregistrer l'application, copier l'objet `firebaseConfig` et le coller dans `config.js` (`window.FB={...}`).
7. Dans l'appli : Réglages > Synchronisation, saisir son e-mail, ouvrir le lien reçu sur chaque appareil.
