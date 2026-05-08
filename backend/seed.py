import random
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from database import SessionLocal, engine, Base
from models import User, Attendance
import auth

Base.metadata.create_all(bind=engine)

def seed_data():
    db = SessionLocal()
    
    if db.query(User).count() > 0:
        print("Database already has users. Clearing existing data...")
        db.query(Attendance).delete()
        db.query(User).delete()
        db.commit()

    print("Seeding database...")
    
    admin = User(name="Admin System", email="admin@test.com", hashed_password=auth.get_password_hash("password"), role="admin")
    db.add(admin)

    teachers = [
        User(name="Dr. Alice Smith", email="alice@test.com", hashed_password=auth.get_password_hash("password"), role="teacher"),
        User(name="Prof. Bob Jones", email="bob@test.com", hashed_password=auth.get_password_hash("password"), role="teacher")
    ]
    db.add_all(teachers)

    students_data = [
        ("Liam Patel", "liam@test.com"), ("Emma Garcia", "emma@test.com"), ("Noah Williams", "noah@test.com"),
        ("Olivia Chen", "olivia@test.com"), ("William Davis", "william@test.com"), ("Ava Martinez", "ava@test.com"),
        ("James Taylor", "james@test.com"), ("Isabella Thomas", "isabella@test.com"), ("Benjamin Moore", "benjamin@test.com"),
        ("Mia Jackson", "mia@test.com"), ("Elijah White", "elijah@test.com"), ("Charlotte Harris", "charlotte@test.com"),
        ("Lucas Martin", "lucas@test.com"), ("Amelia Thompson", "amelia@test.com"), ("Henry Garcia", "henry@test.com"),
    ]
    
    for name, email in students_data:
        student = User(name=name, email=email, hashed_password=auth.get_password_hash("password"), role="student")
        db.add(student)
        
    db.commit()
    
    student_records = db.query(User).filter(User.role == "student").all()
    
    subjects = ["Computer Science", "Mathematics", "Physics", "Chemistry"]
    statuses = ["present", "present", "present", "present", "present", "absent", "late"]
    
    today = datetime.utcnow()
    
    attendance_records = []
    for student in student_records:
        for day in range(30):
            record_date = today - timedelta(days=day)
            if record_date.weekday() >= 5:
                continue
                
            for subject in subjects:
                status = random.choice(statuses)
                attendance = Attendance(
                    student_id=student.id,
                    subject=subject,
                    date=record_date,
                    status=status
                )
                attendance_records.append(attendance)
                
    db.bulk_save_objects(attendance_records)
    db.commit()
    print(f"Seeding complete! Added {len(attendance_records)} attendance records.")
    db.close()

if __name__ == "__main__":
    seed_data()
