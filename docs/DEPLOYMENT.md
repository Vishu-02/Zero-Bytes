# DocuProof — Production Deployment Guide

This guide covers deploying **DocuProof (Zero-Bytes)** so all team members and external users can access the shared platform online:

- **Frontend:** Vercel (`Next.js 16` App Router, Root Directory = `frontend`)
- **Backend:** Docker-compatible Python host such as **Render**, **Railway**, or **Fly.io** (`FastAPI` + `Uvicorn` + `Tesseract OCR` + `OpenCV` + `PyMuPDF`)
- **Database & Storage & Auth:** **Supabase** (PostgreSQL + Private Storage Bucket + Supabase Auth)

> **Why Backend Cannot Run on Vercel Serverless:**  
> DocuProof's verification pipeline requires system binaries (`tesseract-ocr` + `leptonica`, `libgl1`) and large native libraries (`opencv-python`, `PyMuPDF`). These exceed Vercel serverless function size limits and lack system-level `apt` binaries. Deploy `backend/` using [backend/Dockerfile](file:///Users/viveksantoshkumarsingaraddi/Desktop/ZeroBytes/backend/Dockerfile) on a container host.

---

## 1. Supabase Setup (Database, Auth & Private Storage)

1. **PostgreSQL Connection String (`DATABASE_URL`):**
   - In Supabase Dashboard → **Connect** → **Session Pooler** (IPv4-compatible, port `5432`):
     ```env
     DATABASE_URL=postgresql+psycopg://postgres.<PROJECT_REF>:<PASSWORD>@aws-0-<REGION>.pooler.supabase.com:5432/postgres?sslmode=require
     ```
   - *(Avoid the IPv6-only `db.<PROJECT_REF>.supabase.co` direct host on IPv4 hosting providers.)*

2. **Apply Database Migrations:**
   ```bash
   cd backend
   .venv/bin/alembic upgrade head
   ```

3. **Private Storage Bucket:**
   - Ensure bucket `docuproof-certificates` exists in **Supabase Storage** with **Public = OFF (Private)**.
   - Never make certificate storage public.

4. **Provision First Authorised Issuer Account:**
   ```bash
   cd backend
   .venv/bin/python scripts/create_issuer.py \
     --email admin@institution.edu \
     --password "<STRONG_PASSWORD>" \
     --full-name "Institution Admin" \
     --institution-id demo-university \
     --institution-name "Zero-Bytes Institute of Technology"
   ```

---

## 2. Backend Deployment (Recommended: Render or Railway)

1. Connect GitHub repository `viveksingaraddi/Zero-Bytes`.
2. Set **Root Directory** to `backend` and **Runtime** to **Docker** (uses `backend/Dockerfile`).
3. Configure **Health Check Path:** `/api/v1/health`.
4. Set Backend Environment Variables:
   - `APP_ENV=production` (disables `/docs`, `/redoc`, `/openapi.json`)
   - `CORS_ORIGINS=https://<your-vercel-app>.vercel.app`
   - `DATABASE_URL=<Supabase Session Pooler URL with ?sslmode=require>`
   - `SUPABASE_URL=https://<PROJECT_REF>.supabase.co`
   - `SUPABASE_SERVICE_ROLE_KEY=<SUPABASE_SERVICE_ROLE_KEY>` (never expose to frontend)
   - `STORAGE_BUCKET=docuproof-certificates`
   - `MAX_UPLOAD_BYTES=10485760`
   - `ISSUER_ID=demo-university`
   - `ACTIVE_KEY_ID=issuer-ed25519-2026-v1`
   - `ED25519_PRIVATE_KEY_PATH=/etc/secrets/issuer_private.pem` (mount via host secret file)
   - `ED25519_PUBLIC_KEYS_DIR=/etc/secrets/public`

---

## 3. Frontend Deployment (Vercel)

1. Log in to **Vercel** → **Add New Project** → Import `viveksingaraddi/Zero-Bytes` from GitHub.
2. In **Project Settings → Build & Deployment**:
   - **Framework Preset:** Next.js (auto-detected)
   - **Root Directory:** `frontend`
   - **Build Command:** `npm run build`
   - **Install Command:** `npm install`
3. Set Frontend Environment Variables in Vercel:
   - `NEXT_PUBLIC_API_BASE_URL=https://<your-backend-domain>/api/v1`
   - `NEXT_PUBLIC_SITE_URL=https://<your-vercel-app>.vercel.app`
4. Deploy. Verify `/`, `/login`, `/console`, `/console/issue`, `/console/verify`, `/console/history`, and `/console/settings`.
