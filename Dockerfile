# ---------- Frontend build ----------
FROM node:20-alpine AS frontend
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# ---------- Django application ----------
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8010

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .
COPY --from=frontend /app/frontend/dist ./frontend/dist

RUN python manage.py collectstatic --noinput

EXPOSE 8010

CMD ["sh", "-c", "python manage.py migrate --noinput && python manage.py seed_demo && gunicorn ordering.wsgi:application --bind 0.0.0.0:${PORT} --workers 2 --timeout 120"]
