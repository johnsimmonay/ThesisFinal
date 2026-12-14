# LabelCheck: food label compliance scanner

**Live demo: [labelcheck-gvim.onrender.com](https://labelcheck-gvim.onrender.com)**, no install needed. It opens in any browser; on a phone it runs full screen.

LabelCheck reads a packaged food's nutrition label with OCR and rates it against the Philippine Department of
Education's healthy food guidelines for school canteens
([DepEd Order No. 13, s. 2017](https://www.deped.gov.ph/wp-content/uploads/2017/03/DO_s2017_013.pdf)):

| Rating | Meaning |
|---|---|
| 🟢 **Always available** | Meets every nutrient limit |
| 🟠 **Sometimes available** | Within the "sometimes" limits |
| 🔴 **Not allowed** | Over a limit; should not be sold in school canteens |

Built as an undergraduate thesis project: a React Native app (Android, plus the web via react-native-web)
backed by a Node.js API.

![Desktop showcase: project summary beside the app in a phone frame](docs/screenshots/showcase-desktop.png)

| Scan | Result | School map | All schools' history |
|---|---|---|---|
| ![Scan screen with sample labels](docs/screenshots/scan.png) | ![Not allowed result with the reason and limits](docs/screenshots/result-not-allowed.png) | ![Map of schools coloured by worst result](docs/screenshots/map.png) | ![Superadmin history across schools](docs/screenshots/superadmin-history.png) |

## Try the demo

1. Open the [live demo](https://labelcheck-gvim.onrender.com). The free server sleeps when idle, so the **first request can take up to a minute** (the app tells you when it's waking up).
2. Tap **Continue as Guest**, or use the one-tap **School admin** / **Superadmin** demo accounts.
3. Go to **Scan**, pick a sample label (or upload a photo of a real one), and tap **Analyze**.

All schools and scans in the demo are fictional, and the demo data resets whenever the server restarts.

| Role | Can do |
|---|---|
| Guest | Scan labels, save results on the device, report products, view the school map |
| School admin | Scan and keep a history for their school, export it to Excel |
| Superadmin | Manage schools, review guest reports, see every school's history and the compliance map |

## How it works

```
Photo ──► Express API ──► sharp (grayscale, resize) ──► OCR ──► nutrient extraction ──► DepEd rules ──► rating
                                                         │            │
                             Google Cloud Vision or Tesseract.js      ├─ line-based regex + fuzzy label matching
                                                                      ├─ spatial matching (word bounding boxes)
                                                                      └─ OCR clean-up + range validation
```

- **OCR:** Google Cloud Vision when credentials are configured. Otherwise Tesseract.js, which is free and needs no key (the public demo uses it).
- **Extraction:** finds total carbohydrate, sodium, saturated fat and trans fat. It uses fuzzy label matching, falls back to word positions, fixes common OCR misreads (`Og` → `0g`, `0.59` → `0.5g`) and sanity-checks the ranges.
- **Classification:** each nutrient is rated on its own; the overall rating is the worst one ([`LabelCheckServer/classify.js`](LabelCheckServer/classify.js)). Values that couldn't be read are flagged and never treated as "healthy".
- **Human in the loop:** users can fill in missing values or correct misread ones, and the server re-rates the label (`POST /classify`).

### Thresholds (per serving)

| Nutrient | Always available | Sometimes available | Not allowed |
|---|---|---|---|
| Saturated fat | ≤ 3 g | ≤ 5 g | > 5 g |
| Trans fat | 0 g | 0 g | > 0 g |
| Total carbohydrate | ≤ 10 g | ≤ 20 g | > 20 g |
| Sodium | ≤ 120 mg | ≤ 200 mg | > 200 mg |

## Tech stack

- **App:** React Native 0.80, TypeScript, React Navigation, react-native-web + webpack for the browser build, Leaflet/OpenStreetMap (web) and react-native-maps (Android)
- **API:** Node.js, Express, Sequelize, PostgreSQL, JWT auth with role-based access, multer + sharp for uploads
- **OCR:** Google Cloud Vision / Tesseract.js
- **Hosting:** Render (API + static site) and Neon (PostgreSQL), defined in [`render.yaml`](render.yaml)

## Project structure

```
LabelCheckMobile/            React Native app
├── App.tsx                  navigation (tabs per role)
├── ScanScreen.tsx           capture → analyze → result → save/report
├── src/screens/             Home, History, Map (+ .web.tsx), Schools, Reports, More, Login
├── src/services/            API client; platform files (*.web.ts) for camera, files, location
└── web/                     webpack config + web entry (desktop showcase page)
LabelCheckServer/            Express API
├── index.js                 /scan, /classify, OCR extraction pipeline
├── ocr.js                   Google Cloud Vision / Tesseract.js provider
├── classify.js              DepEd classification (single source of truth)
├── routes/, models/         auth, history, schools, reports
├── scripts/                 sample label generator
└── test/                    classification tests
render.yaml                  one-click deploy (Render Blueprint)
```

## Run it locally

**Requirements:** Node.js 18+, PostgreSQL.

```bash
# API (http://localhost:3000)
cd LabelCheckServer
npm install
DB_HOST=localhost DB_USER=lc_user DB_PASS=lc_pass DB_NAME=labelcheck DEMO_MODE=true npm start
npm test                       # classification tests

# Web app (http://localhost:8080)
cd LabelCheckMobile
npm install
API_URL=http://localhost:3000 DEMO_MODE=true DEMO_PASSWORD=labelcheck-demo npm run web

# Android
npm run android
```

To use Google Cloud Vision instead of Tesseract.js, set `GOOGLE_APPLICATION_CREDENTIALS_JSON` (the service-account
JSON) or put `gcv_key.json` in `LabelCheckServer/`. Never commit it; it's already in `.gitignore`.

## Deploy your own

1. Create a free Postgres database on [Neon](https://neon.tech) and copy its connection string.
2. On [Render](https://render.com), choose **New → Blueprint**, select this repository, and paste the connection string into `DATABASE_URL`.
3. Render builds the API and the web app. If your API's URL isn't `labelcheck-server.onrender.com`, set the web app's `API_URL` in `render.yaml` to it.

## License

ISC
