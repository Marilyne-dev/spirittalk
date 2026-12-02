# =============================================================================
# SpiritTalk — Backend Laravel 12 (PHP 8.2) pour Render (plan gratuit, Docker)
# Contexte de build attendu : le dossier backend/ (voir render.yaml à la racine)
# =============================================================================
FROM php:8.2-apache-bookworm

# --- Dépendances système + extensions PHP -----------------------------------
# Extensions déduites de backend/composer.json et du code :
#   pdo_mysql  -> base MySQL / TiDB Cloud (driver par défaut du projet)
#   pdo_pgsql  -> garde l'option PostgreSQL ouverte (voir stratégie base)
#   mbstring, exif, pcntl, bcmath, gd, zip, intl -> requis par Laravel et
#                 les paquets (uploads d'images/logos, doctrine/dbal, etc.)
RUN apt-get update && apt-get install -y --no-install-recommends \
        git \
        unzip \
        ca-certificates \
        libpng-dev \
        libjpeg62-turbo-dev \
        libfreetype6-dev \
        libzip-dev \
        libicu-dev \
        libonig-dev \
        libpq-dev \
    && docker-php-ext-configure gd --with-freetype --with-jpeg \
    && docker-php-ext-install -j"$(nproc)" \
        pdo_mysql \
        pdo_pgsql \
        mbstring \
        exif \
        pcntl \
        bcmath \
        gd \
        zip \
        intl \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# --- Composer (image officielle) --------------------------------------------
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

# --- Code de l'application ----------------------------------------------------
WORKDIR /var/www/html
COPY . /var/www/html

# Dépendances PHP (production, optimisées). Scripts Composer désactivés pendant
# l'image : les commandes artisan qui touchent la base (migrations) sont lancées
# au démarrage du conteneur par docker/start.sh, quand les variables Render
# (base de données, APP_KEY...) sont présentes.
RUN composer install --no-dev --optimize-autoloader --no-interaction --no-scripts \
    && mkdir -p \
        storage/framework/cache/data \
        storage/framework/sessions \
        storage/framework/views \
        storage/logs \
        storage/app/public \
        bootstrap/cache \
        public/uploads \
    && chown -R www-data:www-data storage bootstrap/cache public/uploads \
    && chmod -R 775 storage bootstrap/cache public/uploads

# --- Apache : racine web = public/, réécriture d'URL Laravel ----------------
ENV APACHE_DOCUMENT_ROOT=/var/www/html/public
RUN a2enmod rewrite headers \
    && sed -ri -e 's!/var/www/html!${APACHE_DOCUMENT_ROOT}!g' \
        /etc/apache2/sites-available/*.conf \
        /etc/apache2/apache2.conf \
        /etc/apache2/conf-available/*.conf \
    && printf '<Directory /var/www/html/public>\n    AllowOverride All\n    Require all granted\n</Directory>\n' \
        > /etc/apache2/conf-available/laravel.conf \
    && a2enconf laravel

# --- Limites d'envoi de fichiers (vidéos des publications) -------------------
RUN printf 'upload_max_filesize=64M\npost_max_size=70M\nmemory_limit=256M\nmax_execution_time=120\n' \
        > /usr/local/etc/php/conf.d/uploads.ini

# Render injecte le port dans la variable PORT (défaut 10000 pour Docker).
# Le script de démarrage ajuste Apache sur ce port avant de le lancer.
EXPOSE 10000

COPY docker/start.sh /usr/local/bin/start.sh
RUN chmod +x /usr/local/bin/start.sh

CMD ["/usr/local/bin/start.sh"]
