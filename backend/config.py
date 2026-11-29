import os
from dotenv import load_dotenv
from pydantic_settings import BaseSettings
from pydantic import Field, field_validator, model_validator
from typing import Set, Optional
from functools import lru_cache

load_dotenv()

DEV_JWT_SECRET = "dev-jwt-secret-change-in-production"
INSECURE_JWT_SECRETS = {
    DEV_JWT_SECRET,
    "dev-only-change-me-use-a-long-random-string",
    "dev-jwt-secret-attendifyai-key-2026-very-secure",
}
INSECURE_ADMIN_PASSWORDS = {
    "admin123",
    "adminpassword123",
    "change-me-dev-only",
}

class Settings(BaseSettings):
    """Application Settings using Pydantic"""
    
    # App Settings
    app_name: str = "Student Attendance AI System"
    app_version: str = "1.0.0"
    debug: bool = Field(default=True, alias="FLASK_DEBUG")
    jwt_secret: str = Field(default=DEV_JWT_SECRET, alias="JWT_SECRET")
    jwt_expire_minutes: int = Field(default=60, alias="JWT_EXPIRE_MINUTES")
    admin_email: Optional[str] = Field(default=None, alias="ADMIN_EMAIL")
    admin_password: Optional[str] = Field(default=None, alias="ADMIN_PASSWORD")
    frontend_origin: str = Field(default="http://localhost:3000", alias="FRONTEND_ORIGIN")
    
    # MySQL Configuration
    mysql_host: str = Field(default="localhost", alias="MYSQL_HOST")
    mysql_user: str = Field(default="root", alias="MYSQL_USER")
    mysql_password: str = Field(default="", alias="MYSQL_PASSWORD")
    mysql_database: str = Field(default="student_attendance", alias="MYSQL_DATABASE")
    mysql_port: int = Field(default=3306, alias="MYSQL_PORT")
    mysql_pool_size: int = Field(default=32, alias="MYSQL_POOL_SIZE")
    
    # Upload Configuration
    max_file_size: int = 16 * 1024 * 1024  # 16MB
    allowed_extensions: Set[str] = {"jpg", "jpeg", "png", "gif", "webp"}
    
    # AI Configuration
    face_detection_model: str = "buffalo_l"
    face_similarity_threshold: float = 0.52

    @field_validator("mysql_pool_size")
    @classmethod
    def clamp_mysql_pool_size(cls, value: int) -> int:
        return max(1, min(32, value))

    @model_validator(mode="after")
    def validate_jwt_secret(self):
        if not self.debug:
            if not self.jwt_secret or self.jwt_secret in INSECURE_JWT_SECRETS:
                raise ValueError("JWT_SECRET must be set and cannot be the default development secret when debug is false")
            if self.admin_password and self.admin_password.strip() in INSECURE_ADMIN_PASSWORDS:
                raise ValueError("ADMIN_PASSWORD cannot be a default development password (admin123, adminpassword123, change-me-dev-only) when debug is false")
        return self
    
    @property
    def upload_folder(self) -> str:
        return os.path.join(os.path.dirname(__file__), 'uploads')
    
    class Config:
        env_file = ".env"
        extra = "ignore"

@lru_cache()
def get_settings() -> Settings:
    """Get cached settings instance"""
    return Settings()

# For backward compatibility
Config = get_settings()
