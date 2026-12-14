# AI-Enabled Production Disruption Early Warning System

An industry-grade predictive manufacturing platform that monitors Machine Health, Production, Quality, Inventory, Maintenance, Workforce, Alerts, and Scikit-Learn AI Failure Predictions to prevent production disruptions before they occur.

## Tech Stack
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, ShadCN UI (Radix), Framer Motion, React Router, TanStack React Query, Recharts, Axios
- **Backend**: FastAPI, Python 3.13, SQLAlchemy 2.x, Pydantic v2, SQLite, PyJWT + Bcrypt Authentication
- **AI/ML Engine**: Scikit-Learn (`RandomForestClassifier`), Pandas, NumPy
- **Reporting & Deployment**: ReportLab PDF export, CSV export, Docker & Docker Compose

## Demo Credentials (RBAC)
| Role | Email | Password |
| :--- | :--- | :--- |
| Admin | `admin@factory-ews.io` | `Admin@123` |
| Manager | `manager@factory-ews.io` | `Manager@123` |
| Engineer | `engineer@factory-ews.io` | `Engineer@123` |
| Supervisor | `supervisor@factory-ews.io` | `Supervisor@123` |

## Local Development

### Backend
```bash
cd backend
.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
```
API Docs: `http://localhost:8000/docs`

### Frontend
```bash
cd frontend
npm install
npm run dev
```
App URL: `http://localhost:5173`

## Testing
```bash
cd backend
.venv\Scripts\pytest -v

cd ../frontend
npm run lint
npm run build
```

## Docker Deployment
```bash
docker compose up --build -d
```
Frontend: `http://localhost` • Backend API: `http://localhost:8000`

