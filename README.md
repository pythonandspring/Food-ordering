# InFOODsys — Online Food Ordering Platform

InFOODsys is a full-stack food ordering platform for **customers**, **restaurants** and **delivery partners**.
It combines a Django REST Framework backend with a modern single-page React application, and is ready to deploy on [Render](https://render.com).

## Features

### Customers
- Browse dishes and restaurants, search, filter by city/category and sort by price or name
- Add items to a persistent cart, check out in one step and see orders grouped per restaurant
- Track every order through a clear status timeline (Pending → Confirmed → Out for delivery → Delivered)
- View restaurant, customer and rider locations on an OpenStreetMap map
- Cancel eligible orders, rate the experience and send feedback

### Restaurants
- Dashboard with order counts, revenue and out-of-stock stats
- Add, edit and remove menu items (with image upload) and toggle stock availability
- Update order statuses and assign / reassign delivery partners

### Delivery partners
- Dashboard listing active and completed deliveries with pickup and drop-off details
- Start delivery, mark orders delivered and share live location from the browser

### Auth & accounts
- Role-aware registration and login for customers, restaurants and delivery partners
- Cascading State → City → Place location picker
- Profile management and password reset flow

## Tech stack

| Layer | Technology |
| --- | --- |
| Backend | Django 5.2, Django REST Framework, Token auth, `drf-spectacular` |
| Frontend | React 18, Vite 5, React Router 6, Leaflet, lucide-react |
| Database | SQLite locally, PostgreSQL on Render (`dj-database-url`) |
| Static files | WhiteNoise (React build served from `/static/`) |
| Deployment | Gunicorn, Render Blueprint (`render.yaml`), Docker |

## Project structure

```text
.
├── api/                       # Versioned REST API (/api/v1/)
│   ├── auth_views.py          # register, login, logout, me, password reset
│   ├── catalog_views.py       # states, cities, places, restaurants, foods
│   ├── customer_views.py      # orders, feedback, contact
│   ├── restaurant_views.py    # dashboard, menu CRUD, order management
│   ├── delivery_views.py      # dashboard, order status, location updates
│   ├── serializers.py         # JSON payload builders
│   └── tests.py               # API test suite
├── ordering/                  # Django project settings, urls, SPA view
│   └── management/commands/seed_demo.py
├── customer/ restaurant/ delivery/   # Django apps (models + legacy DRF API)
├── frontend/                  # React + Vite single-page application
│   ├── src/pages/             # Home, Browse, Cart, Orders, dashboards...
│   ├── src/components/        # Layout, FoodCard, MapView, CartDrawer...
│   ├── src/context/           # Auth, Cart, Toast providers
│   └── src/api/client.js      # fetch wrapper with token auth
├── media/                     # Demo images and uploaded dish photos
├── build.sh                   # Render build script
├── render.yaml                # Render Blueprint (web service + Postgres)
├── Dockerfile                 # Optional container build
└── requirements.txt
```

## Local development

### Prerequisites
- Python 3.12+
- Node.js 20+ and npm

### 1. Backend setup

```powershell
# From the project root
python -m venv .venv
.\.venv\Scripts\Activate.ps1        # Windows PowerShell
# source .venv/bin/activate         # macOS / Linux

pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

The backend is now at <http://127.0.0.1:8010>.

### 2. Frontend setup

In a second terminal, start the Vite dev server (it proxies `/api`, `/media` and `/static` to Django):

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>.

To test the production build through Django instead:

```bash
cd frontend
npm run build
cd ..
python manage.py collectstatic --noinput
python manage.py runserver
```

and open <http://127.0.0.1:8010>.

### Demo accounts

`python manage.py seed_demo` seeds all 31 Chandigarh University (Gharuan) campus outlets, menus, riders and sample orders. All demo accounts use the password `demo1234`:

| Role | Email |
| --- | --- |
| Customer | `demo@customer.com` |
| Restaurant | `demo@restaurant.com` (Anjali Cafe and Restaurant) |
| Restaurant | `dosa@restaurant.com`, `biryani@restaurant.com`, `green@restaurant.com`, `mumbai@restaurant.com` |
| Delivery | `demo@delivery.com`, `ravi@delivery.com` |

The login page has a **Fill demo** button for each role.

A local dev superuser `root` / `root` is only created when `DEBUG=True` and no superuser exists.
In any environment you can set `ADMIN_EMAIL` and `ADMIN_PASSWORD` before running `seed_demo` to create an admin account.

## API

- Base URL: `/api/v1/`
- Auth: `Authorization: Token <key>` (token returned by `POST /api/v1/auth/login/`)
- Interactive docs (legacy API): `/api/swagger/`, schema at `/api/schema/`
- Legacy DRF viewsets remain available under `/api/` for backwards compatibility.

Key endpoints:

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/api/v1/auth/register/{customer,restaurant,delivery}/` | Register and receive a token |
| POST | `/api/v1/auth/login/` | Login with `email`, `password`, optional `role` |
| GET/PATCH | `/api/v1/auth/me/` | Current user / update profile |
| POST | `/api/v1/auth/forgot-password/`, `/api/v1/auth/reset-password/` | Password reset |
| GET | `/api/v1/locations/states/`, `/cities/`, `/places/` | Location cascade |
| GET | `/api/v1/restaurants/`, `/api/v1/restaurants/<id>/` | Restaurants and menus |
| GET | `/api/v1/foods/`, `/api/v1/foods/categories/` | Dish catalog with search & filters |
| GET/POST | `/api/v1/customer/orders/` | List / place orders |
| GET | `/api/v1/customer/orders/<id>/` | Order detail with live tracking |
| POST | `/api/v1/customer/orders/<id>/cancel/` | Cancel a pending/confirmed order |
| POST | `/api/v1/feedback/`, `/api/v1/contact/` | Feedback and contact form |
| GET | `/api/v1/restaurant/dashboard/` | Restaurant stats, menu, orders, riders |
| POST/GET | `/api/v1/restaurant/menu/` | Add / list menu items (multipart upload) |
| PATCH/DELETE | `/api/v1/restaurant/menu/<id>/` | Edit / delete a menu item |
| POST | `/api/v1/restaurant/menu/<id>/toggle-stock/` | Toggle out-of-stock |
| PATCH | `/api/v1/restaurant/orders/<id>/status/` | Update order status |
| POST | `/api/v1/restaurant/orders/<id>/assign/` | Assign delivery partner |
| DELETE | `/api/v1/restaurant/orders/<id>/` | Delete an order |
| GET | `/api/v1/delivery/dashboard/` | Rider profile, stats and orders |
| PATCH | `/api/v1/delivery/orders/<id>/status/` | Start delivery / mark delivered |
| POST | `/api/v1/delivery/location/` | Share live latitude/longitude |

## Testing

```bash
python manage.py test
```

The suite covers models, the v1 API flows (auth, catalog, orders, restaurant/delivery dashboards, password reset) and SPA serving.

## Deploying to Render

### One-click Blueprint

1. Push this repository to GitHub/GitLab.
2. In the Render dashboard choose **New → Blueprint** and select the repository.
3. Render reads `render.yaml`, provisions a free PostgreSQL database and creates the web service.
   It generates `SECRET_KEY`, sets `DEBUG=False`, connects `DATABASE_URL`, and allows `.onrender.com` hosts.
4. The build runs `build.sh`:
   - installs Python dependencies,
   - runs `npm ci && npm run build` in `frontend/`,
   - collects static files,
   - runs migrations,
   - runs `seed_demo` (idempotent, safe on every deploy).
5. Gunicorn starts the app with `gunicorn ordering.wsgi:application --bind 0.0.0.0:$PORT --workers 2 --timeout 120`.

### Manual Web Service

If you prefer not to use the Blueprint:

- **Build command:** `bash ./build.sh`
- **Start command:** `gunicorn ordering.wsgi:application --bind 0.0.0.0:$PORT --workers 2 --timeout 120`
- **Health check path:** `/`
- Create a Render PostgreSQL instance and set its internal connection string as `DATABASE_URL`.
- Environment variables: `PYTHON_VERSION=3.12.0`, `SECRET_KEY`, `DEBUG=False`, `ALLOWED_HOSTS=.onrender.com`, `CSRF_TRUSTED_ORIGINS=https://*.onrender.com`.

### Optional environment variables

| Variable | Purpose |
| --- | --- |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Creates a superuser during `seed_demo` (for `/admin/`) |
| `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL` | Enable SMTP email delivery; otherwise emails are printed to the console |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_TLS` | Custom SMTP server (defaults: Gmail, 587, TLS) |
| `SECURITY_*` | Security cookie/HSTS toggles when `DEBUG=False` |

### Notes about Render

- **Media uploads are ephemeral** on Render's default filesystem: newly uploaded dish photos are lost when the service redeploys or restarts. Demo images bundled in `media/` are always available. For persistent uploads, connect an S3-compatible bucket or a Render disk mounted at `/opt/render/project/src/media`.
- Free Render services sleep after inactivity; the first request after a sleep takes a few seconds.
- `seed_demo` will create the demo accounts (`demo@customer.com`, `demo@restaurant.com`, `demo@delivery.com` — password `demo1234`) on production as well. Remove or guard the seed step in `build.sh` if you don't want demo data on a public deployment.

## Docker

```bash
docker build -t infoodsys .
docker run -p 8010:8010 -e DEBUG=False -e SECRET_KEY=change-me infoodsys
```

Then open <http://127.0.0.1:8010>.

## License

See [LICENSE](LICENSE).
