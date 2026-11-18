# AttendifyAI

AI-powered student attendance system using facial recognition.

## Quick start

Windows (cmd):
```cmd
copy .env.example .env
```

Linux/Mac:
```bash
cp .env.example .env
```

Then:
```bash
docker compose up --build
```
- Open http://localhost:3000/login
- Sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD` from your `.env`

Notes:
- The first build takes several minutes (InsightFace and the model download).
- .env must be named exactly ".env" (not ".env.txt"), with no quotes or spaces around "=".
- Dev defaults only: change JWT_SECRET and the passwords before any real deployment.
- If the repo ever goes public: rotate JWT_SECRET, the admin password and the MySQL passwords, then run docker compose down -v.

### Manual Setup

Backend:
```bash
cd backend
pip install -r requirements.txt
cp .env.example .env
# Configure .env with your MySQL credentials
python app.py
```

Frontend:
```bash
cd frontend
npm install
npm run dev
```

Database:
- Import `base.sql` into MySQL

## Tech Stack

Backend: FastAPI, InsightFace, MySQL, OpenCV
Frontend: React, TypeScript, Vite, TailwindCSS

## Environment Variables

Backend `.env` file:
```
MYSQL_HOST=localhost
MYSQL_USER=root
MYSQL_PASSWORD=
MYSQL_DATABASE=student_attendance
MYSQL_PORT=3306
FLASK_DEBUG=true
SECRET_KEY=your-secret-key
```

## License

MIT
