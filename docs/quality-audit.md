# Quality audit

Measures of the quality of the site before it is announced (issue #146): performance, accessibility, search
engines, security of the dependencies and of the responses. Each campaign is dated; the measures on the
production server are added when it is online.

| Campaign | Date | Environment |
|---|---|---|
| 1. Before the server | 29/12/2026 | Production build of the web application (standalone server), API with the 61 products of the catalogue (11 published), headers of Caddy reproduced, over HTTP on the same machine |
| 2. Production | to do | `https://` address of the site, after the first deployment (#142) |

## 1. Campaign before the server (29/12/2026)

### Lighthouse

Lighthouse 13.9.1, command line, headless Chrome; categories Performance, Accessibility, Best practices and
SEO. Mobile: default emulation of Lighthouse (mid-range phone, slow 4G, CPU slowed down 4 times). Desktop:
`--preset=desktop`.

| Page | Device | Performance | Accessibility | Best practices | SEO |
|---|---|---|---|---|---|
| Home `/` | Mobile | 99 | 100 | 96 | 100 |
| Home `/` | Desktop | 100 | 100 | 96 | 100 |
| Results `/croquettes` | Mobile | 96 | 100 | 96 | 100 |
| Results `/croquettes` | Desktop | 100 | 100 | 96 | 100 |
| Product page `/croquettes/<slug>` | Mobile | 90 | 100 | 96 | 100 |
| Product page `/croquettes/<slug>` | Desktop | 100 | 100 | 96 | 100 |
| Comparator `/comparer` | Mobile | 96 | 100 | 96 | 66 |
| Comparator `/comparer` | Desktop | 100 | 100 | 96 | 66 |
| Login `/connexion` | Mobile | 97 | 100 | 96 | 100 |
| Login `/connexion` | Desktop | 100 | 100 | 96 | 100 |

Points lost, and why they stay:

- **Best practices, 96 everywhere: "Browser errors were logged to the console".** The only error is the answer
  `401` of `GET /api/auth/me`, the request each page sends to know whether the visitor is logged in. For a
  visitor without session, 401 is the answer the API contract specifies (docs/api-contract.md), and the
  application reads it as "not logged in". Answering 200 with no user would change the contract and about ten
  API tests for a message of the browser only: kept as is.
- **SEO, 66 on the comparator: "Page is blocked from indexing".** Intended: the comparator depends on the
  products chosen by each visitor and has no content of its own to show in a search engine
  (`robots: { index: false, follow: true }`).
- **Performance, 90 on the product page on mobile.** Total blocking time of 400 ms with the CPU slowed down 4
  times, spent in the shared code of React and Next.js (about 130 kB of JavaScript), not in the code of the
  page. The page weighs 247 kB in all; first and largest content are shown in 0.8 s. Measured again on the
  server.

### Accessibility: axe

axe-core 4, rules WCAG 2.0, 2.1 and 2.2 levels A and AA plus the best practices, at 390 × 844 (phone) and
1280 × 900 (desktop).

| Page | Violations |
|---|---|
| Home, results (with and without a filter), product page, login, registration, forgotten password, the three legal pages, page not found | 0 |
| Comparator with 2 products | 0 |

Two checks of the comparator are left for a manual review by axe ("incomplete"), not reported as errors:

- **Colour contrast of the symbols of the legend** (18 elements): axe cannot measure the contrast of a symbol
  without text. They are `aria-hidden` and the text next to each one gives the same information, so the
  meaning does not depend on them.
- **Headers of the table refer to data cells**: axe cannot decide for the table as a whole. In the code
  (`components/comparison/ComparisonTable.js`), each product is a column header (`scope="col"`), each criterion
  a row header (`scope="row"`), and each group of criteria a header for its rows (`scope="rowgroup"`): every
  header has data cells. To be checked again with axe DevTools in the production campaign.

### Keyboard

Home and login pages, with the Tab key: the first stop is the "Aller au contenu" link, then the header (site
name, catalogue, comparator, account), then the content in reading order. Every stop shows a focus ring
(form fields show it on the whole field, `focus-within`).

### Dependencies

`npm audit --omit=dev` (dependencies that go to production) and `npm audit` (with the development tools), API
and web application: **0 vulnerability**. The CI now runs `npm audit --omit=dev --audit-level=high` on every
pull request: a high or critical vulnerability blocks the merge.

Limit found on 30/12/2026: `npm audit` also reported 0 vulnerability for Next.js 16.4.6, although the Next.js security
release of 15/12/2026 fixed 8 vulnerabilities present up to 16.5.1. Next.js was updated to 16.5.3 (project journal,
section 8). The audit of the dependencies is therefore completed by following the security announcements of the main
frameworks.

### Security headers

Checked through Caddy with the production stack (issue #141, docs/deployment.md, section 4) and by the CI on
every pull request: `Strict-Transport-Security`, `Content-Security-Policy`, `X-Content-Type-Options`,
`Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`, `Cross-Origin-Opener-Policy`; no `Server` header on
HTTPS responses.

### Search engines

- `robots.txt`: every page allowed, except `/api/`, `/mon-compte`, `/back-office`, `/nouveau-mot-de-passe` and
  `/dev/`; address of the sitemap. Those areas are also protected by a session or marked `noindex`: the file
  only saves the crawlers useless requests.
- `sitemap.xml`: home, catalogue, the three legal pages, and every published product page (17 addresses with
  the 11 published products of the test data and a test product), built at each request from the API.
- Checked by the CI through Caddy: the private areas are excluded, the sitemap has product pages and no
  private page.

## 2. Production campaign

To do after the first deployment, on the `https://` address:

- [ ] Lighthouse, same pages and devices, in Chrome (DevTools, private window, no extension).
- [ ] axe DevTools on the same pages.
- [ ] [securityheaders.com](https://securityheaders.com/) and [SSL Labs](https://www.ssllabs.com/ssltest/): grades
  of the headers and of the certificate.
- [ ] `robots.txt` and `sitemap.xml` at the public address.
