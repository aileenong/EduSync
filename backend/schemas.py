from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import date, datetime


# ── Auth ──────────────────────────────────────────────────

class LoginRequest(BaseModel):
    email: str
    password: str
    centre_id: Optional[int] = None      # pick a centre straight away (optional)

class CentreChoice(BaseModel):
    id: int
    name: str
    role: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    full_name: str
    centre_id: int
    centre_name: str
    centres: List[CentreChoice] = []     # every centre this login can use
    is_superadmin: bool = False

class SwitchCentreRequest(BaseModel):
    centre_id: int

class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str


# ── User ──────────────────────────────────────────────────

class UserCreate(BaseModel):
    email: str
    password: str
    full_name: str
    role: str
    level: Optional[str] = None

class UserOut(BaseModel):
    id: int
    email: str
    full_name: Optional[str]
    role: Optional[str] = None            # role at the active centre
    is_active: bool
    created_at: datetime
    class Config:
        from_attributes = True


# ── Parent invite ─────────────────────────────────────────

class ParentRegisterRequest(BaseModel):
    invite_token: str
    email: str
    password: str
    full_name: str
    phone: Optional[str] = None


# ── Student ───────────────────────────────────────────────

class StudentCreate(BaseModel):
    full_name: str
    email: str
    password: str
    level: str
    date_of_birth: Optional[date] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    send_parent_invite: bool = False
    parent_email: Optional[str] = None

class StudentUpdate(BaseModel):
    full_name: Optional[str] = None
    level: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    date_of_birth: Optional[date] = None

class StudentOut(BaseModel):
    id: int
    admission_no: Optional[str]
    level: str
    phone: Optional[str]
    address: Optional[str]
    date_of_birth: Optional[date]
    user: UserOut
    class Config:
        from_attributes = True

class StudentBulkRow(BaseModel):
    full_name: str
    email: str
    level: str
    date_of_birth: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None


# ── Tutor ─────────────────────────────────────────────────

class TutorCreate(BaseModel):
    full_name: str
    email: str
    password: str
    phone: Optional[str] = None
    qualifications: Optional[str] = None
    subject_ids: Optional[List[int]] = []

class TutorUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    qualifications: Optional[str] = None
    subject_ids: Optional[List[int]] = None

class TutorOut(BaseModel):
    id: int
    admission_no: Optional[str]
    phone: Optional[str]
    qualifications: Optional[str]
    subjects: Optional[str]
    user: UserOut
    class Config:
        from_attributes = True

class TutorBulkRow(BaseModel):
    full_name: str
    email: str
    phone: Optional[str] = None
    qualifications: Optional[str] = None
    subjects: Optional[str] = None


# ── Subject ───────────────────────────────────────────────

class SubjectCreate(BaseModel):
    name: str
    code: str

class SubjectOut(BaseModel):
    id: int
    name: str
    code: str
    is_active: bool
    class Config:
        from_attributes = True


# ── Syllabus ──────────────────────────────────────────────

class SyllabusCreate(BaseModel):
    subject_id: int
    name: str
    level: str
    year: Optional[int] = None
    description: Optional[str] = None

class SyllabusOut(BaseModel):
    id: int
    subject_id: int
    name: str
    level: str
    year: Optional[int]
    description: Optional[str]
    is_active: bool
    class Config:
        from_attributes = True


# ── Topic ─────────────────────────────────────────────────

class TopicCreate(BaseModel):
    syllabus_id: int
    name: str
    sequence: int = 1
    description: Optional[str] = None

class TopicOut(BaseModel):
    id: int
    syllabus_id: int
    name: str
    sequence: int
    description: Optional[str]
    is_active: bool
    class Config:
        from_attributes = True


# ── Room ──────────────────────────────────────────────────

class RoomCreate(BaseModel):
    name: str
    capacity: int = 20
    floor: Optional[str] = None
    notes: Optional[str] = None
    branch_id: Optional[int] = None      # empty = the centre's first branch

class RoomOut(BaseModel):
    id: int
    name: str
    capacity: int
    floor: Optional[str]
    notes: Optional[str]
    branch_id: Optional[int] = None
    is_active: bool
    class Config:
        from_attributes = True


# ── Class schedule slot ───────────────────────────────────

class ScheduleSlot(BaseModel):
    day_of_week: str
    start_time: str
    end_time: str

class ClassScheduleOut(BaseModel):
    id: int
    day_of_week: str
    start_time: str
    end_time: str
    class Config:
        from_attributes = True


# ── Class ─────────────────────────────────────────────────

class ClassCreate(BaseModel):
    subject: str
    level: str
    tutor_id: int
    room_id: Optional[int] = None
    syllabus_id: Optional[int] = None
    max_students: int = 15
    schedules: List[ScheduleSlot] = []

class ClassOut(BaseModel):
    id: int
    subject: str
    level: str
    tutor_id: int
    room_id: Optional[int]
    syllabus_id: Optional[int]
    max_students: int
    is_active: bool
    tutor_name: Optional[str] = None
    branch_id: Optional[int] = None
    schedules: List[ClassScheduleOut] = []
    class Config:
        from_attributes = True

class ClassBulkRow(BaseModel):
    subject: str
    level: str
    tutor_email: str
    room_name: Optional[str] = None
    day_of_week: str
    start_time: str
    end_time: str
    max_students: int = 15


# ── Enrollment ────────────────────────────────────────────

class EnrollmentCreate(BaseModel):
    student_id: int
    class_id: int

class EnrollmentOut(BaseModel):
    id: int
    student_id: int
    class_id: int
    enrolled_on: datetime
    is_active: bool
    class Config:
        from_attributes = True

class EnrollmentWithStudent(BaseModel):
    id: int
    student_id: int
    enrolled_on: datetime
    is_active: bool
    student: StudentOut
    class Config:
        from_attributes = True

class EnrollmentWithClass(BaseModel):
    id: int
    class_id: int
    enrolled_on: datetime
    is_active: bool
    class_: ClassOut
    class Config:
        from_attributes = True


# ── Fee ───────────────────────────────────────────────────

class FeeCreate(BaseModel):
    student_id: int
    amount: float
    month: str
    notes: Optional[str] = None

class FeeUpdate(BaseModel):
    paid: bool

class FeeOut(BaseModel):
    id: int
    student_id: int
    amount: float
    month: str
    paid: bool
    paid_on: Optional[datetime]
    notes: Optional[str]
    class Config:
        from_attributes = True


# ── Result ────────────────────────────────────────────────

class ResultCreate(BaseModel):
    student_id: int
    class_id: int
    topic_id: Optional[int] = None
    title: str
    score: float
    max_score: float = 100
    date: date
    remarks: Optional[str] = None

class ResultOut(BaseModel):
    id: int
    student_id: int
    class_id: int
    topic_id: Optional[int]
    title: str
    score: float
    max_score: float
    date: date
    remarks: Optional[str]
    class Config:
        from_attributes = True

# ── Event ─────────────────────────────────────────────────
 
class EventCreate(BaseModel):
    title: str
    event_type: str                    # exam | holiday | meeting | leave | other
    start_date: date
    end_date: Optional[date] = None
    description: Optional[str] = None
 
class EventUpdate(BaseModel):
    title: Optional[str] = None
    event_type: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    description: Optional[str] = None
 
class EventOut(BaseModel):
    id: int
    title: str
    event_type: str
    start_date: date
    end_date: Optional[date]
    description: Optional[str]
    is_active: bool
    created_at: datetime
    class Config:
        from_attributes = True
 
 
# ── TutorLeave ────────────────────────────────────────────
 
class TutorLeaveCreate(BaseModel):
    tutor_id: int
    covering_id: Optional[int] = None
    start_date: date
    end_date: date
    reason: Optional[str] = None
    notes: Optional[str] = None
    status: str = "approved"
 
class TutorLeaveUpdate(BaseModel):
    covering_id: Optional[int] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    reason: Optional[str] = None
    notes: Optional[str] = None
    status: Optional[str] = None
 
class TutorLeaveOut(BaseModel):
    id: int
    tutor_id: int
    covering_id: Optional[int]
    start_date: date
    end_date: date
    reason: Optional[str]
    notes: Optional[str]
    status: str
    created_at: datetime
    tutor_name: Optional[str] = None
    covering_name: Optional[str] = None
    class Config:
        from_attributes = True

# ── MenuItem ──────────────────────────────────────────────

class MenuItemBase(BaseModel):
    name: str
    url: str
    sequence: int = 0
    icon: Optional[str] = None
    parent_id: Optional[int] = None

class MenuItemCreate(MenuItemBase):
    pass

class MenuItem(MenuItemBase):
    id: int
    is_system: bool = False
    class Config:
        from_attributes = True


# ── ClassSession ──────────────────────────────────────────

class ClassSessionCreate(BaseModel):
    class_id: int
    session_date: date
    start_time: str
    end_time: str
    notes: Optional[str] = None

class ClassSessionOut(BaseModel):
    id: int
    class_id: int
    session_date: date
    start_time: str
    end_time: str
    status: str
    notes: Optional[str]
    created_at: datetime
    class Config:
        from_attributes = True

class ClassSessionWithClass(BaseModel):
    id: int
    class_id: int
    session_date: date
    start_time: str
    end_time: str
    status: str
    notes: Optional[str]
    class_: ClassOut
    class Config:
        from_attributes = True


# ── Attendance ────────────────────────────────────────────

class AttendanceRecord(BaseModel):
    """Single student's attendance within a bulk submission."""
    student_id: int
    student_status: str              # present | absent | late | medical
    check_in_time: Optional[str] = None
    notes: Optional[str] = None

class AttendanceSubmit(BaseModel):
    """Full attendance submission for one session."""
    tutor_status: str                # present | absent | substitute
    records: List[AttendanceRecord]

class AttendanceOut(BaseModel):
    id: int
    session_id: int
    student_id: Optional[int]
    tutor_id: Optional[int]
    student_status: Optional[str]
    tutor_status: Optional[str]
    check_in_time: Optional[str]
    notes: Optional[str]
    marked_by: Optional[int]
    created_at: datetime
    updated_at: datetime
    class Config:
        from_attributes = True

class AttendanceWithStudent(BaseModel):
    id: int
    session_id: int
    student_id: Optional[int]
    student_status: Optional[str]
    tutor_status: Optional[str]
    check_in_time: Optional[str]
    notes: Optional[str]
    student: Optional[StudentOut]
    class Config:
        from_attributes = True

# ── Attendance report helpers ─────────────────────────────

class StudentAttendanceSummary(BaseModel):
    student_id: int
    student_name: str
    admission_no: Optional[str]
    total_sessions: int
    present: int
    absent: int
    late: int
    medical: int
    attendance_rate: float           # 0.0–100.0

class ClassAttendanceSummary(BaseModel):
    class_id: int
    subject: str
    level: str
    total_sessions: int
    avg_attendance_rate: float
    students: List[StudentAttendanceSummary]
