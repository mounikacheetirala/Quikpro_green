# QuikPro frontend — JWT authentication

## Backend compatibility

This frontend expects the JWT-enabled FastAPI backend. Deploy the compatible backend before the frontend; the old session-only backend does not implement `/react/api/auth/me`.

## Browser authentication flow

1. `GET /react/api/auth/session` retrieves the CSRF token and pending OTP metadata.
2. `POST /react/api/auth/request-otp` requests the six-digit OTP.
3. `POST /react/api/auth/verify-otp` verifies the OTP and issues the JWT as a Secure/HttpOnly/SameSite cookie.
4. `GET /react/api/auth/me` validates the account before protected screens are shown.
5. Credentialed API requests include the HttpOnly cookie; CSRF protection remains enabled for state-changing requests.
6. `POST /react/api/auth/logout` clears the access cookie and the frontend's authentication cache.

The JWT is intentionally not stored in local storage. JavaScript cannot read the HttpOnly cookie, while the browser can still retain the authenticated session across page reloads.

## Setup

```bash
npm ci
npm run build
npm run dev
```

Example local environment:

```dotenv
VITE_DEV_BACKEND_URL=http://127.0.0.1:5071
```

In production, serve the React app and `/react/api/` from the same website origin through a reverse proxy. The backend should use a persistent `JWT_SECRET_KEY`; enable secure cookies for HTTPS deployments.

## Deployment checklist

- Install and restart the compatible FastAPI backend.
- Build the React frontend with `npm ci && npm run build`.
- Confirm OTP request, verification, resend, and logout.
- Confirm `/react/api/auth/me` returns 200 after login and 401 after logout or expiry.
- Confirm customer, provider, complaint-manager, and admin role routing.
- Confirm CSRF-protected service booking, KYC, complaint, and finance requests.
- Test service checkout and Razorpay capture verification with the configured backend.

