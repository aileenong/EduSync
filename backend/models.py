from sqlalchemy import Column, Integer, String, Boolean, ForeignKey, Text, Float, Date, DateTime, UniqueConstraint
from sqlalchemy.orm import relationship, backref, object_session
from .database import Base
from .tenancy import CentreScoped
import datetime


# ── Centres, branches and who belongs where ───────────────

class Centre(Base):
    """A tuition centre (company). All centre-owned data carries its id."""
    __tablename__ = "centres"
    id             = Column(Integer, primary_key=True, index=True)
    name           = Column(String(150), nullable=False)
    address        = Column(String(300), nullable=True)
    email          = Column(String(150), nullable=True)
    phone          = Column(String(30), nullable=True)
    uen            = Column(String(30), nullable=True)      # business registration no.
    paynow_id      = Column(String(50), nullable=True)      # PayNow UEN / mobile shown on invoices
    logo_url       = Column(String(300), nullable=True)
    is_active      = Column(Boolean, default=True, nullable=False)
    created_at     = Column(DateTime, default=datetime.datetime.utcnow)

    branches = relationship("Branch", back_populates="centre", order_by="Branch.id")


class Branch(CentreScoped, Base):
    """A location of a centre (e.g. Tampines, Jurong). Rooms and classes belong to one."""
    __tablename__ = "branches"
    id        = Column(Integer, primary_key=True, index=True)
    name      = Column(String(100), nullable=False)
    address   = Column(String(300), nullable=True)
    phone     = Column(String(30), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)

    centre = relationship("Centre", back_populates="branches")


class Membership(CentreScoped, Base):
    """A user's role at one centre. One login can belong to several centres."""
    __tablename__ = "memberships"
    __table_args__ = (UniqueConstraint("user_id", "centre_id", name="uq_memberships_user_centre"),)
    id         = Column(Integer, primary_key=True, index=True)
    user_id    = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    role       = Column(String(20), nullable=False)          # admin | tutor | parent | student
    is_active  = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    user   = relationship("User", back_populates="memberships")
    centre = relationship("Centre")


class User(Base):
    __tablename__ = "users"
    id              = Column(Integer, primary_key=True, index=True)
    email           = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    full_name       = Column(String(100))
    is_active       = Column(Boolean, default=True)        # False = locked out of every centre
    is_superadmin   = Column(Boolean, default=False, nullable=False)
    created_at      = Column(DateTime, default=datetime.datetime.utcnow)

    memberships    = relationship("Membership", back_populates="user")
    # Profiles are per centre; inside a request these load only the active centre's row.
    tutor_profiles   = relationship("Tutor",   back_populates="user")
    student_profiles = relationship("Student", back_populates="user")
    parent_profiles  = relationship("Parent",  back_populates="user")

    @property
    def tutor_profile(self):
        return self.tutor_profiles[0] if self.tutor_profiles else None

    @property
    def student_profile(self):
        return self.student_profiles[0] if self.student_profiles else None

    @property
    def parent_profile(self):
        return self.parent_profiles[0] if self.parent_profiles else None

    @property
    def role(self):
        """Role at the active centre (set on login; otherwise looked up)."""
        if "_role" not in self.__dict__:
            db = object_session(self)
            cid = db.info.get("centre_id") if db else None
            m = None
            if db is not None and cid is not None:
                m = db.query(Membership).filter(Membership.user_id == self.id).first()
            self.__dict__["_role"] = m.role if m else None
        return self.__dict__["_role"]

    @role.setter
    def role(self, value):
        self.__dict__["_role"] = value

class Tutor(CentreScoped, Base):
    __tablename__ = "tutors"
    __table_args__ = (UniqueConstraint("user_id", "centre_id", name="uq_tutors_user_centre"),
                      UniqueConstraint("centre_id", "admission_no", name="uq_tutors_centre_admission"))
    id             = Column(Integer, primary_key=True, index=True)
    user_id        = Column(Integer, ForeignKey("users.id"))
    admission_no   = Column(String(20))
    phone          = Column(String(20), nullable=True)
    subjects       = Column(String(200))
    qualifications = Column(Text, nullable=True)
    bio            = Column(Text, nullable=True)

    user           = relationship("User",         back_populates="tutor_profiles")
    classes        = relationship("Class",         back_populates="tutor")
    tutor_subjects = relationship("TutorSubject",  back_populates="tutor")


class Student(CentreScoped, Base):
    __tablename__ = "students"
    __table_args__ = (UniqueConstraint("user_id", "centre_id", name="uq_students_user_centre"),
                      UniqueConstraint("centre_id", "admission_no", name="uq_students_centre_admission"))
    id            = Column(Integer, primary_key=True, index=True)
    user_id       = Column(Integer, ForeignKey("users.id"))
    admission_no  = Column(String(20))
    phone         = Column(String(20), nullable=True)
    address       = Column(Text, nullable=True)
    date_of_birth = Column(Date, nullable=True)
    level         = Column(String(50))

    user        = relationship("User",          back_populates="student_profiles")
    enrollments = relationship("Enrollment",    back_populates="student")
    fees        = relationship("Fee",           back_populates="student")
    results     = relationship("Result",        back_populates="student")
    parents     = relationship("ParentStudent", back_populates="student")


class Parent(CentreScoped, Base):
    __tablename__ = "parents"
    __table_args__ = (UniqueConstraint("user_id", "centre_id", name="uq_parents_user_centre"),)
    id      = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    phone   = Column(String(20), nullable=True)

    user     = relationship("User",          back_populates="parent_profiles")
    children = relationship("ParentStudent", back_populates="parent")


class ParentStudent(CentreScoped, Base):
    __tablename__ = "parent_students"
    id         = Column(Integer, primary_key=True, index=True)
    parent_id  = Column(Integer, ForeignKey("parents.id"))
    student_id = Column(Integer, ForeignKey("students.id"))

    parent  = relationship("Parent",  back_populates="children")
    student = relationship("Student", back_populates="parents")


class Subject(CentreScoped, Base):
    __tablename__ = "subjects"
    __table_args__ = (UniqueConstraint("centre_id", "code", name="uq_subjects_centre_code"),)
    id        = Column(Integer, primary_key=True, index=True)
    name      = Column(String(100), nullable=False)
    code      = Column(String(20), nullable=False)
    is_active = Column(Boolean, default=True)

    syllabuses     = relationship("Syllabus",     back_populates="subject")
    tutor_subjects = relationship("TutorSubject", back_populates="subject")


class Syllabus(CentreScoped, Base):
    __tablename__ = "syllabuses"
    id          = Column(Integer, primary_key=True, index=True)
    subject_id  = Column(Integer, ForeignKey("subjects.id"))
    name        = Column(String(150), nullable=False)
    level       = Column(String(50))
    year        = Column(Integer)
    description = Column(Text, nullable=True)
    is_active   = Column(Boolean, default=True)

    subject = relationship("Subject",  back_populates="syllabuses")
    topics  = relationship("Topic",    back_populates="syllabus")
    classes = relationship("Class",    back_populates="syllabus")


class Topic(CentreScoped, Base):
    __tablename__ = "topics"
    id          = Column(Integer, primary_key=True, index=True)
    syllabus_id = Column(Integer, ForeignKey("syllabuses.id"))
    name        = Column(String(150), nullable=False)
    sequence    = Column(Integer, default=1)
    description = Column(Text, nullable=True)
    is_active   = Column(Boolean, default=True)

    syllabus = relationship("Syllabus", back_populates="topics")
    results  = relationship("Result",   back_populates="topic")


class TutorSubject(CentreScoped, Base):
    __tablename__ = "tutor_subjects"
    __table_args__ = (UniqueConstraint("tutor_id", "subject_id"),)
    id         = Column(Integer, primary_key=True, index=True)
    tutor_id   = Column(Integer, ForeignKey("tutors.id"))
    subject_id = Column(Integer, ForeignKey("subjects.id"))

    tutor   = relationship("Tutor",   back_populates="tutor_subjects")
    subject = relationship("Subject", back_populates="tutor_subjects")


class Room(CentreScoped, Base):
    __tablename__ = "rooms"
    id        = Column(Integer, primary_key=True, index=True)
    branch_id = Column(Integer, ForeignKey("branches.id"), nullable=True, index=True)
    name      = Column(String(20), nullable=False)
    capacity  = Column(Integer, default=20)
    floor     = Column(String(10), nullable=True)
    notes     = Column(String(200), nullable=True)
    is_active = Column(Boolean, default=True)

    classes = relationship("Class", back_populates="room_ref")
    branch  = relationship("Branch")


class Class(CentreScoped, Base):
    __tablename__ = "classes"
    id           = Column(Integer, primary_key=True, index=True)
    branch_id    = Column(Integer, ForeignKey("branches.id"), nullable=True, index=True)
    subject      = Column(String(100), nullable=False)
    level        = Column(String(50))
    tutor_id     = Column(Integer, ForeignKey("tutors.id"))
    room_id      = Column(Integer, ForeignKey("rooms.id"), nullable=True)
    syllabus_id  = Column(Integer, ForeignKey("syllabuses.id"), nullable=True)
    day_of_week  = Column(String(10))
    start_time   = Column(String(10))
    end_time     = Column(String(10))
    max_students = Column(Integer, default=15)
    is_active    = Column(Boolean, default=True)

    tutor       = relationship("Tutor",      back_populates="classes")
    room_ref    = relationship("Room",       back_populates="classes")
    syllabus    = relationship("Syllabus",   back_populates="classes")
    schedules   = relationship("ClassSchedule", back_populates="class_",
                               cascade="all, delete-orphan")
    enrollments = relationship("Enrollment", back_populates="class_")
    results     = relationship("Result",     back_populates="class_")
    sessions    = relationship("ClassSession", back_populates="class_",
                               cascade="all, delete-orphan")
    fee_schedules = relationship("FeeSchedule", foreign_keys="FeeSchedule.class_id")

    @property
    def tutor_name(self):
        """Tutor's display name, so non-admins can see who teaches a class."""
        return self.tutor.user.full_name if self.tutor and self.tutor.user else None

class ClassSchedule(CentreScoped, Base):
    __tablename__ = "class_schedules"
    id          = Column(Integer, primary_key=True, index=True)
    class_id    = Column(Integer, ForeignKey("classes.id", ondelete="CASCADE"))
    day_of_week = Column(String(10), nullable=False)
    start_time  = Column(String(10), nullable=False)
    end_time    = Column(String(10), nullable=False)
    is_active   = Column(Boolean, default=True)

    class_ = relationship("Class", back_populates="schedules")


class Enrollment(CentreScoped, Base):
    __tablename__ = "enrollments"
    id          = Column(Integer, primary_key=True, index=True)
    student_id  = Column(Integer, ForeignKey("students.id"))
    class_id    = Column(Integer, ForeignKey("classes.id"))
    enrolled_on = Column(DateTime, default=datetime.datetime.utcnow)
    is_active   = Column(Boolean, default=True)

    student = relationship("Student", back_populates="enrollments")
    class_  = relationship("Class",   back_populates="enrollments")


# ── NEW: ClassSession ──────────────────────────────────────────────────────────

class ClassSession(CentreScoped, Base):
    """One concrete occurrence of a recurring class (e.g. Tuesday 29 Apr 2026)."""
    __tablename__ = "class_sessions"
    id           = Column(Integer, primary_key=True, index=True)
    class_id     = Column(Integer, ForeignKey("classes.id", ondelete="CASCADE"))
    session_date = Column(Date, nullable=False)
    start_time   = Column(String(10), nullable=False)
    end_time     = Column(String(10), nullable=False)
    # pending | completed | cancelled
    status       = Column(String(20), default="pending")
    notes        = Column(Text, nullable=True)
    created_at   = Column(DateTime, default=datetime.datetime.utcnow)

    class_      = relationship("Class",      back_populates="sessions")
    attendances = relationship("Attendance", back_populates="session",
                               cascade="all, delete-orphan")


# ── NEW: Attendance ───────────────────────────────────────────────────────────

class Attendance(CentreScoped, Base):
    """Per-student + tutor attendance record for one ClassSession."""
    __tablename__ = "attendances"
    __table_args__ = (
        UniqueConstraint("session_id", "student_id", name="uq_attendance_session_student"),
    )
    id             = Column(Integer, primary_key=True, index=True)
    session_id     = Column(Integer, ForeignKey("class_sessions.id", ondelete="CASCADE"))
    student_id     = Column(Integer, ForeignKey("students.id"), nullable=True)
    tutor_id       = Column(Integer, ForeignKey("tutors.id"),   nullable=True)
    # student_status: present | absent | late | medical
    student_status = Column(String(20), nullable=True)
    # tutor_status: present | absent | substitute
    tutor_status   = Column(String(20), nullable=True)
    check_in_time  = Column(String(10), nullable=True)
    notes          = Column(Text, nullable=True)
    marked_by      = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at     = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at     = Column(DateTime, default=datetime.datetime.utcnow,
                            onupdate=datetime.datetime.utcnow)

    session = relationship("ClassSession", back_populates="attendances")
    student = relationship("Student")
    tutor   = relationship("Tutor")
    marker  = relationship("User", foreign_keys=[marked_by])


# ── Existing models below (unchanged) ─────────────────────────────────────────

class Fee(CentreScoped, Base):
    __tablename__ = "fees"
    id          = Column(Integer, primary_key=True, index=True)
    student_id  = Column(Integer, ForeignKey("students.id"))
    class_id    = Column(Integer, ForeignKey("classes.id"), nullable=True)
    fee_type_id = Column(Integer, ForeignKey("fee_types.id"), nullable=True)
    amount      = Column(Float, nullable=False)
    month       = Column(String(7))
    paid        = Column(Boolean, default=False)
    paid_on     = Column(DateTime, nullable=True)
    description = Column(String(200), nullable=True)
    notes       = Column(String(200), nullable=True)
    due_date    = Column(Date, nullable=True)

    student  = relationship("Student",  back_populates="fees")
    class_   = relationship("Class",    foreign_keys=[class_id])
    fee_type = relationship("FeeType",  foreign_keys=[fee_type_id])


class Result(CentreScoped, Base):
    __tablename__ = "results"
    id         = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    class_id   = Column(Integer, ForeignKey("classes.id"))
    topic_id   = Column(Integer, ForeignKey("topics.id"), nullable=True)
    title      = Column(String(100))
    score      = Column(Float)
    max_score  = Column(Float, default=100)
    date       = Column(Date)
    remarks    = Column(Text, nullable=True)

    # Which assessment this score belongs to (title/date/max_score are kept in sync with it)
    assessment_id = Column(Integer, ForeignKey("assessments.id", ondelete="CASCADE"), nullable=True)

    student    = relationship("Student", back_populates="results")
    class_     = relationship("Class",   back_populates="results")
    topic      = relationship("Topic",   back_populates="results")
    assessment = relationship("Assessment", back_populates="results")


class Assessment(CentreScoped, Base):
    """
    One test/quiz/exam for a class (e.g. "Term 3 Algebra Test").
    Each student's score is a Result row linked to it.
    Parents and students only see results once the assessment is published.
    """
    __tablename__ = "assessments"
    id           = Column(Integer, primary_key=True, index=True)
    class_id     = Column(Integer, ForeignKey("classes.id"), nullable=False)
    topic_id     = Column(Integer, ForeignKey("topics.id"), nullable=True)
    title        = Column(String(100), nullable=False)
    date         = Column(Date, nullable=False)
    max_score    = Column(Float, default=100, nullable=False)
    is_published = Column(Boolean, default=False, nullable=False)
    published_at = Column(DateTime, nullable=True)
    created_by   = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at   = Column(DateTime, default=datetime.datetime.utcnow)

    class_  = relationship("Class", foreign_keys=[class_id])
    topic   = relationship("Topic", foreign_keys=[topic_id])
    results = relationship("Result", back_populates="assessment",
                           cascade="all, delete-orphan")

class Event(CentreScoped, Base):
    __tablename__ = "events"
    id          = Column(Integer, primary_key=True, index=True)
    branch_id   = Column(Integer, ForeignKey("branches.id"), nullable=True)   # empty = all branches
    title       = Column(String(200), nullable=False)
    event_type  = Column(String(50), nullable=False)   # exam | holiday | meeting | leave | other
    start_date  = Column(Date, nullable=False)
    end_date    = Column(Date, nullable=True)           # None = single day
    description = Column(Text, nullable=True)
    is_active   = Column(Boolean, default=True)
    created_at  = Column(DateTime, default=datetime.datetime.utcnow)
 
 
class TutorLeave(CentreScoped, Base):
    __tablename__ = "tutor_leaves"
    id              = Column(Integer, primary_key=True, index=True)
    tutor_id        = Column(Integer, ForeignKey("tutors.id"), nullable=False)
    covering_id     = Column(Integer, ForeignKey("tutors.id"), nullable=True)
    start_date      = Column(Date, nullable=False)
    end_date        = Column(Date, nullable=False)
    reason          = Column(String(200), nullable=True)
    notes           = Column(Text, nullable=True)
    status          = Column(String(20), default="approved")  # pending | approved | cancelled
    created_at      = Column(DateTime, default=datetime.datetime.utcnow)
 
    tutor    = relationship("Tutor", foreign_keys=[tutor_id],    backref="leaves")
    covering = relationship("Tutor", foreign_keys=[covering_id], backref="covering_for")


class MenuItem(Base):
    __tablename__ = "menu_items"
    id        = Column(Integer, primary_key=True, index=True)
    name      = Column(String(50), nullable=False)
    url       = Column(String(100), nullable=False)
    sequence  = Column(Integer, default=0)
    icon      = Column(String(50), nullable=True)
    is_system = Column(Boolean, default=False)
    parent_id = Column(Integer, ForeignKey("menu_items.id"), nullable=True)

    children = relationship(
        "MenuItem",
        backref=backref("parent", remote_side="MenuItem.id"),
        foreign_keys=[parent_id],
        lazy="select"
    )


class FeeTier(CentreScoped, Base):
    __tablename__ = "fee_tiers"
    __table_args__ = (UniqueConstraint("centre_id", "level_group", name="uq_fee_tiers_centre_level"),)
    id          = Column(Integer, primary_key=True, index=True)
    name        = Column(String(50), nullable=False)
    level_group = Column(String(50), nullable=False)
    monthly_fee = Column(Float, default=0)
    is_active   = Column(Boolean, default=True)


class FeeType(CentreScoped, Base):
    __tablename__ = "fee_types"
    id             = Column(Integer, primary_key=True, index=True)
    name           = Column(String(100), nullable=False)
    category       = Column(String(30), nullable=False)
    default_amount = Column(Float, default=0)
    description    = Column(Text, nullable=True)
    is_active      = Column(Boolean, default=True)


class FeeSchedule(CentreScoped, Base):
    """Fee rules attached to a class. Optional — no schedule = no charges."""
    __tablename__ = "fee_schedules"
    __table_args__ = (UniqueConstraint("class_id", "fee_type"),)
 
    id          = Column(Integer, primary_key=True, index=True)
    class_id    = Column(Integer, ForeignKey("classes.id", ondelete="CASCADE"))
    fee_type    = Column(String(30), nullable=False)   # monthly|registration|materials
    amount      = Column(Float, nullable=False)
    frequency   = Column(String(20), nullable=False)   # monthly|one_time|per_term
    description = Column(String(200), nullable=True)
    is_active   = Column(Boolean, default=True)
 
    class_ref   = relationship("Class", foreign_keys=[class_id])
 
 
class Invoice(CentreScoped, Base):
    """One invoice per student per billing period."""
    __tablename__ = "invoices"
 
    id         = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    month      = Column(String(7), nullable=False)     # "2026-05"
    total      = Column(Float, nullable=False, default=0)
    paid       = Column(Boolean, default=False)
    paid_on    = Column(DateTime, nullable=True)
    notes      = Column(String(200), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
 
    student = relationship("Student")
    items   = relationship("InvoiceItem", back_populates="invoice",
                           cascade="all, delete-orphan")
 
 
class InvoiceItem(CentreScoped, Base):
    """Line item on an invoice."""
    __tablename__ = "invoice_items"
 
    id           = Column(Integer, primary_key=True, index=True)
    invoice_id   = Column(Integer, ForeignKey("invoices.id", ondelete="CASCADE"))
    class_id     = Column(Integer, ForeignKey("classes.id"), nullable=True)
    fee_type     = Column(String(30), nullable=False)
    description  = Column(String(200), nullable=True)
    amount       = Column(Float, nullable=False)
    discount_pct = Column(Float, default=0)
    final_amount = Column(Float, nullable=False)
 
    invoice   = relationship("Invoice", back_populates="items")
    class_ref = relationship("Class", foreign_keys=[class_id])


# ── Default branch ─────────────────────────────────────────
# A room or class saved without a branch goes to the centre's first active branch,
# so single-branch centres never have to think about branches.
from sqlalchemy import event as _event
from sqlalchemy.orm import Session as _Session


@_event.listens_for(_Session, "before_flush")
def _default_branch(session, flush_context, instances):
    for obj in list(session.new):
        if isinstance(obj, (Room, Class)) and obj.branch_id is None:
            cid = obj.centre_id or session.info.get("centre_id")
            if cid is None:
                continue
            with session.no_autoflush:
                b = (session.query(Branch)
                     .execution_options(all_centres=True)
                     .filter(Branch.centre_id == cid, Branch.is_active == True)
                     .order_by(Branch.id).first())
            if b:
                obj.branch_id = b.id

