<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/masthead-dark.svg">
    <img src="docs/assets/masthead-light.svg" width="100%" alt="AttendifyAI · Academic Portal">
  </picture>
</h1>

<p align="center">Class attendance from a group photo or a live webcam, with a reviewable record for every student.</p>

<p align="center">
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-171717?logo=nextdotjs">
  <img alt="FastAPI on Python 3.11" src="https://img.shields.io/badge/FastAPI-Python_3.11-007D70?logo=fastapi&amp;logoColor=white">
  <img alt="MySQL 8" src="https://img.shields.io/badge/MySQL-8-236185?logo=mysql&amp;logoColor=white">
  <img alt="Docker Compose" src="https://img.shields.io/badge/Docker-Compose-1859A9?logo=docker&amp;logoColor=white">
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> &nbsp;·&nbsp;
  <a href="#walk-through-a-session">Walk through a session</a> &nbsp;·&nbsp;
  <a href="#architecture">Architecture</a> &nbsp;·&nbsp;
  <a href="#development">Development</a>
</p>

![AttendifyAI landing page showing the facial verification pipeline and the capture, matching and attendance-record stages](docs/assets/portal-preview.png)

## Quick start

You need **Git** and **Docker Compose**. On Windows or macOS, start Docker Desktop first.

```sh
git clone https://github.com/Ayman-AB/AttendifyAI.git
cd AttendifyAI
```

Copy [.env.example](.env.example) to `.env` in the repository root. Use `Copy-Item .env.example .env` in PowerShell or `cp .env.example .env` in a Unix shell. Set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `JWT_SECRET` and the two MySQL passwords before starting. Keep `MYSQL_DATABASE=student_attendance` to match the initialization script.

```sh
docker compose up -d --build
docker compose ps
```

**[Open the local portal](http://localhost:3000/login)** and sign in with the administrator account configured for your installation.

> [!NOTE]
> The first build downloads the InsightFace model into the backend image. If the portal opens before recognition is ready, check [API health](http://localhost:5000/api/health) and run `docker compose logs --tail=100 backend`.

## Walk through a session

| In the portal | What to try | What you should see |
| :--- | :--- | :--- |
| **Administrator** | Create a class, assign its professor and enroll a demo student with a reference photo. | The class and its roster appear under **My classes** for that professor. |
| **Professor** | Select **Start guided attendance**. Choose the class and course, then take a group photo or use individual check-in. | The attendance sheet shows the results for the class. The professor can review and correct a status. |
| **Student** | Open attendance history. Select a missed session and submit a justification. | The request appears in the administrator’s review queue. The student can follow its status and read the response. |

> [!TIP]
> **Try the missed-session case.** Start a second individual check-in session for the same demo class and finish it without scanning the student. Review the absence, approve the student's justification and open their dashboard again. The second session is now excused; the first session retains its own result.

## Architecture

```mermaid
flowchart LR
    A["Browser · camera or photo"] --> B["Next.js portal"]
    B -->|"/api requests"| C["FastAPI · role checks"]
    C --> D["InsightFace · ONNX Runtime"]
    D -->|"Face matches"| C
    C --> E[("MySQL 8")]
    C --> F["Supporting documents"]
```

Face matching runs on the backend CPU. The class roster determines who is expected, and the session ties each attendance decision to a course and date. Authentication uses bcrypt for passwords and a JWT in an HTTP-only cookie.

| Code | Responsibility |
| :--- | :--- |
| [Frontend routes](frontend/src/app) and [views](frontend/src/views) | Next.js App Router pages and the administrator, professor and student interfaces |
| [Frontend API client](frontend/src/services/api.ts) | Requests, user-facing messages and English catalog labels |
| [Backend routes](backend/routes) | Authentication, class assignments, check-in, session history and justifications |
| [Database schema](base.sql) and [Compose configuration](docker-compose.yml) | MySQL initialization, service networking, health checks and persistent volumes |

## Development

| Task | Command |
| :--- | :--- |
| Check frontend types | `cd frontend` then `npx tsc --noEmit` |
| Build the frontend | `cd frontend` then `npm run build` |
| Run backend tests | In a Python environment with the backend and test dependencies installed, run `cd backend` then `python -m pytest tests -q`. |
| Stop or resume the local stack | `docker compose down` to stop; `docker compose up -d` to resume with the existing named volumes. |

<details>
<summary><strong>Hosting a demo</strong></summary>

Deploy all three services on a Docker-capable Linux host. Use the [production frontend Dockerfile](frontend/Dockerfile.prod), configure the frontend API destination for that environment and omit development bind mounts. Set fresh secrets, `FLASK_DEBUG=false` and the public `FRONTEND_ORIGIN`. Publish the portal through an HTTPS reverse proxy and keep the API and MySQL on the private network.

Use fictional records and dedicated demo accounts. Remote webcam access requires HTTPS and the visitor's camera permission. [Browser camera requirements](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia#privacy_and_security)

</details>

## License

Project code is licensed under MIT. The pretrained recognition model has separate [InsightFace usage terms](https://github.com/deepinsight/insightface#license).
