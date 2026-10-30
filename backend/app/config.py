import os
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    PROJECT_NAME: str = "FitManage Pro"
    VERSION: str = "1.0.0"
    API_V1_PREFIX: str = "/api"
    
    # Database URL: Supports PostgreSQL (production) and fallback SQLite (local dev)
    # If using Render PostgreSQL, DATABASE_URL will be provided as postgres://...
    DATABASE_URL: str = "sqlite:///./fitmanage.db"
    
    # Security
    SECRET_KEY: str = "fitmanage_pro_super_secure_production_secret_key_change_me_9876543210"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 # 24 hours
    
    # CORS
    FRONTEND_URL: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000"
    
    # Object Storage (S3-compatible: AWS S3, Cloudflare R2, MinIO, Backblaze B2, Render Disk)
    PHOTO_STORAGE_ENDPOINT: str = ""
    PHOTO_STORAGE_BUCKET: str = ""
    PHOTO_STORAGE_ACCESS_KEY: str = ""
    PHOTO_STORAGE_SECRET_KEY: str = ""
    PHOTO_STORAGE_REGION: str = "us-east-1"
    
    # Local fallback uploads directory
    UPLOAD_DIR: str = "uploads/photos"
    
    # Timezone
    TIMEZONE: str = "Asia/Kolkata"
    
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )
    
    @property
    def cors_origins(self) -> List[str]:
        origins = [orig.strip() for orig in self.FRONTEND_URL.split(",") if orig.strip()]
        # Allow default local hosts for smooth development
        for dev_host in ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000"]:
            if dev_host not in origins:
                origins.append(dev_host)
        return origins
    
    @property
    def normalized_database_url(self) -> str:
        url = self.DATABASE_URL
        if url.startswith("postgres://"):
            url = url.replace("postgres://", "postgresql://", 1)
        return url

settings = Settings()

