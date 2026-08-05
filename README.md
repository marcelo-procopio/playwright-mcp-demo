# Playwright MCP Demo

E2E automation framework with **Playwright + TypeScript** for [Sauce Demo](https://www.saucedemo.com), using Page Object Model (POM), JSON test data, and failure evidence.

Selectors and flows were mapped with **Playwright MCP** (browser inspection).

## Structure

```
├── data/
│   ├── users.json                 # Login test data (incl. problem/glitch users)
│   └── security-payloads.json     # XSS / JSON breaker payloads
├── pages/
│   ├── LoginPage.ts
│   ├── ProductsPage.ts
│   └── CheckoutPage.ts
├── specs/
│   ├── login.spec.ts
│   ├── e2e-checkout.spec.ts
│   ├── advanced-scenarios.spec.ts
│   ├── security-resilience.spec.ts
│   ├── suggested-scenarios.spec.ts
│   └── demo-failure.spec.ts
├── selectors.json
├── playwright.config.ts
└── tsconfig.json
```

## Features

- **Page Object Model** — login, products (sort/reset/logout/cart), checkout
- **Centralized selectors** — `selectors.json` with `data-test` attributes
- **Data-driven tests** — `users.json` + `security-payloads.json`
- **Broad coverage** — E2E, advanced, security/resilience, and suggested suites
- **Accessibility** — `@axe-core/playwright` scans
- **Visual regression** — Playwright screenshot baselines
- **Failure evidence** — screenshot, video, and trace on retry
- **HTML report** — attachments included

> **Note:** Sauce Demo is mostly a client-side SPA (no real login/checkout API). Network/contract mocks target static assets or demonstrated `/api/*` routes.

## Prerequisites

```bash
npm install
npx playwright install chromium
```

## How to run

```bash
# All tests
npm test

# Headed mode
npm run test:headed

# Suites
npx playwright test specs/login.spec.ts
npx playwright test specs/e2e-checkout.spec.ts
npx playwright test specs/advanced-scenarios.spec.ts
npx playwright test specs/security-resilience.spec.ts
npx playwright test specs/suggested-scenarios.spec.ts

# Update visual baselines
npx playwright test specs/suggested-scenarios.spec.ts --update-snapshots

# HTML report
npm run test:report
```

### View failure evidence

```bash
npx playwright test specs/demo-failure.spec.ts
npm run test:report
```

Remove `demo-failure.spec.ts` when you no longer need the intentional failure.

## Covered scenarios

| Spec | What it validates |
|------|-------------------|
| `login.spec.ts` | Success, invalid password, locked-out user |
| `e2e-checkout.spec.ts` | Full purchase with 2 products |
| `advanced-scenarios.spec.ts` | Happy path, negatives, boundaries, edge cases |
| `security-resilience.spec.ts` | XSS, responsive viewports, network mocks |
| `suggested-scenarios.spec.ts` | Sorting, deep links, reset, special users, a11y, keyboard, visual, tabs, session, i18n, abuse, contracts |
| `demo-failure.spec.ts` | Intentional failure for evidence demo |

### Advanced scenarios

| Group | Coverage |
|-------|----------|
| Happy path | Full order; add/remove cart items |
| Negatives | Locked-out login; blank checkout alerts |
| Boundary | Special chars, accents, numbers, trimming |
| Edge cases | Unauthenticated inventory; cart after reload; logout + Back |

### Security & resilience

| Group | Coverage |
|-------|----------|
| Security | XSS + JSON/payload breakers |
| Responsiveness | iPhone / iPad / resize |
| Network mocks | HTTP 500, timeout/abort, slow assets, CSS failure |

### Suggested scenarios (implemented)

| Group | Coverage |
|-------|----------|
| Product sorting | A→Z, Z→A, price low→high / high→low |
| Cart deep links | `/cart.html` and `/checkout-step-one.html` without auth |
| Reset App State | Burger menu reset clears cart badge |
| Problem user | Login succeeds with broken/mismatched images |
| Performance glitch user | Extended timeout + soft assertions |
| Accessibility | axe WCAG scans; known `select-name` debt on inventory |
| Keyboard-only | Login and checkout via Tab/Enter |
| Visual regression | Inventory + cart screenshot baselines |
| Concurrent tabs | Cart sync + logout isolation |
| Session expiry | Clear storage mid-flow → login redirect |
| i18n / locale | `pt-BR` and `en-US` UI stability / `$` prices |
| Rate / abuse | Rapid login and checkout continue clicks |
| Contract tests | Mocked `/api/products` schema + image response contract |
