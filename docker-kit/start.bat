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

:: 2. Charger les images si absentes
set IMAGES_MISSING=0
docker image inspect attendifyai-backend:1.0 >nul 2>&1 || set IMAGES_MISSING=1
docker image inspect attendifyai-frontend:1.0 >nul 2>&1 || set IMAGES_MISSING=1
docker image inspect mysql:8.0 >nul 2>&1 || set IMAGES_MISSING=1

if "%IMAGES_MISSING%"=="1" (
    if exist "attendifyai-images.tar" (
        echo Chargement des images Docker depuis attendifyai-images.tar...
        echo Cette operation peut prendre quelques minutes...
        docker load -i attendifyai-images.tar
        if errorlevel 1 (
            echo ERREUR : Echec du chargement des images Docker.
            pause
            exit /b 1
        )
    ) else (
        echo ERREUR : Les images Docker sont absentes et attendifyai-images.tar est introuvable.
        pause
        exit /b 1
    )
)

:: 3. Lancer les conteneurs
echo Lancement des conteneurs AttendifyAI...
docker compose up -d
if errorlevel 1 (
    echo ERREUR : Echec du demarrage des conteneurs.
    pause
    exit /b 1
)

:: 4. Attente de disponibilite (jusqu'a 3 minutes)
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
echo Les services demarrent peut-etre encore.
echo Verifiez l'etat avec la commande : docker compose ps
echo Accedez manuellement a : http://localhost:3000
echo ========================================================
pause

:END
