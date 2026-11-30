@echo off
setlocal enabledelayedexpansion

if exist "%~dp0..\base.sql" (
    cd /d "%~dp0.."
) else if exist "%~dp0base.sql" (
    cd /d "%~dp0"
)

echo ========================================================
echo AttendifyAI - Export du package Docker autonome
echo ========================================================

:: 1. Verification de Docker
echo [1/6] Verification de Docker...
docker info >nul 2>&1
if errorlevel 1 (
    echo ERREUR : Docker n'est pas lance ou inaccessible. Veuillez demarrer Docker Desktop.
    exit /b 1
)

:: 2. Verification de base.sql
echo [2/6] Verification des fichiers requis...
if not exist "base.sql" (
    echo ERREUR : Le fichier base.sql est introuvable a la racine du projet.
    exit /b 1
)

:: 3. Construction des images
echo [3/6] Construction des images Docker...
echo -- Construction de l'image backend...
docker build -t attendifyai-backend:1.0 ./backend
if errorlevel 1 (
    echo ERREUR : Echec du build de l'image backend.
    exit /b 1
)

echo -- Construction de l'image frontend...
docker build --build-arg BACKEND_URL=http://backend:5000 -t attendifyai-frontend:1.0 -f frontend/Dockerfile.prod ./frontend
if errorlevel 1 (
    echo ERREUR : Echec du build de l'image frontend.
    exit /b 1
)

echo -- Telechargement de l'image mysql:8.0...
docker pull mysql:8.0
if errorlevel 1 (
    echo ERREUR : Impossible de recuperer l'image mysql:8.0.
    exit /b 1
)

:: 4. Creation du dossier de destination
echo [4/6] Preparation du dossier de destination...
if not exist "dist\AttendifyAI-Docker" mkdir "dist\AttendifyAI-Docker"

:: 5. Sauvegarde des images et copie des fichiers
echo [5/6] Export des images Docker dans attendifyai-images.tar...
docker save -o dist\AttendifyAI-Docker\attendifyai-images.tar attendifyai-backend:1.0 attendifyai-frontend:1.0 mysql:8.0
if errorlevel 1 (
    echo ERREUR : Echec de docker save.
    exit /b 1
)

echo -- Copie des fichiers de configuration...
copy /Y "docker-kit\docker-compose.dist.yml" "dist\AttendifyAI-Docker\docker-compose.yml" >nul
if errorlevel 1 (
    echo ERREUR : Echec de la copie de docker-compose.yml.
    exit /b 1
)

copy /Y "base.sql" "dist\AttendifyAI-Docker\base.sql" >nul
if errorlevel 1 (
    echo ERREUR : Echec de la copie de base.sql.
    exit /b 1
)

copy /Y "docker-kit\start.bat" "dist\AttendifyAI-Docker\start.bat" >nul
if errorlevel 1 (
    echo ERREUR : Echec de la copie de start.bat.
    exit /b 1
)

copy /Y "docker-kit\start.sh" "dist\AttendifyAI-Docker\start.sh" >nul
if errorlevel 1 (
    echo ERREUR : Echec de la copie de start.sh.
    exit /b 1
)

copy /Y "docker-kit\stop.bat" "dist\AttendifyAI-Docker\stop.bat" >nul
if errorlevel 1 (
    echo ERREUR : Echec de la copie de stop.bat.
    exit /b 1
)

copy /Y "docker-kit\README.txt" "dist\AttendifyAI-Docker\README.txt" >nul
if errorlevel 1 (
    echo ERREUR : Echec de la copie de README.txt.
    exit /b 1
)

:: 6. Calcul de la taille et compression 7-Zip si disponible
echo [6/6] Finalisation...
powershell -NoProfile -Command "$size = (Get-ChildItem -Path 'dist\AttendifyAI-Docker' -Recurse | Measure-Object -Property Length -Sum).Sum / 1GB; Write-Host ('Taille finale du dossier : ' + [Math]::Round($size, 2) + ' Go')"

set SEVENZIP=
where 7z.exe >nul 2>&1
if not errorlevel 1 set SEVENZIP=7z.exe
if not defined SEVENZIP (
    if exist "%ProgramFiles%\7-Zip\7z.exe" set SEVENZIP="%ProgramFiles%\7-Zip\7z.exe"
)

if defined SEVENZIP (
    echo Compression de l'archive 7-Zip avec %SEVENZIP%...
    %SEVENZIP% a -t7z -mx=3 "dist\AttendifyAI-Docker.7z" ".\dist\AttendifyAI-Docker\*"
    if not errorlevel 1 (
        powershell -NoProfile -Command "$zsize = (Get-Item 'dist\AttendifyAI-Docker.7z').Length / 1GB; Write-Host ('Taille de l archive .7z : ' + [Math]::Round($zsize, 2) + ' Go')"
    )
) else (
    echo 7-Zip non detecte. L'archive 7z n'a pas ete creee. Le dossier dist\AttendifyAI-Docker est pret.
)

echo ========================================================
echo Package Docker autonome cree avec succes dans dist\AttendifyAI-Docker
echo ========================================================
exit /b 0
