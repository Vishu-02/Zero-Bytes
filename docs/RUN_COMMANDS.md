# DocuProof — Live Run Commands Reference

Quick-reference guide for starting, verifying, and testing the **DocuProof** frontend and backend locally.

---

## 1. Live Server URLs

| Service | URL | Notes |
|---|---|---|
| **Frontend (Next.js)** | http://localhost:3000 | Dashboard, `/issue`, `/verify`, `/verify/results`, `/history`, `/settings` |
| **Backend API (FastAPI)** | http://localhost:8000/api/v1 | Versioned REST API base |
| **Backend Health Check** | http://localhost:8000/api/v1/health | Checks API, Tesseract OCR (`5.5.1`), and Ed25519 signing key |
| **Swagger / OpenAPI Docs** | http://localhost:8000/docs | Interactive FastAPI documentation |

---

## 2. Live Run Commands (Two Terminals)

### Terminal 1 — Start Backend (FastAPI + Uvicorn)

```bash
cd backend
.venv/bin/uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

*(Or with the virtual environment activated:)*

```bash
cd backend
source .venv/bin/activate
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Terminal 2 — Start Frontend (Next.js)

```bash
cd frontend
npm run dev -- --port 3000
```

*(Production build & serve alternative:)*

```bash
cd frontend
npm run build
npm run start -- --port 3000
```

---

## 3. One-Time Environment Setup

### Prerequisites
- **Node.js** `>= 20.x` (`v24.11.1` verified) and **npm** `>= 10.x`
- **Python** `>= 3.11` (`3.14.6` verified)
- **Tesseract OCR** `>= 5.0`:
  ```bash
  brew install tesseract
  ```

### Backend Dependencies
```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install --upgrade pip
.venv/bin/pip install -r requirements.txt
```

### Frontend Dependencies & Local Env
```bash
cd frontend
cp .env.example .env.local   # Sets NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1
npm install
```

---

## 4. Health Check & Smoke Tests

### Live Health Check (`curl`)
```bash
curl --noproxy '*' http://localhost:8000/api/v1/health
```

> **Proxy note:** If your shell sets `HTTP_PROXY` / `HTTPS_PROXY`, pass `--noproxy '*'` (for `curl`) or `NO_PROXY=127.0.0.1,localhost` so local requests do not fail with `Direct IP access is not allowed`.

### Backend Test Suite (`pytest`)
```bash
cd backend
.venv/bin/pytest -q
```

### Frontend Checks
```bash
cd frontend
npm run typecheck
npm run lint
npm run build
```

---

## 5. Stop Running Servers

- If running in interactive terminals: press `Ctrl+C` in each terminal.
- If running in the background on ports `8000` / `3000`:
  ```bash
  lsof -ti :8000 -ti :3000 | xargs kill
  ```
