# Setup

You need Node.js 22.12 or newer and a Postgres 16+ database for development. Never develop against the
production database: the seed and the tests write to whatever they are pointed at. Both refuse remote
databases by default.

```bash
npm install
cp .env.example .env.local     # set DATABASE_URL and AUTH_SECRET at least
npm run db:migrate
npm run db:seed                # needs ADMIN_BOOTSTRAP_PASSWORD and DEMO_ACCOUNT_PASSWORD
npm run dev
```

The seed creates one super admin, one traveller (`customer@switchback.test`), two demo partners and five
demo vehicles. They are marked as demo data and never appear on the live site.

Without other keys you get a simulated payment provider, uploads stored in `.data/`, and emails that are
recorded but not sent.

## Checks

| Command | What it does |
|---|---|
| `npm run typecheck` | Types |
| `npm run lint` | ESLint |
| `npm test` | Unit and database tests. Uses `TEST_DATABASE_URL`, which must be local and migrated |
| `npm run build` | Production build |
| `npm run test:e2e` | Browser tests against that build, with a local, seeded `DATABASE_URL` |

Browser tests need Chromium once: `npx playwright install chromium`. Screenshots go to `test-results/`.
