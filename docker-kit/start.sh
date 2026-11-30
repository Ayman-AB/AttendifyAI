#!/usr/bin/env bash
set -e

echo "========================================================"
echo "AttendifyAI - Démarrage de l'application"
echo "========================================================"

if ! docker info >/dev/null 2>&1; then
    echo "ERREUR : Docker Desktop n'est pas lancé."
    echo "Veuillez démarrer Docker Desktop et réessayer."
    exit 1
fi

echo "Lancement des conteneurs AttendifyAI..."
echo "Au premier démarrage, Docker va télécharger les images (~1.5 Go)."
echo "Cela peut prendre quelques minutes selon votre connexion."
echo ""

docker compose up -d

echo "Attente de la disponibilité des services (jusqu'à 3 minutes)..."
RETRIES=0
MAX_RETRIES=36
while [ $RETRIES -lt $MAX_RETRIES ]; do
    if curl -s -f http://localhost:3000/api/health >/dev/null 2>&1; then
        echo "========================================================"
        echo "AttendifyAI est prêt !"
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

echo "Délai dépassé. Vérifiez 'docker compose ps' ou accédez à http://localhost:3000"
