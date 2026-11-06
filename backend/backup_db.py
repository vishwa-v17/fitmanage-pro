"""
Evolution Gym & Fitness Pro — Automated Database Backup Utility
Supports both PostgreSQL production databases and local dev databases.
"""
import os
import sys
import shutil
import subprocess
from datetime import datetime
from urllib.parse import urlparse

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from backend.app.config import settings

BACKUP_DIR = os.path.join(os.path.dirname(__file__), "backups")

def run_backup():
    os.makedirs(BACKUP_DIR, exist_ok=True)
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    db_url = settings.normalized_database_url

    print(f"[*] Starting FitManage Pro backup at {timestamp}...")
    
    if db_url.startswith("sqlite"):
        db_path = db_url.replace("sqlite:///", "")
        if not os.path.isabs(db_path):
            db_path = os.path.abspath(db_path)
            
        backup_file = os.path.join(BACKUP_DIR, f"fitmanage_sqlite_{timestamp}.db")
        if os.path.exists(db_path):
            shutil.copy2(db_path, backup_file)
            print(f"[✓] SQLite database safely backed up to: {backup_file}")
            return backup_file
        else:
            print(f"[!] Warning: Source database file not found at {db_path}")
            return None

    elif db_url.startswith("postgresql"):
        parsed = urlparse(db_url)
        backup_file = os.path.join(BACKUP_DIR, f"fitmanage_pg_{timestamp}.sql")
        
        env = os.environ.copy()
        if parsed.password:
            env["PGPASSWORD"] = parsed.password

        cmd = [
            "pg_dump",
            "-h", parsed.hostname or "localhost",
            "-p", str(parsed.port or 5432),
            "-U", parsed.username or "postgres",
            "-d", parsed.path.lstrip("/"),
            "-F", "c", # custom format
            "-f", backup_file
        ]
        
        print(f"[*] Executing pg_dump for database {parsed.path.lstrip('/')}...")
        try:
            subprocess.run(cmd, env=env, check=True)
            print(f"[✓] PostgreSQL database safely backed up to: {backup_file}")
            return backup_file
        except FileNotFoundError:
            print("[!] Error: 'pg_dump' utility not found in PATH.")
            print("For managed services (Render PostgreSQL, Neon, AWS RDS), automated backups should be enabled via the host console.")
            return None
        except Exception as e:
            print(f"[!] Backup failed: {e}")
            return None

if __name__ == "__main__":
    run_backup()

