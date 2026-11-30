================================================================================
AttendifyAI - Guide de Demarrage Rapide (Enseignant / Demonstration)
================================================================================

1. PREREQUIS
--------------------------------------------------------------------------------
- Docker Desktop installe et demarre.
- Au moins 3 Go de RAM alloues a Docker (Parametres Docker Desktop > Resources).
- Environ 6 Go d'espace disque disponible.

2. DEMARRAGE ET ARRET
--------------------------------------------------------------------------------
- Demarrer l'application :
  Double-cliquez sur "start.bat" (ou "./start.sh" sous macOS / Linux).
  Au premier demarrage, l'archive Docker est chargee automatiquement et la base
  de donnees ainsi que le modele IA sont initialises (environ 1 a 3 minutes).
  Des que l'application est prete, votre navigateur s'ouvre sur :
  http://localhost:3000

- Arreter l'application :
  Double-cliquez sur "stop.bat" (ou executez "docker compose down").
  Vos donnees (etudiants, presences, cours) sont conservees.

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
  To try the student side, log in as admin, register a student with a clear face photo, then sign in with that student's email and password.

4. REINITIALISATION COMPLETE DU SYSTEME
--------------------------------------------------------------------------------
Pour effacer completement la base de donnees et repartir d'un etat neuf :
Ouvrez une invite de commande dans ce dossier et tapez :
  docker compose down -v
Puis relancez start.bat.

5. DEPANNAGE
--------------------------------------------------------------------------------
- Docker non lance :
  Assurez-vous que Docker Desktop est ouvert et actif avant de lancer start.bat.
- Port 3000 deja utilise :
  Fermez toute autre application ou serveur de developpement occupant le port 3000.
- Premier demarrage lent :
  Le chargement de l'archive de 4 Go et le demarrage initial d'InsightFace
  demandent quelques instants.
- Acces a la camera :
  Les navigateurs modernes autorisent la webcam sur http://localhost ou HTTPS.
  Utilisez Chrome, Edge ou Firefox sur http://localhost:3000.
- Consulter les journaux (logs) :
  En cas de probleme, ouvrez une invite de commande dans ce dossier et tapez :
  docker compose logs -f
