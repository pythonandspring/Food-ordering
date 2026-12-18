#!/usr/bin/env bash
# Render build script for InFOODsys.
set -o errexit

echo "==> Installing Python dependencies"
pip install --upgrade pip
pip install -r requirements.txt

echo "==> Building React frontend"
cd frontend
npm ci --include=dev
npm run build
cd ..

echo "==> Collecting Django static files"
python manage.py collectstatic --noinput

echo "==> Applying database migrations"
python manage.py migrate --noinput

echo "==> Seeding demo data"
python manage.py seed_demo

echo "==> Build complete"
