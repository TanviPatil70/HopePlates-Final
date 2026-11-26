# HopePlates backend

The HopePlates backend provides authentication and APIs for food donors, receivers, donations, shelters, and delivery partners. It uses location coordinates to return pending donations within 20 km of a receiver.

## Technology

- Python 3.11
- Django 5.1 and Django REST Framework
- Simple JWT for bearer-token authentication
- SQLite for the default development database
- Django Channels and Redis for websocket features
- OpenStreetMap Nominatim for address geocoding

## Project structure

- `manage.py` is the Django command-line entry point.
- `food_redistribution/settings.py` contains Django, database, CORS, authentication, and environment-variable settings.
- `food_redistribution/urls.py` connects project-level routes to the API.
- `food_redistribution/asgi.py` enables HTTP and websocket routing.
- `donations/models.py` defines users' profiles, donations, shelters, delivery partners, and notifications.
- `donations/serializers.py` validates and formats API data.
- `donations/views.py` implements registration, login, donation, discovery, shelter, and delivery operations.
- `donations/urls.py` maps API paths to views.
- `donations/migrations/` contains database schema changes.
- `donations/tests.py` tests the main registration and donation flows.
- `donations/utils/` contains address and distance helpers.
- `db.sqlite3` is the repository's SQLite database file.

## Environment variables

Set these in the same PowerShell window used to run Django. No real secrets belong in Git.

| Variable | Purpose | Local default |
| --- | --- | --- |
| `DJANGO_SECRET_KEY` | Required Django signing key | No default; generate a private value |
| `DJANGO_DEBUG` | Django debug mode | `false` |
| `DJANGO_ALLOWED_HOSTS` | Comma-separated allowed host names | `localhost,127.0.0.1` |
| `CORS_ALLOWED_ORIGINS` | Comma-separated frontend origins | `http://localhost:1875,http://127.0.0.1:1875` |
| `CSRF_TRUSTED_ORIGINS` | Comma-separated trusted frontend origins | `http://localhost:1875,http://127.0.0.1:1875` |
| `REDIS_URL` | Channels Redis connection | `redis://127.0.0.1:6379/0` |

## Run locally (Windows PowerShell)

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

Run the frontend from its repository's `hopeplates` folder in another terminal. Redis is needed when using the websocket features; the main donation workflow uses HTTP APIs.

Useful checks:

```powershell
python manage.py check
python manage.py test donations.tests
```

## Main API endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/donors/register/` | Register a donor |
| `POST` | `/api/register-receiver/` | Register a receiver |
| `POST` | `/api/donors/login/` | Return JWT access and refresh tokens |
| `POST` | `/api/token/refresh/` | Refresh a JWT access token |
| `GET`, `POST` | `/api/donations/` | List accessible donations or create one as a donor |
| `GET` | `/api/nearby-donations/?lat=...&lng=...` | Find available donations within 20 km |
| `GET` | `/api/receiver-impact/` | Count donations assigned to the signed-in receiver |
| `GET` | `/api/my-shelters/?lat=...&lon=...` | List the signed-in receiver's nearby shelters |
| `POST` | `/api/add-shelter/` | Add a shelter |
| `GET` | `/api/receiver-delivery-partners/` | List the receiver's delivery partners |
| `POST` | `/api/add-delivery-partner/` | Add a delivery partner |
| `POST` | `/api/send-notification/` | Notify a delivery partner about a donation |
| `POST` | `/api/confirm-donation/<donation_id>/` | Assign a partner and make the donation unavailable |
| `GET` | `/api/donor-dashboard-combined/` | Read donor dashboard statistics |
| `GET` | `/api/impact/` | Read impact statistics |

Other routes for feedback, delivery-partner dashboards, and notifications are present in `donations/urls.py`; some legacy handlers still need separate testing.

## Known issues

- The previous Django signing key was committed to repository history. Keep using a newly generated `DJANGO_SECRET_KEY` and rotate any deployed key; changing the current file does not erase old Git history.
- An earlier geocoding helper revision also included a personal contact string. The current source no longer sends or logs that value, but it remains in old Git history.
- The repository includes `db.sqlite3`; do not use it as a production database or publish real user data in it.
- The request lifecycle is the existing shelter/partner notification and confirmation flow; there is no separate request record or receiver-request status.
- The donation model does not currently store the description and contact number shown on the frontend donation form.
- Some legacy feedback and notification handlers are inconsistent with the current models and are not covered by the main-flow tests.
- Address matching depends on the external Nominatim service and can be affected by its availability and usage limits.
