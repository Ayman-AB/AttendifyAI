from typing import Optional, Dict, Any
from models.database import db
from core.security import hash_password

def get_by_email(email: str) -> Optional[Dict[str, Any]]:
    """Retrieve a user by their email address."""
    query = "SELECT * FROM users WHERE email = %s"
    return db.fetch_one(query, (email,))

def get_by_id(user_id: int) -> Optional[Dict[str, Any]]:
    """Retrieve a user by their ID."""
    query = "SELECT * FROM users WHERE user_id = %s"
    return db.fetch_one(query, (user_id,))

def create(email: str, full_name: str, password: str, role: str) -> int:
    """Create a new user and return the inserted user_id."""
    password_hash = hash_password(password)
    query = """
        INSERT INTO users (email, full_name, password_hash, role)
        VALUES (%s, %s, %s, %s)
    """
    return db.execute_query(query, (email, full_name, password_hash, role))

def update_password(user_id: int, new_password: str) -> bool:
    """Update a user's password."""
    password_hash = hash_password(new_password)
    query = "UPDATE users SET password_hash = %s WHERE user_id = %s"
    db.execute_query(query, (password_hash, user_id))
    return True

def ensure_admin(email: str, password: str) -> None:
    """Create an initial admin user only if no admin exists in the database."""
    admin = db.fetch_one("SELECT user_id FROM users WHERE role = 'admin' LIMIT 1")
    if admin:
        return
    create(email=email, full_name="Admin", password=password, role="admin")
    print(f"✅ Compte administrateur initial créé: {email}")

def ensure_demo_professor() -> None:
    """Create a demo professor account (prof@attendify.com / prof123) only during debug mode."""
    existing = get_by_email("prof@attendify.com")
    if existing:
        print("⚠️ [DEBUG WARNING] Demo professor account exists: prof@attendify.com. Do not use in production!")
        return
    print("⚠️ [DEBUG WARNING] FLASK_DEBUG=true: Seeding demo professor account (prof@attendify.com / prof123). Do not use in production!")
    user_id = create(
        email="prof@attendify.com",
        full_name="Dr. Yassir Rachid",
        password="prof123",
        role="professor"
    )
    db.execute_query(
        """
        INSERT INTO professors (user_id, professor_name, department, subject)
        VALUES (%s, %s, %s, %s)
        ON DUPLICATE KEY UPDATE professor_name = VALUES(professor_name)
        """,
        (user_id, "Dr. Yassir Rachid", "Informatique", "Intelligence Artificielle")
    )
    print("✅ Compte professeur de démo initialisé (prof@attendify.com / prof123)")
