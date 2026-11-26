# HopePlates

HopePlates is a surplus food redistribution platform that connects food donors with NGOs, shelters, and people in need. Receivers can find available donations using location-based matching.

## Technology

- **Frontend:** React 19, Vite 6, React Router, Tailwind CSS, Axios/Fetch, and Leaflet
- **Backend:** Python 3.11, Django 5.1, Django REST Framework, and Simple JWT
- **Database:** SQLite for local development
- **Other services:** Django Channels with Redis for WebSocket features; OpenStreetMap Nominatim for address geocoding

## Run the backend locally

Open PowerShell at the project root and run:

```powershell
Set-Location .\backend
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
$env:DJANGO_SECRET_KEY = (python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())").Trim()
$env:DJANGO_DEBUG = "true"
$env:DJANGO_ALLOWED_HOSTS = "localhost,127.0.0.1"
$env:CORS_ALLOWED_ORIGINS = "http://localhost:1875,http://127.0.0.1:1875"
$env:CSRF_TRUSTED_ORIGINS = "http://localhost:1875,http://127.0.0.1:1875"
python manage.py migrate
python manage.py runserver 8000
```

Keep this terminal open. The API will be available at `http://127.0.0.1:8000`. Redis is needed for WebSocket features; the main donation workflow uses HTTP APIs.

## Run the frontend locally

Open a second PowerShell window at the project root and run:

```powershell
Set-Location .\frontend\hopeplates
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Open `http://localhost:1875`. The example environment file points the frontend to the local backend. Keep secrets out of `.env.example`; local `.env.local` files are ignored by Git.

## Known issues

- The backend uses SQLite by default, which is intended for local development and is not configured here for persistent production hosting.
- Address matching relies on the external OpenStreetMap Nominatim service and can be affected by its availability or usage limits.
- The donation form collects a description and contact number, but the backend donation model does not currently store those fields.
- The receiver flow records a delivery assignment; it does not currently record when a delivery is completed.
- The existing receiver workflow uses shelter selection, delivery-partner notification, and donation confirmation; it does not create a separate donation-request record.
- WebSocket features require a reachable Redis service.
- The feedback form is unfinished and has a known ESLint error.
