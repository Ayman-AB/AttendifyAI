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

## Before Deploying

Before deploying AttendifyAI to production, ensure the following requirements and hardening steps are completed:

1. **Set `FLASK_DEBUG=false`**: Setting `FLASK_DEBUG=false` disables debug mode, activates secure cookie attributes, and enforces strict validation of security credentials on backend startup.
2. **Set a Strong `JWT_SECRET`**: Replace development JWT keys with a cryptographically secure random string (e.g., generated with `python -c "import secrets; print(secrets.token_hex(32))"`). Non-debug runs will refuse default development keys.
3. **Set Strong `ADMIN_PASSWORD` and Database Passwords**: Set a strong `ADMIN_PASSWORD` (non-debug runs refuse default passwords such as `admin123`, `adminpassword123`, or `change-me-dev-only`), as well as strong `MYSQL_PASSWORD` and `MYSQL_ROOT_PASSWORD`.
4. **Do Not Expose MySQL Port 3306**: In `docker-compose.yml`, MySQL is bound strictly to `127.0.0.1:3306:3306` (loopback only) to prevent public network access. In production, remove host port mapping entirely so the database is only accessible over the internal Docker network (`attendify_network`).
5. **Login Rate Limiting**: `/api/auth/login` uses in-app rate limiting (in-memory per `(email, client IP)` per backend worker). When deploying behind a reverse proxy (Nginx, Caddy, Cloudflare) or across multiple workers, also configure proxy rate limiting and trusted client IP forwarding so limits remain consistent and do not apply to a single shared proxy IP.
6. **Frontend Production Build (`Dockerfile.prod`)**:
   - The production frontend build (`frontend/Dockerfile.prod`) executes `npm ci`, `npm run build`, and `npm start`.
   - The production build requires TypeScript compilation checks (`npx tsc --noEmit`) to pass.
   - The production build requires outbound network access during image compilation to download Google Fonts via `next/font/google` (Inter font configured in `src/app/layout.tsx`).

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
