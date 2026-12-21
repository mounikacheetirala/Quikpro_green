# QuikPro frontend architecture

The frontend is organized by responsibility so pages, shared UI, API access, and styling do not become mixed together.

## Source map

```text
src/
  app/                  Application bootstrap and global shell
    routes/             Lazy route composition and route-level loading state
    apiTransport.ts     Shared fetch/Axios API transport configuration
  assets/               Approved QuikPro images and static media
  components/
    auth/               Shared authentication controls
    layout/             Header, footer, and admin shell
    location/           Reusable location and KYC UI
    services/           Reusable service-booking UI
  features/
    account/            Addresses and role dashboard, with feature-owned styles
    admin/              Admin operations and management pages
    auth/               Login and registration pages
    bookings/           Customer bookings and checkout
    catalog/            Service marketplace and category pages
    legal/              Informational and policy pages
    payments/           Earnings, schedules, and payment records
    provider/           Service-professional workspace
    support/            Tickets and complaint management
    verification/       Provider identity and bank verification
  hooks/                 Shared React hooks used across feature screens
  lib/                  Framework-independent authentication helpers
  services/             Shared API clients and data-access modules
  styles/               Global tokens, page layouts, and component styles
  types/                Shared TypeScript domain types
```

## Boundaries

- `app` composes routes; feature pages do not define the application shell.
- `app/apiTransport.ts` owns API-origin forwarding and credential configuration.
- `app/routes/AppRoutes.tsx` owns all route declarations and lazy page imports.
- `features` owns route-level screens grouped by business area.
- Route pages are loaded with `React.lazy`, so users download each area on demand.
- `hooks` contains reusable behavior; hooks are not used as substitutes for page components.
- `components/feedback` owns global failure recovery, while `features/system` owns system pages such as 404.
- `components/seo` applies route-aware titles, descriptions, canonical URLs, and indexing rules.
- `components` contains UI reused by more than one feature.
- `services` contains network and persistence access; UI files do not duplicate API clients.
- `styles` owns the shared QuikPro visual system, including the `#3B0050` brand color.
- Feature-specific CSS stays under that feature's `styles` directory instead of inside TSX strings.
- `assets` contains the approved QuikPro artwork. Obsolete blue-and-black logo assets are not part of the source tree.

## Change rule

When adding a screen, place it under its business feature and register it in `src/app/routes/AppRoutes.tsx`. Move a component to `src/components` only after it is genuinely shared. Keep business behavior in the existing services instead of duplicating request logic in new UI files.

Run `npm run check` before delivery. It type-checks, lints, audits routes/links/branding/responsive coverage, and creates the production build.

