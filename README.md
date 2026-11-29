# WardrobeIn

**WardrobeIn** is a digital capsule wardrobe and chromatic AI mix-and-match web application. It digitizes your active closet, tracks circular outfit wear/laundry cycles (`closet` ↔ `dipakai`), and curates top-and-bottom combinations using skin undertone rules, CIE L\*a\*b\* / HSL chromatic harmony, style affinity, wear-history rotation, and an optional pluggable LLM stylist.

- **Who it's for:** People building an intentional, zero-waste capsule wardrobe—and developers working with a lightweight static ES-module + Tailwind CSS frontend paired with Supabase (Auth, PostgreSQL + RLS, Storage) and a Python FastAPI AI microservice.
- **Current status:** **v2.0 (Active Development)** — Modular layered frontend (pure Tailwind CSS, zero vanilla CSS, independent navbar, end-to-end password reset) and `wardrobein-ai` v2.0 (K-means + CIELAB color engine, HEX harmony scoring, rotation engine, optional Gemini/OpenAI stylist with guardrails, and unit tests).

---

## Quickstart & Installation

### Prerequisites

- **Node.js ≥ 18** (for generating the gitignored frontend runtime config from `.env`)
- **Python 3.11 or 3.12** (on Windows, use official CPython from python.org or Microsoft Store—avoid MSYS2 MinGW Python so prebuilt `win_amd64` wheels install cleanly)
- **Local static HTTP server** (e.g., VS Code **Live Server** on port `5500`) — required for native ES modules
- **Supabase project** configured with Auth, tables (`users`, `pakaian`, `kategori`, `style`, `tone_warna`, `aturan_warna`, `outfit`, `outfit_item`, `riwayat_pemakaian`), RPCs (`use_outfit_pop`, `return_outfit_insert`, `evaluate_color_harmony`), RLS policies, and a private `wardrobe-media` storage bucket

### 1. Configure Environment Variables

Copy the template and fill in your credentials (never commit `.env`):

```bash
cp .env.example .env
```

Generate the gitignored frontend runtime module (`src/config/env.generated.js`) from `.env`:

```bash
npm run env
```

> Re-run `npm run env` whenever you change frontend values in `.env`. The build script enforces a strict allowlist so backend-only keys (`LLM_API_KEY`, `ALLOWED_ORIGINS`, etc.) are never written to browser files.

### 2. Set Up & Run the AI Microservice (`wardrobein-ai`)

**Windows (PowerShell):**

```powershell
cd wardrobein-ai
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

**macOS / Linux:**

```bash
cd wardrobein-ai
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

The API starts at `http://127.0.0.1:8000` (health check: `GET http://127.0.0.1:8000/health`).

### 3. Serve the Frontend

Open the repository root (`WardrobeIn/`) with **VS Code Live Server** (`http://127.0.0.1:5500/`) or any static HTTP server matching `ALLOWED_ORIGINS`.

> **Password Reset Redirect Setup:** In **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**, add `http://127.0.0.1:5500/pages/reset.html` (and your production `/pages/reset.html` URL) so password recovery links land directly on the reset page.

### Environment Variables Reference

All configuration lives in the root `.env` file (see `.env.example`):

| Variable | Scope | Required | Default | Description |
|---|---|---|---|---|
| `SUPABASE_URL` | Shared | Yes | — | Supabase project URL (`https://<ref>.supabase.co`) |
| `SUPABASE_PUBLISHABLE_KEY` | Shared | Yes | — | Supabase publishable/anon key (RLS enforced; **never** use `service_role`/`sb_secret`) |
| `AI_API_URL` | Frontend | No | `http://127.0.0.1:8000` | Base URL of `wardrobein-ai` (no trailing slash). Leave empty to run browser-only fallback |
| `STORAGE_BUCKET` | Frontend | No | `wardrobe-media` | Private Supabase Storage bucket for clothing photos |
| `ALLOWED_ORIGINS` | Backend | Yes (browser) | — | Comma-separated CORS origins (e.g., `http://127.0.0.1:5500,http://localhost:5500`) |
| `MAX_IMAGE_BYTES` | Backend | No | `2097152` | Max upload size in bytes for `/v1/analyze-image` (2 MB) |
| `RATE_LIMIT_RECOMMEND_PER_MIN` | Backend | No | `20` | Per-user sliding-window limit on `/v1/recommendations` |
| `RATE_LIMIT_ANALYZE_PER_MIN` | Backend | No | `15` | Per-user sliding-window limit on `/v1/analyze-image` |
| `LLM_PROVIDER` | Backend | No | `none` | Optional Phase 3 stylist adapter: `none`, `gemini`, or `openai` |
| `LLM_API_KEY` | Backend | If LLM enabled | — | API key for Gemini or OpenAI (strictly backend-only, never exposed to browser) |
| `LLM_MODEL` | Backend | No | Provider default | Optional model override (defaults: `gemini-2.5-flash` / `gpt-4o-mini`) |
| `LLM_TIMEOUT_SECONDS` | Backend | No | `8` | Hard timeout before falling back to deterministic recommendations |

---

## Usage

### 1. Analyze a Clothing Photo (Dominant Color & Group)

In the web app, open **Tambah Pakaian** (`pages/tambah.html`), capture or upload a photo (compressed to `< 450 KB` JPEG client-side), optionally pick a style tag, and save. You can also call the AI endpoint directly with a Supabase user access token:

```bash
curl -X POST http://127.0.0.1:8000/v1/analyze-image \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -F "file=@shirt.jpg;type=image/jpeg"
```

Example response:

```json
{
  "nama_warna": "Navy",
  "kelompok_warna": "dingin",
  "warna_dominan": "#1E2A44",
  "latar_terhapus": true,
  "persentase_dominan": 0.78
}
```

### 2. Generate AI Mix & Match Recommendations

Open **AI Mix & Match** (`pages/mix.html`) to filter by style, anchor a specific garment (*Padukan Item Tertentu*), or enter an occasion note (*Catatan Acara*). Direct API example:

```bash
curl -X POST http://127.0.0.1:8000/v1/recommendations \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "jumlah": 3,
    "id_style": 1,
    "catatan_acara": "Meeting kantor pagi",
    "variasi": false
  }'
```

The recommender combines skin undertone rules (`aturan_warna`), real HEX chromatic harmony (CIELAB/HSL), style affinity, and wear-history rotation (`riwayat_pemakaian`), with an optional guardrail-validated LLM stylist pass when `LLM_PROVIDER` is enabled.

### 3. Circular Closet Workflow (Wear & Return)

1. Pick an outfit in **AI Mix & Match** (`pages/mix.html`) or **Manual Studio** (`pages/studio.html`) and click **Pakai Outfit Ini** (`use_outfit_pop` RPC) — both garments move from `closet` → `dipakai` and leave the active catalog.
2. Open **Riwayat Outfit** (`pages/history.html`) after washing/wearing and click **Kembalikan ke Lemari** (`return_outfit_insert` RPC) — garments return to `closet` and re-enter future recommendations with updated rotation history.

---

## Project Structure & Development

### Directory Layout

```text
WardrobeIn/
├── index.html                      # Login page + Forgot Password modal & recovery redirect guard
├── package.json                    # Scripts: npm run env / npm run build
├── .env.example                    # Environment template (copy to .env)
├── .gitignore                      # Recursive ignore rules for secrets, caches, venv, node_modules
├── scripts/
│   └── build-env.mjs               # Generates gitignored src/config/env.generated.js from .env
├── assets/
│   ├── icons/                      # SVG UI icons
│   └── img/                        # Brand logos & auth illustrations
├── pages/                          # Clean HTML shells (zero inline JS or vanilla CSS)
│   ├── register.html               # Registration
│   ├── reset.html                  # Password recovery verification & new password form
│   ├── mix.html                    # AI Mix & Match
│   ├── studio.html                 # Manual Studio
│   ├── katalog.html                # Active Closet Catalog
│   ├── tambah.html                 # Add Clothing (camera/upload + color scan + style tags)
│   ├── history.html                # Wear History & Closet Circulation
│   ├── profil.html                 # Profile, Bio & Skin Undertone Settings
│   └── soon.html                   # Coming Soon placeholder
├── src/                            # Layered frontend ES modules
│   ├── config/                     # api.config, constants, env.config, supabase.config, tailwind.config
│   ├── utils/                      # dom.util (esc, safeHex, toast), error.util, path.util
│   ├── services/                   # Data/domain layer: ai, auth, color, history, media, outfit, profile, storage, wardrobe
│   ├── views/                      # Pure Tailwind HTML renderers + independent components/{icons,navbar}
│   └── controllers/                # Delegated event orchestrators (incl. independent navbar.controller.js)
└── wardrobein-ai/                  # Python FastAPI AI microservice (v2.0)
    ├── Dockerfile                  # Non-root container image with /health HEALTHCHECK
    ├── .dockerignore
    ├── requirements.txt
    ├── app/
    │   ├── main.py                 # FastAPI app factory, CORS, lifespan, router registration
    │   ├── config/settings.py      # Layered .env loader & typed settings
    │   ├── middleware/             # auth.py (Bearer JWT), errors.py, rate_limit.py
    │   ├── schemas/wardrobe.py     # Pydantic v2 request/response contracts
    │   ├── repositories/           # supabase_repo.py (RLS token-forwarding HTTP client)
    │   ├── services/               # color_engine, chromatic_harmony, rotation_service, llm_stylist, recommender_service
    │   ├── controllers/            # health, image (MIME + magic bytes), recommendation
    │   └── routes/                 # health_routes, image_routes, recommendation_routes
    └── tests/                      # Unit tests (unittest)
        ├── test_color_engine.py
        ├── test_recommender.py
        └── test_llm_stylist.py
```

### Architecture Conventions

- **Frontend separation of concerns:** HTML shells contain only markup and `<script type="module">` entrypoints. `src/views/` renders pure Tailwind CSS templates with `data-action` attributes, `src/controllers/` handles DOM events and state, and `src/services/` isolates all Supabase, Storage, FastAPI, color, and media operations.
- **Independent top navigation bar:** All authenticated pages mount `<div id="navbar"></div>` managed independently by `src/controllers/navbar.controller.js` (memoizing `initAuth()` so page controllers and the navbar share one auth lookup and sync profile name edits via the `wardrobe:user-updated` event).
- **Zero vanilla CSS:** Styling uses Tailwind CSS exclusively via `src/config/tailwind.config.js`.
- **RLS-first backend security:** `wardrobein-ai` never uses a Supabase `service_role` key—every database call forwards the caller's Bearer JWT so PostgreSQL RLS policies remain enforced.

### Running Tests & Checks

**Backend unit tests (`wardrobein-ai`):**

```bash
cd wardrobein-ai
# Windows PowerShell: .\.venv\Scripts\python.exe -m unittest discover -s tests -v
python -m unittest discover -s tests -v
```

**Verify frontend ES module syntax (Node.js):**

```bash
npm run env
node -e "
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const walk = (d, o = []) => (fs.readdirSync(d, { withFileTypes: true }).forEach(e => {
  const p = path.join(d, e.name); e.isDirectory() ? walk(p, o) : p.endsWith('.js') && !p.endsWith('tailwind.config.js') && o.push(p);
}), o);
walk('src').forEach(f => execFileSync(process.execPath, ['--input-type=module', '--check'], { input: fs.readFileSync(f, 'utf8') }));
console.log('All ES modules valid.');
"
```

**Run `wardrobein-ai` with Docker:**

```bash
cd wardrobein-ai
docker build -t wardrobein-ai .
docker run --rm -p 8000:8000 --env-file ../.env wardrobein-ai
```
