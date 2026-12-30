import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")


class Config:
    SECRET_KEY = os.getenv("SECRET_KEY") or os.urandom(32)
    DATABASE_PATH = Path(os.getenv("DATABASE_PATH", BASE_DIR / "database" / "speaksmart.db"))
    GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
    GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()
    MAX_CONTENT_LENGTH = 1024 * 1024
    JSON_SORT_KEYS = False
