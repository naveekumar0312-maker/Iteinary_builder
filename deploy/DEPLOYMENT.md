# Production Deployment Guide (Hostinger VPS — Ubuntu 22.04/24.04)

## 1. System Packages & MySQL Setup
```bash
sudo apt update && sudo apt install -y python3-venv python3-dev default-libmysqlclient-dev build-essential nginx mysql-server nodejs npm
```
Create the MySQL database and user:
```sql
CREATE DATABASE itinerary_builder CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'itinerary_user'@'localhost' IDENTIFIED BY 'STRONG_PASSWORD_HERE';
GRANT ALL PRIVILEGES ON itinerary_builder.* TO 'itinerary_user'@'localhost';
FLUSH PRIVILEGES;
```

## 2. Backend Setup (Django + Gunicorn + Playwright)
```bash
cd /var/www/itinerary_builder/backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
playwright install chromium
playwright install-deps chromium
```
Create `/var/www/itinerary_builder/backend/.env` from `.env.example` with `DEBUG=False`, `DB_ENGINE=mysql`, your MySQL credentials, `ALLOWED_HOSTS=trips.yourcompany.com`, and `PUBLIC_SHARE_BASE_URL=https://trips.yourcompany.com/t`.

Run migrations, collect static files, and seed initial data:
```bash
python manage.py migrate
python manage.py collectstatic --noinput
python manage.py seed_initial_data
```

## 3. Frontend Build (React + TypeScript + Vite)
```bash
cd /var/www/itinerary_builder/frontend
echo "VITE_API_BASE_URL=https://trips.yourcompany.com/api" > .env.production
npm ci
npm run build
```

## 4. Gunicorn & Nginx
```bash
sudo cp /var/www/itinerary_builder/deploy/itinerary-backend.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now itinerary-backend

sudo cp /var/www/itinerary_builder/deploy/nginx.conf /etc/nginx/sites-available/itinerary_builder
sudo ln -s /etc/nginx/sites-available/itinerary_builder /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

## 5. Enable HTTPS (Let's Encrypt)
```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d trips.yourcompany.com
```

## 6. Daily MySQL Backups (Cron)
```bash
0 2 * * * mysqldump -u itinerary_user -p'STRONG_PASSWORD_HERE' itinerary_builder | gzip > /var/backups/itinerary_$(date +\%F).sql.gz
```
