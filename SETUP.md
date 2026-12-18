# Setup & Run Guide — InFOODsys

Set up the InFOODsys food-ordering platform from scratch, run it locally, and deploy it to Render.

## What you'll need

| Tool | Version | Why |
|------|---------|-----|
| Python | 3.12+ | Django backend |
| Node.js | 20+ | React frontend (Vite) |
| npm | bundled with Node | Frontend package manager |
| Git | any | Clone the repo |

## 1. Clone the repository

```bash
git clone https://github.com/<your-username>/Food-ordering.git
cd Food-ordering
```

## 2. Backend setup (Django)

Create and activate a virtual environment, then install dependencies:

```bash
# Create virtualenv
python -m venv .venv

# Activate it
# Windows (PowerShell):
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
source .venv/bin/activate

# Install Python dependencies
pip install -r requirements.txt
```

Apply database migrations and seed demo data:

```bash
python manage.py migrate
python manage.py seed_demo
```

`seed_demo` is idempotent — safe to run every time. It creates demo restaurants, menus, and accounts.

Start the Django development server:

```bash
python manage.py runserver
```

Backend is live at **http://127.0.0.1:8000**.

## 3. Frontend setup (React + Vite)

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend is live at **http://localhost:5173** and proxies API requests to Django.

To test the production build through Django instead:

```bash
cd frontend
npm run build
cd ..
python manage.py collectstatic --noinput
python manage.py runserver
```

Then open **http://127.0.0.1:8000**.

## 4. Demo accounts

All demo accounts use password **demo1234**.

| Role | Email |
|------|-------|
| Customer | `demo@customer.com` |
| Restaurant | `demo@restaurant.com` (Spice Route Kitchen) |
| Restaurant | `dosa@restaurant.com`, `biryani@restaurant.com`, `green@restaurant.com`, `mumbai@restaurant.com` |
| Delivery | `demo@delivery.com`, `ravi@delivery.com` |

The login page has a **Fill demo** button for each role.

A local dev superuser `root` / `root` is created automatically when `DEBUG=True` and no superuser exists. You can also set `ADMIN_EMAIL` and `ADMIN_PASSWORD` before running `seed_demo` to create an admin account.

## 5. Running the test suite

```bash
python manage.py test
```

## 6. Deployment to Render

Use the [Render Blueprint](https://render.com/docs/blueprints):

```yaml
# render.yaml (already in the repo)
```

1. Push the repo to GitHub/GitLab.
2. In Render: **New → Blueprint Instance** → connect your repository.
3. Render provisions a free PostgreSQL database and the web service.
4. `build.sh` runs automatically: installs Python deps, builds the React frontend, collects static files, runs migrations, and seeds demo data.
5. Gunicorn starts the app with `gunicorn ordering.wsgi:application --bind 0.0.0.0:$PORT --workers 2 --timeout 120`.

Manual alternative:
- **Build command:** `bash ./build.sh`
- **Start command:** `gunicorn ordering.wsgi:application --bind 0.0.0.0:$PORT --workers 2 --timeout 120`
- **Health check:** `/`
- Env vars: `PYTHON_VERSION=3.12.0`, `SECRET_KEY`, `DEBUG=False`, `ALLOWED_HOSTS=.onrender.com`, `CSRF_TRUSTED_ORIGINS=https://*.onrender.com`

## 7. Docker

```bash
docker build -t infoodsys .
docker run -p 8000:8000 -e DEBUG=False -e SECRET_KEY=change-me infoodsys
```

Open **http://127.0.0.1:8000**.

## 8. Project structure

```
api/                Versioned REST API (/api/v1/)
customer/           Django app (users, orders)
restaurant/         Django app (menu, kitchen dashboard)
delivery/           Django app (rider dashboard, locations)
ordering/           Django project settings, URLs, SPA view, seed_demo
frontend/           React + Vite SPA (served from /static/)
media/              Demo images and uploads
staticfiles/        Collected static assets (production)
build.sh            Render build script
render.yaml         Render Blueprint
Dockerfile          Container build
requirements.txt    Python dependencies
```

## 9. Environment variables

| Variable | Purpose |
|----------|---------|
| `SECRET_KEY` | Django secret key (auto-generated on Render) |
| `DEBUG` | `True` locally, `False` in production |
| `DATABASE_URL` | PostgreSQL connection string (Render provides it) |
| `ALLOWED_HOSTS` | Comma-separated allowed hosts |
| `CSRF_TRUSTED_ORIGINS` | Trusted origins for CSRF |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Creates superuser during `seed_demo` |
| `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` | SMTP credentials (else emails go to console) |

## Troubleshooting

**Frontend shows "not built yet" (503):** Run `cd frontend && npm run build`, then `python manage.py collectstatic --noinput`.

**Demo login fails:** Run `python manage.py seed_demo` to ensure accounts exist.

**Static files missing in production:** Run `python manage.py collectstatic --noinput` after building the frontend.

**Tests import-error:** Make sure you're running from the project root with the virtualenv activated.