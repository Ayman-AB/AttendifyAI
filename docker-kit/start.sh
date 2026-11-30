#!/usr/bin/env bash
set -e

echo "========================================================"
echo "AttendifyAI - D?marrage de l'application"
echo "========================================================"

if ! docker info >/dev/null 2>&1; then
    echo "ERREUR : Docker Desktop n'est pas lanc?."
    echo "Veuillez d?marrer Docker Desktop et r?essayer."
    exit 1
fi

IMAGES_MISSING=0
docker image inspect attendifyai-backend:1.0 >/dev/null 2>&1 || IMAGES_MISSING=1
docker image inspect attendifyai-frontend:1.0 >/dev/null 2>&1 || IMAGES_MISSING=1
docker image inspect mysql:8.0 >/dev/null 2>&1 || IMAGES_MISSING=1

if [ "$IMAGES_MISSING" -eq 1 ]; then
    if [ -f "attendifyai-images.tar" ]; then
        echo "Chargement des images Docker depuis attendifyai-images.tar..."
        docker load -i attendifyai-images.tar
    else
        echo "ERREUR : Les images Docker sont absentes et attendifyai-images.tar est introuvable."
        exit 1
    fi
fi

echo "Lancement des conteneurs AttendifyAI..."
docker compose up -d

echo "Attente de la disponibilit? des services (jusqu'? 3 minutes)..."
RETRIES=0
MAX_RETRIES=36
while [ $RETRIES -lt $MAX_RETRIES ]; do
    if curl -s -f http://localhost:3000/api/health >/dev/null 2>&1; then
        echo "========================================================"
        echo "AttendifyAI est pr?t !"
        echo "========================================================"
        if command -v xdg-open >/dev/null 2>&1; then
            xdg-open http://localhost:3000
        elif command -v open >/dev/null 2>&1; then
            open http://localhost:3000
        fi
        exit 0
    fi
    RETRIES=$((RETRIES + 1))
    echo "En attente des services... tentative $RETRIES sur $MAX_RETRIES"
    sleep 5
done

echo "D?lai d'attente d?pass?. V?rifiez l'?tat avec 'docker compose ps' ou acc?dez ? http://localhost:3000"
