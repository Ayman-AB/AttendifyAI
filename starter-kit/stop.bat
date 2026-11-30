@echo off
echo ========================================================
echo AttendifyAI - Arret des conteneurs
echo ========================================================
docker compose down
if errorlevel 1 (
    echo ERREUR : Une erreur est survenue lors de l'arret des conteneurs.
    pause
    exit /b 1
)
echo Les conteneurs ont ete arretes avec succes. Vos donnees sont conservees.
timeout /t 3 /nobreak >nul
