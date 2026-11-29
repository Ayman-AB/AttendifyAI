<p align="center"><img src="frontend/public/attendifyai-logo.png" width="440" alt="AttendifyAI Academic Portal"></p>

# AttendifyAI

AttendifyAI is a university attendance portal built around a class roster. A professor can take attendance from a group photo or check students in individually with a webcam. Students can then review their own records and submit an explanation for a missed class.

## What each user can do

| Role | Workflow |
| --- | --- |
| Administrator | Create classes, enroll students, assign professors, review attendance sheets and approve or reject absence justifications. |
| Professor | Open **My classes**, select a class, take attendance, review the results and correct a student's status when needed. |
| Student | Check attendance by course and date, submit an absence justification with an optional attachment and read the decision. |

## Run locally with Docker

Install Git and Docker with the Compose plugin. On Windows or macOS, start Docker Desktop before running these commands.

```sh
git clone https://github.com/Ayman-AB/AttendifyAI.git
cd AttendifyAI
```

On the first setup, create a root `.env` from [.env.example](.env.example). In PowerShell, run `Copy-Item .env.example .env`. On Linux or macOS, run `cp .env.example .env`. Set your admin email and password, database passwords and a random `JWT_SECRET`. Keep the default database name, `student_attendance`, to match [base.sql](base.sql).

```sh
docker compose up -d --build
docker compose ps
```

Open the [local portal](http://localhost:3000/login) and sign in with the admin account configured for your installation. The first build downloads the face recognition model and can take several minutes. To check readiness, open the [API health endpoint](http://localhost:5000/api/health) or run `docker compose logs --tail=100 backend`.

## Try a complete attendance session

1. **Prepare a demo class.** As an administrator, create a class, assign a professor and enroll a test student with a reference photo suitable for the demo.
2. **Take attendance.** As the assigned professor, choose **Start guided attendance**, enter the course and select the class. Use a group photo or start individual check-in. In individual mode, finish the session to record absences for students who did not check in.
3. **Read the result.** Open the attendance sheet or **My classes**. Sign in as the student to see the same session from their perspective.
4. **Try an absence appeal.** For a session the test student missed, submit a justification from their account. Review it as an administrator, then return to the student portal to see the decision.

## How it fits together

| Service | Implementation | Local access |
| --- | --- | --- |
| Web portal | Next.js App Router, React, TypeScript and Tailwind CSS | Port 3000 |
| API and recognition | FastAPI, InsightFace, ONNX Runtime and OpenCV on CPU | Port 5000 |
| Database | MySQL 8 for users, assignments, sessions and attendance records | Port 3306 on loopback |

The browser calls the API through the frontend. The backend verifies the user's role, processes attendance and persists results in MySQL. Authentication uses bcrypt and a JWT in an HTTP-only cookie.

Docker keeps the database and uploaded attachments in named volumes. Run `docker compose down` to stop the stack while retaining those volumes. To start it again, run `docker compose up -d`.

## Sharing a live demo

A public demo needs a running frontend, API and database. A Linux virtual machine with Docker Compose is a straightforward fit for these three services. Use a dedicated demo database and accounts with fictional records. Keep administrator credentials private.

For deployment, use the [production frontend Dockerfile](frontend/Dockerfile.prod), remove development source bind mounts and configure the frontend's API routing for the deployed backend. Set `FLASK_DEBUG=false`, supply fresh secrets and set `FRONTEND_ORIGIN` to your public HTTPS origin. Put the app behind an HTTPS reverse proxy and keep MySQL and the backend on the private Docker network. Browsers require a secure context for webcam access outside localhost. [Browser camera requirements](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia#privacy_and_security)

## License

Project code: MIT. The pretrained face recognition model has its own upstream usage terms. [InsightFace licensing](https://github.com/deepinsight/insightface#license)
