================================================================================
AttendifyAI - Guide de Demarrage Rapide (Enseignant / Demonstration)
================================================================================

1. PREREQUIS
--------------------------------------------------------------------------------
- Docker Desktop installe et demarre (https://www.docker.com/products/docker-desktop).
- Connexion internet au premier demarrage (pour telecharger les images, environ 1.5 Go).
- Au moins 3 Go de RAM alloues a Docker (Parametres Docker Desktop > Resources).
- Environ 4 Go d'espace disque disponible.

2. DEMARRAGE ET ARRET
--------------------------------------------------------------------------------
- Demarrer l'application :
  Double-cliquez sur "start.bat" (ou "./start.sh" sous macOS / Linux).

  Au PREMIER demarrage : Docker telecharge les images automatiquement depuis
  Internet (environ 1.5 Go). Cela peut prendre 5 a 10 minutes.
  Les demarrages suivants sont instantanes (images deja en cache local).

  Des que l'application est prete, votre navigateur s'ouvre sur :
  http://localhost:3000

- Arreter l'application :
  Double-cliquez sur "stop.bat" (ou executez "docker compose down").
  Vos donnees sont conservees.

3. COMPTES DE DEMONSTRATION
--------------------------------------------------------------------------------
- Administrateur :
  Email    : admin@attendify.local
  Password : change-me-dev-only

- Professeur :
  Email    : prof@attendify.com
  Password : prof123

- Etudiant :
  Il n'y a aucun compte etudiant pre-cree.
  To try the student side, log in as admin, register a student with a clear
  face photo, then sign in with that student's email and password.

4. REINITIALISATION COMPLETE DU SYSTEME
--------------------------------------------------------------------------------
Pour effacer la base de donnees et repartir a zero :
Ouvrez un terminal dans ce dossier et tapez :
  docker compose down -v
Puis relancez start.bat.

5. DEPANNAGE
--------------------------------------------------------------------------------
- Docker non lance :
  Assurez-vous que Docker Desktop est ouvert et actif avant de lancer start.bat.

- Premier demarrage lent :
  Normal. Les images se telechargent depuis Docker Hub (~1.5 Go).

- Port 3000 deja utilise :
  Fermez toute autre application occupant le port 3000 et relancez start.bat.

- Acces a la camera :
  Les navigateurs modernes autorisent la webcam sur http://localhost.
  Utilisez Chrome, Edge ou Firefox.

- Consulter les journaux (logs) :
  En cas de probleme, ouvrez un terminal dans ce dossier et tapez :
  docker compose logs -f
