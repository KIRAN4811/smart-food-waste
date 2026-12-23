<<<<<<< HEAD
# Smart Food Waste Management System

A full-stack web application for college canteens, hostels, restaurants, and food retailers to manage food preparation, sales, inventory, and food waste using historical records.

> **Important:** No Machine Learning, Deep Learning, AI, chatbots, or prediction models are included in this project.

## Phase 1 Status

- [x] **Phase 1:** Project Setup and Environment Configuration
- [ ] **Phase 2:** Database setup (SQLite + SQLAlchemy tables) — *not started yet*
- [ ] **Phase 3:** FastAPI REST APIs
- [ ] **Phase 4:** React dashboard pages & charts
- [ ] **Phase 5:** Frontend-to-backend integration
- [ ] **Phase 6:** Testing, debugging, and final polish

## Folder Structure

```text
smart-food-waste/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── layouts/
│   │   ├── charts/
│   │   ├── services/
│   │   ├── hooks/
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   ├── index.css
│   │   └── vite-env.d.ts
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── backend/
│   ├── app/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── __init__.py
│   │   └── main.py
│   ├── database/          (empty — reserved for Phase 2 SQLite DB)
│   ├── .venv/             (Python virtual environment, ignored by Git)
│   └── requirements.txt
├── .gitignore
└── README.md
```

## Installed Dependencies

### Frontend (`frontend/package.json`)
- **React** & **React DOM** — UI library
- **Vite** — fast development server and build tool
- **TypeScript** — adds type checking to JavaScript
- **Tailwind CSS** (`@tailwindcss/vite`) — utility-first styling
- **React Router** (`react-router-dom`) — page navigation
- **Axios** — HTTP client to talk to the FastAPI backend
- **Recharts** — charts library (ready for Phase 4)
- **Lucide React** — icons library

### Backend (`backend/requirements.txt`)
- **FastAPI** — Python REST API framework
- **Uvicorn** — server that runs the FastAPI app
- **SQLAlchemy** — ORM (installed now, configured in Phase 2)
- **Pydantic** — request/response data validation
- **Pandas** — CSV processing & reporting helper
- **Python Multipart** — needed for CSV file uploads

---

## Windows Setup Instructions (Beginner-Friendly)

### Prerequisites
Install these once on Windows if you don't already have them:
1. **Python 3.10+** — check with `python --version`
2. **Node.js (LTS)** — check with `node --version` and `npm --version`

### Step 1: Set Up the Backend (PowerShell)

Open PowerShell in the project folder (`smart-food-waste`):

```powershell
# 1. Move into the backend folder
cd backend

# 2. Create a private Python environment called .venv
#    (keeps project libraries separate from the rest of your PC)
python -m venv .venv

# 3. Activate the virtual environment
#    (if blocked by PowerShell policy, run using .\.venv\Scripts\python.exe directly)
.\.venv\Scripts\Activate.ps1

# 4. Install all required Python packages listed in requirements.txt
pip install -r requirements.txt
```

### Step 2: Set Up the Frontend (PowerShell)

Open a **second** PowerShell window in `smart-food-waste`:

```powershell
# 1. Move into the frontend folder
cd frontend

# 2. Download and install all JavaScript packages listed in package.json
npm install
```

### Step 3: Run Both Development Servers

**Terminal 1 — Start Backend (FastAPI):**
```powershell
cd "smart-food-waste\backend"
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload
```
What each part means:
- `uvicorn.exe` — starts the web server.
- `app.main:app` — runs the `app` object inside `app/main.py`.
- `--host 127.0.0.1 --port 8000` — runs locally on port `8000`.
- `--reload` — automatically restarts when you save code edits.

Backend URLs:
- Root: http://127.0.0.1:8000
- Health check: http://127.0.0.1:8000/api/health
- Interactive Swagger docs: http://127.0.0.1:8000/docs

**Terminal 2 — Start Frontend (React + Vite):**
```powershell
cd "smart-food-waste\frontend"
npm run dev
```
What this means:
- `npm run dev` — starts the Vite dev server with instant browser updates when you edit code.
- Any request starting with `/api` is automatically forwarded (proxied) to `http://127.0.0.1:8000`.

Frontend URL:
- App: http://localhost:5173
=======
# smart-food-waste
>>>>>>> 2b3ee99d58bef4eff7df112c4dfebc01f84ee7a7
