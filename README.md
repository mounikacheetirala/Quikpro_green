# QuikPro Home Services

QuikPro is a React and TypeScript frontend for booking and managing home services. The active application includes the customer marketplace, saved service addresses, secure service checkout, bookings and reschedule requests, complaints, professional registration and KYC, provider operations, and the admin service/finance workspace.

## Local development

```bash
npm install
npm run dev
```

The Vite development server runs at `http://localhost:5173` and proxies `/react/api` and `/static` to `VITE_DEV_BACKEND_URL` (default `http://127.0.0.1:5071`).

## Core routes

- `/home-services` — service marketplace
- `/service-checkout` — customer service checkout
- `/my-bookings` — customer bookings and reschedule requests
- `/support/tickets` — complaint and support tickets
- `/register/service-provider` — professional registration
- `/seller/services` — provider operations
- `/seller/verification` — provider KYC
- `/admin` — admin service dashboard
- `/complaint-management` — complaint manager workspace

## Authentication

OTP login is available at `/react/login`. The frontend validates the authenticated user through `/react/api/auth/me` and uses the backend's Secure/HttpOnly JWT cookie. The browser does not store the JWT in local storage.

## Production build

```bash
npm run build
```

The compiled application is written to `dist/`. In production, serve `dist/index.html` as the SPA fallback and reverse-proxy `/react/api/` and `/static/` to the FastAPI backend.

The backend is maintained separately. Its existing service API contracts—including the saved-address endpoint—must remain available for end-to-end operation.

