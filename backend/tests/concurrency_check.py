import os
import sys

# Ensure backend root is in sys.path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import asyncio
from collections import Counter
import httpx
from httpx import ASGITransport

from app import app
from config import get_settings
from models.database import db
from models.user import ensure_admin, get_by_email
from core.security import hash_password

settings = get_settings()


async def run_batch(client: httpx.AsyncClient, count: int):
    tasks = [client.get("/api/auth/me") for _ in range(count)]
    responses = await asyncio.gather(*tasks, return_exceptions=True)
    codes = []
    for r in responses:
        if isinstance(r, Exception):
            codes.append(type(r).__name__)
        else:
            codes.append(r.status_code)
    return Counter(codes)


async def main():
    admin_email = settings.admin_email or "admin@attendify.local"
    admin_password = settings.admin_password or "adminpassword123"

    # Ensure admin user exists and password matches
    db.connect()
    ensure_admin(admin_email, admin_password)
    user = get_by_email(admin_email)
    if user:
        db.execute_query(
            "UPDATE users SET password_hash = %s WHERE email = %s",
            (hash_password(admin_password), admin_email),
        )

    transport = ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        login_res = await client.post(
            "/api/auth/login",
            json={"email": admin_email, "password": admin_password},
        )
        if login_res.status_code != 200:
            print(f"❌ Failed to log in as admin: {login_res.status_code} {login_res.text}")
            return

        print(f"✅ Logged in successfully as {admin_email}. Running concurrency checks...\n")

        for n in [10, 40, 80]:
            hist = await run_batch(client, n)
            print(f"Concurrent requests: {n:2d} -> Status histogram: {dict(hist)}")


if __name__ == "__main__":
    asyncio.run(main())
