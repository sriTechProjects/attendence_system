import os
import sys
import subprocess
import uvicorn

# Project root directory
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Ensure correct working directory
os.chdir(BASE_DIR)

# Add backend folder to Python path
sys.path.append(os.path.join(BASE_DIR, "backend"))


def seed_database():
    """
    Seed database only if it does not exist.
    """
    db_path = os.path.join(BASE_DIR, "backend", "attendance.db")

    if not os.path.exists(db_path):
        print("Database not found. Seeding initial data...")

        result = subprocess.run(
            [sys.executable, "backend/seed.py"],
            capture_output=True,
            text=True
        )

        if result.returncode != 0:
            print("Database seeding failed!")
            print(result.stderr)
            sys.exit(1)

        print("Database seeded successfully.")


if __name__ == "__main__":
    print("=" * 60)
    print("Student Attendance Analytics System (S.A.A.S)")
    print("Starting FastAPI backend server...")
    print("=" * 60)

    # Seed DB if needed
    seed_database()

    # Start FastAPI server
    uvicorn.run(
        "backend.main:app",
        host="127.0.0.1",   # Local only (Nginx will proxy requests)
        port=8000,
        reload=False
    )