@echo off
setlocal enabledelayedexpansion

echo ========================================================
echo AttendifyAI - Demarrage de l'application
echo ========================================================

:: 1. Verifier Docker
docker info >nul 2>&1
if errorlevel 1 (
    echo ERREUR : Docker Desktop n'est pas lance.
    echo Veuillez demarrer Docker Desktop et attendre que l'icone soit verte.
    pause
    exit /b 1
)

:: 2. Lancer les conteneurs (Docker tire les images automatiquement si absentes)
echo Lancement des conteneurs AttendifyAI...
echo Au premier demarrage, Docker va telecharger les images (environ 1.5 Go).
echo Cela peut prendre quelques minutes selon votre connexion internet.
echo.
docker compose up -d
if errorlevel 1 (
    echo ERREUR : Echec du demarrage des conteneurs.
    pause
    exit /b 1
)

:: 3. Attente de disponibilite (jusqu'a 3 minutes)
echo Attente du demarrage complet des services...
set RETRIES=0

:POLL_LOOP
curl -s -f http://localhost:3000/api/health >nul 2>&1
if %errorlevel% equ 0 goto READY

set /a RETRIES+=1
if %RETRIES% geq 36 goto TIMEOUT

echo En attente de AttendifyAI... tentative %RETRIES% sur 36
timeout /t 5 /nobreak >nul
goto POLL_LOOP

:READY
echo ========================================================
echo AttendifyAI est pret !
echo Ouverture de http://localhost:3000 dans votre navigateur...
echo ========================================================
start http://localhost:3000
goto END

:TIMEOUT
echo ========================================================
echo Le delai d'attente est depasse.
echo Si c'est le premier demarrage, le telechargement est peut-etre encore en cours.
echo Verifiez l'etat avec : docker compose ps
echo Accedez manuellement a : http://localhost:3000
echo ========================================================
pause

:END
