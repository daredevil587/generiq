# GeneriQ

Search UK medicines and health products, compare what different pharmacies charge, and find a cheaper generic with the same active ingredient.

I'm from Nepal, and I've seen first-hand what happens when people can't afford medicine. The same medicine can cost very different amounts depending on where you buy it, and most people have no easy way to check.

## What it does

- Search by product name, brand or active ingredient
- Compare retail prices, cheapest first, with the date each price was checked
- Compare the NHS prescription charge with buying over the counter
- Suggest cheaper products with the same active ingredient
- Save products, compare a basket, and get an email when a price drops
- Scan a medicine label with a phone camera

GeneriQ is not medical advice. Check with a pharmacist before switching medicine.

## How it fits together

```mermaid
flowchart LR
  A[NHS, MHRA and EMA data] --> C[(PostgreSQL)]
  B[Retailer prices] --> C
  C -->|sync| D[(Cloudflare D1)]
  D --> E[Next.js on Cloudflare Workers]
  E --> F[Visitor]
```

| Part | Built with |
|---|---|
| Website | Next.js, React, TypeScript, Tailwind CSS |
| Live database | Cloudflare D1 (SQLite) |
| Data collection | Node.js scripts writing to PostgreSQL |
| Sign-in | Auth.js |
| Email alerts | Resend |
| Checks | GitHub Actions: types, lint, tests and a full build |

## Data coverage

Counted in June 2026.

| | Products |
|---|---|
| Searchable | 38,924 |
| With at least one retail price | 3,305 |
| With two or more pharmacies to compare | 399 |

Coverage is the main weakness. Most products can be found but not yet compared.

## Problems worth reading about

**Guessed prices must never look real.** Early test data included estimated prices. Every price query now filters them out, and [`tests/real-prices.test.ts`](tests/real-prices.test.ts) runs the site's real queries against an in-memory database to prove it.

**Generic alternatives matched the wrong word.** The first version took the first word of a product name, so "Almus Children's Ibuprofen" searched for "Almus". It now skips brand names, dose forms and adjectives to find the drug itself.

**One retailer took 1,304 page loads.** The scraper walked every collection and timed out. It now reads the shop's own product feed, which returns 5,765 products in about two minutes.

**Price alerts could send twice.** A retry could email the same person again, so each alert is claimed in the database before the email goes out.

## Status

- Prices were last collected in June 2026. The scheduled refresh is not running at the moment.
- The site needs Cloudflare's database, so search does not work on the old Vercel address.

Next: collect prices through retailer affiliate feeds instead of scraping, and increase the number of products with two or more prices.

## Run it

You need Node.js 22.

```bash
npm install
npx wrangler d1 execute generiq --local --file=sql/d1-schema.sql
npm run dev
```

Create `.env.local` for the features you want. Never commit it.

| Variable | Needed for |
|---|---|
| `AUTH_SECRET` | Sign-in |
| `DATABASE_URL` | Data import scripts |
| `RESEND_API_KEY` | Price alert emails |
| `CRON_SECRET` | The price alert job |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Google sign-in |

```bash
npm test            # tests
npm run typecheck   # types
npm run lint        # code style
```
