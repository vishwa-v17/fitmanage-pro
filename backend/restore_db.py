"""
Evolution Gym & Fitness Pro — Safe Database Restoration Utility
"""
import os
import sys
import shutil
import subprocess
from urllib.parse import urlparse

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from backend.app.config import settings

def restore_database(backup_file_path: str):
    if not os.path.exists(backup_file_path):
        print(f"[!] Error: Backup file not found at {backup_file_path}")
        return False

    db_url = settings.normalized_database_url
    print(f"[*] Restoring database from: {backup_file_path}")

    if db_url.startswith("sqlite"):
        db_path = db_url.replace("sqlite:///", "")
        if not os.path.isabs(db_path):
            db_path = os.path.abspath(db_path)
            
        shutil.copy2(backup_file_path, db_path)
        print(f"[✓] SQLite database restored successfully to: {db_path}")
        return True

    elif db_url.startswith("postgresql"):
        parsed = urlparse(db_url)
        env = os.environ.copy()
        if parsed.password:
            env["PGPASSWORD"] = parsed.password

        cmd = [
            "pg_restore",
            "-h", parsed.hostname or "localhost",
            "-p", str(parsed.port or 5432),
            "-U", parsed.username or "postgres",
            "-d", parsed.path.lstrip("/"),
            "--clean",
            backup_file_path
        ]
        
        try:
            subprocess.run(cmd, env=env, check=True)
            print(f"[✓] PostgreSQL database restored successfully.")
            return True
        except Exception as e:
            print(f"[!] Restoration failed: {e}")
            return False

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python restore_db.py <path_to_backup_file>")
        sys.exit(1)
    restore_database(sys.argv[1])

