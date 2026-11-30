================================================================================
AttendifyAI - Guide de Deploiement & Execution (Enseignant / Evaluateur)
================================================================================

Ce guide presente deux manieres de lancer AttendifyAI :
  - METHODE 1 : Kit de livraison en 1 clic (Recommande - via Docker Hub)
  - METHODE 2 : Construction locale classique depuis le code source (sans Docker Hub)

--------------------------------------------------------------------------------
PREREQUIS COMMUNS
--------------------------------------------------------------------------------
1. Docker Desktop installe et demarre (https://www.docker.com/products/docker-desktop).
2. Au moins 3 Go de RAM alloues a Docker (Docker Desktop > Settings > Resources).
3. Environ 4 Go d'espace disque libre.


================================================================================
METHODE 1 : DEMARRAGE EN 1 CLIC (KIT DE LIVRAISON PRE-CONSTRUIT)
================================================================================
Cette methode utilise les images pre-construites et optimisees publiees sur
Docker Hub (souhaibha/attendifyai-backend:1.0 et souhaibha/attendifyai-frontend:1.0).
Aucune compilation ni code source requis.

1. DEMARRAGE :
   Double-cliquez sur "start.bat" (ou lancez "./start.sh" sous macOS / Linux).
   - Au premier lancement : Docker telecharge automatiquement les images (~1.5 Go).
     Cela prend quelques minutes selon votre debit internet.
   - Les lancements suivants sont instantanes (images deja en cache local).
   - Des que l'application est prete, votre navigateur s'ouvre automatiquement sur :
     http://localhost:3000

2. ARRET :
   Double-cliquez sur "stop.bat" (ou executez "docker compose down").
   Toutes les donnees (etudiants, presences, cours) sont conservees.


================================================================================
METHODE 2 : DEMARRAGE MANUEL CLASSIQUE (DEPUIS LE CODE SOURCE LOCAL)
================================================================================
Si vous disposez de l'ensemble du projet avec son code source (dossiers /backend
et /frontend) et souhaitez compiler localement les images sans passer par Docker Hub :

1. Ouvrez une invite de commande (PowerShell ou CMD) a la racine du projet
   (ou se trouve le fichier docker-compose.yml principal).

2. Lancez la construction et le demarrage :
     docker compose up -d --build

   Docker va :
   - Compiler le backend Python avec le modele d'intelligence artificielle InsightFace.
   - Compiler le frontend Next.js en mode developpement/optimise.
   - Initialiser la base de donnees MySQL 8.0 a partir de base.sql.

3. Suivez la progression des conteneurs :
     docker compose ps

4. Une fois les conteneurs indiques comme "healthy" ou "running", accédez a :
     Application Web : http://localhost:3000
     API Backend     : http://localhost:5000/docs
     Base de donnees : localhost:3306

5. Pour arreter le serveur :
     docker compose down


================================================================================
COMPTES DE DEMONSTRATION & TEST
================================================================================
- ADMINISTRATEUR :
  Email    : admin@attendify.local
  Password : change-me-dev-only
  Acces    : Gestion des etudiants, validation des justifications, registres.

- PROFESSEUR :
  Email    : prof@attendify.com
  Password : prof123
  Acces    : Appel par reconnaissance faciale, gestion des seances et classes.

- ETUDIANT :
  Il n'y a aucun compte etudiant pre-cree.
  Pour tester la vue etudiant :
  1. Connectez-vous en tant qu'administrateur (admin@attendify.local).
  2. Enregistrez un etudiant avec une photo de visage nette.
  3. Deconnectez-vous et connectez-vous avec l'email et mot de passe de l'etudiant.


================================================================================
REINITIALISATION DU SYSTEME (RESET)
================================================================================
Pour effacer completement la base de donnees et restaurer les donnees initiales :
  docker compose down -v
Puis relancez start.bat (Methode 1) ou docker compose up -d (Methode 2).


================================================================================
DEPANNAGE (TROUBLESHOOTING)
================================================================================
- Docker Desktop non actif :
  Ouvrez Docker Desktop et attendez que la baleine en bas a gauche devienne verte.

- Port 3000 deja occupe :
  Fermez toute application ou serveur de developpement utilisant le port 3000,
  puis relancez.

- Autorisation Camera / Webcam :
  Les navigateurs modernes autorisent la camera sur http://localhost ou en HTTPS.
  Utilisez Chrome, Edge ou Firefox en ouvrant directement http://localhost:3000.

- Consultation des logs en direct :
  Pour voir les erreurs ou messages du systeme en temps reel, tapez :
    docker compose logs -f
