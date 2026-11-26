# HopePlates frontend

HopePlates helps donors share surplus food with nearby NGOs and shelters. Donors can register, sign in, and post donations. Receivers can register, find nearby donations, choose a shelter and delivery partner, and confirm a pickup.

## Technology

- React 19 and Vite 6
- React Router for page navigation
- Axios and Fetch for API requests
- Leaflet for choosing a pickup location
- Tailwind CSS for styling

## Project structure

The Git repository contains the Vite app in the `hopeplates` folder.

- `src/main.jsx` starts the React app and router.
- `src/App.jsx` defines the pages and URL routes.
- `src/Pages/` contains sign-in, registration, donor, receiver, donation, shelter, and delivery pages.
- `src/Components/` contains shared navigation and notification components.
- `src/services/api.js` builds backend URLs and contains shared API functions.
- `public/` and `src/assets/` contain images and logos.
- `vite.config.js` configures the development server (port 1875).
- `package.json` and `package-lock.json` define and lock JavaScript dependencies.

## Run locally (Windows PowerShell)

Use Node.js 20 or newer.

```powershell
Set-Location .\hopeplates
npm ci
Copy-Item .env.example .env.local
```

Keep the default API URL in `.env.local` for a local backend, or set it to the deployed backend:

```text
VITE_API_BASE_URL=http://127.0.0.1:8000
```

Start the frontend:

```powershell
npm run dev
```

Open `http://localhost:1875`. To create a production build, run `npm run build`.

## Main API flow

The API host comes from `VITE_API_BASE_URL`.

1. Donor registration: `POST /api/donors/register/`; then donor login: `POST /api/donors/login/`.
2. Receiver registration: `POST /api/register-receiver/`; receiver login also uses `POST /api/donors/login/`.
3. Donor posts a donation: authenticated `POST /api/donations/`.
4. Receiver searches nearby: authenticated `GET /api/nearby-donations/?lat=...&lng=...`. The backend returns available donations within 20 km.
5. From the receiver dashboard, choose a donation. Step 2 is choosing a nearby shelter; if none is registered nearby, add one and return to the donation.
6. Step 3 is choosing or adding a delivery partner. “Notify partner & confirm donation” calls `POST /api/send-notification/` and `POST /api/confirm-donation/<donation_id>/`; it assigns the partner and removes the donation from the available list.
7. The receiver dashboard refreshes available meals/donations and assigned-delivery totals from `/api/nearby-donations/` and `/api/receiver-impact/`. A completed-pickup total is not shown because delivery completion is not tracked yet.

Shelter and delivery pages are part of this donation-specific flow. The receiver workflow uses the existing confirmation and delivery flow; it does not create a separate donation-request record.

## Known issues

- Browser location permission and the backend's external OpenStreetMap geocoder are needed for nearby matching. If an address cannot be located, the backend rejects the donation with a clear validation response.
- The donation form currently collects a description and contact number, but the backend donation model does not persist those two fields.
- The feedback component in `src/Components/feedback/SubmitFeedback.jsx` is an unfinished placeholder and still causes one ESLint error; it is not part of the registration/donation flow.
- The production JavaScript bundle is larger than Vite's 500 kB advisory threshold.
- Login tokens are kept in `localStorage`; a future production deployment should review its browser-side token storage and XSS protections.
