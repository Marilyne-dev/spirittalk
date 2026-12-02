#!/bin/sh
# =============================================================================
# Démarrage du backend SpiritTalk sur Render
#  1. Apache écoute sur le port fourni par Render ($PORT, défaut 10000)
#  2. Caches Laravel (config/routes) construits avec les variables Render
#  3. Migrations de base de données appliquées (--force, sans question)
#  4. Lien symbolique storage (fichiers publics : chansons, logos...)
#  5. Apache au premier plan
#
# Variables d'environnement attendues (à définir dans Render, JAMAIS ici) :
#   APP_KEY, APP_ENV=production, APP_DEBUG=false, APP_URL,
#   DB_CONNECTION, DB_HOST, DB_PORT, DB_DATABASE, DB_USERNAME, DB_PASSWORD,
#   MYSQL_ATTR_SSL_CA (si base MySQL/TiDB avec TLS),
#   GROQ_API_KEY (clé OpenRouter du chat), PUSHER_APP_ID, PUSHER_APP_KEY,
#   PUSHER_APP_SECRET, PUSHER_APP_CLUSTER
# =============================================================================
set -e

cd /var/www/html

PORT="${PORT:-10000}"
echo "==> Port d'écoute : $PORT"
sed -i "s/Listen 80/Listen ${PORT}/" /etc/apache2/ports.conf
sed -i "s/<VirtualHost \*:80>/<VirtualHost *:${PORT}>/" /etc/apache2/sites-available/000-default.conf

echo "==> Caches Laravel (config, routes, vues)"
php artisan config:cache
php artisan route:cache
php artisan view:cache

echo "==> Migrations de la base de données"
php artisan migrate --force

# Seeders optionnels : seulement si RUN_SEEDERS=true dans Render.
# Attention : le seeder des plans de lecture n'est pas branché dans
# DatabaseSeeder (point connu de l'analyse) — à corriger avant d'activer.
if [ "$RUN_SEEDERS" = "true" ]; then
    echo "==> Seeders"
    php artisan db:seed --force
fi

echo "==> Lien storage public"
php artisan storage:link || true

echo "==> Démarrage d'Apache"
exec apache2-foreground
