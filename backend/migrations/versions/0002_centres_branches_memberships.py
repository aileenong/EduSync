"""Centres, branches and per-centre roles; remove NRIC.

Revision ID: 0002
Revises: 0001

What this does to an existing database:
  * creates `centres`, `branches`, `memberships`
  * creates one centre ("My Tuition Centre") with one branch ("Main") and puts
    ALL existing data into it (rename both later in Admin > Settings)
  * adds `centre_id` to every centre-owned table; `branch_id` to rooms, classes, events
  * moves each user's role into `memberships` and drops `users.role`
  * existing admins become super-admins (they can manage centres)
  * makes admission numbers, subject codes etc. unique per centre instead of globally
  * PERMANENTLY deletes the NRIC columns from students and tutors
  * links any results that have no assessment yet into published assessments
  * adds an "Settings" item under the Admin menu

Take a backup first:  python -m backend.backup
"""
import datetime

from alembic import op
import sqlalchemy as sa

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

SCOPED_TABLES = [
    "tutors", "students", "parents", "parent_students", "subjects", "syllabuses", "topics",
    "tutor_subjects", "rooms", "classes", "class_schedules", "enrollments", "class_sessions",
    "attendances", "fees", "results", "assessments", "events", "tutor_leaves", "fee_tiers",
    "fee_types", "fee_schedules", "invoices", "invoice_items",
]

# old single-column unique rules -> new per-centre rules
UNIQUE_CHANGES = {
    "tutors":    [(["user_id"], "uq_tutors_user_centre", ["user_id", "centre_id"]),
                  (["admission_no"], "uq_tutors_centre_admission", ["centre_id", "admission_no"])],
    "students":  [(["user_id"], "uq_students_user_centre", ["user_id", "centre_id"]),
                  (["admission_no"], "uq_students_centre_admission", ["centre_id", "admission_no"])],
    "parents":   [(["user_id"], "uq_parents_user_centre", ["user_id", "centre_id"])],
    "subjects":  [(["code"], "uq_subjects_centre_code", ["centre_id", "code"])],
    "fee_tiers": [(["level_group"], "uq_fee_tiers_centre_level", ["centre_id", "level_group"])],
}


def _insp():
    return sa.inspect(op.get_bind())


def _cols(table):
    return {c["name"] for c in _insp().get_columns(table)}


def _tables():
    return set(_insp().get_table_names())


def _sync_id_counters(bind):
    """Make every table's automatic id counter continue after its highest id.
    Rows inserted with hand-picked ids (e.g. a seeded menu) leave the counter behind,
    and the next insert then fails with 'duplicate key ... _pkey'."""
    for t in _tables():
        cols = _cols(t)
        if "id" not in cols:
            continue
        seq = bind.execute(sa.text("SELECT pg_get_serial_sequence(:t, 'id')"), {"t": t}).scalar()
        if not seq:
            continue
        bind.execute(sa.text(
            f"SELECT setval(:seq, COALESCE((SELECT MAX(id) FROM {t}), 0) + 1, false)"), {"seq": seq})


def upgrade():
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        _sync_id_counters(bind)
    tables = _tables()

    # ── 1. new tables ─────────────────────────────────────
    if "centres" not in tables:
        op.create_table(
            "centres",
            sa.Column("id", sa.Integer(), primary_key=True, index=True),
            sa.Column("name", sa.String(150), nullable=False),
            sa.Column("address", sa.String(300)),
            sa.Column("email", sa.String(150)),
            sa.Column("phone", sa.String(30)),
            sa.Column("uen", sa.String(30)),
            sa.Column("paynow_id", sa.String(50)),
            sa.Column("logo_url", sa.String(300)),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("created_at", sa.DateTime()),
        )
    if "branches" not in tables:
        op.create_table(
            "branches",
            sa.Column("id", sa.Integer(), primary_key=True, index=True),
            sa.Column("centre_id", sa.Integer(), sa.ForeignKey("centres.id"), index=True),
            sa.Column("name", sa.String(100), nullable=False),
            sa.Column("address", sa.String(300)),
            sa.Column("phone", sa.String(30)),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        )
    if "memberships" not in tables:
        op.create_table(
            "memberships",
            sa.Column("id", sa.Integer(), primary_key=True, index=True),
            sa.Column("centre_id", sa.Integer(), sa.ForeignKey("centres.id"), index=True),
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"),
                      nullable=False, index=True),
            sa.Column("role", sa.String(20), nullable=False),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("created_at", sa.DateTime()),
            sa.UniqueConstraint("user_id", "centre_id", name="uq_memberships_user_centre"),
        )

    if "is_superadmin" not in _cols("users"):
        op.add_column("users", sa.Column("is_superadmin", sa.Boolean(), nullable=False,
                                         server_default=sa.false()))

    # ── 2. default centre + branch ────────────────────────
    centre_id = bind.execute(sa.text("SELECT id FROM centres ORDER BY id LIMIT 1")).scalar()
    if centre_id is None:
        centre_id = bind.execute(sa.text(
            "INSERT INTO centres (name, address, email, is_active, created_at) "
            "VALUES (:n, :a, :e, true, :t) RETURNING id"),
            {"n": "My Tuition Centre", "a": "123 Orchard Rd, Singapore 238896",
             "e": "admin@tuitionportal.com", "t": datetime.datetime.utcnow()}).scalar()
    branch_id = bind.execute(sa.text(
        "SELECT id FROM branches WHERE centre_id = :c ORDER BY id LIMIT 1"), {"c": centre_id}).scalar()
    if branch_id is None:
        branch_id = bind.execute(sa.text(
            "INSERT INTO branches (centre_id, name, is_active) VALUES (:c, 'Main', true) RETURNING id"),
            {"c": centre_id}).scalar()

    # ── 3. centre_id everywhere ───────────────────────────
    tables = _tables()
    for t in SCOPED_TABLES:
        if t not in tables:
            continue
        if "centre_id" not in _cols(t):
            op.add_column(t, sa.Column("centre_id", sa.Integer(), sa.ForeignKey("centres.id"), nullable=True))
            op.create_index(f"ix_{t}_centre_id", t, ["centre_id"])
        bind.execute(sa.text(f"UPDATE {t} SET centre_id = :c WHERE centre_id IS NULL"), {"c": centre_id})

    for t in ("rooms", "classes"):
        if t in tables and "branch_id" not in _cols(t):
            op.add_column(t, sa.Column("branch_id", sa.Integer(), sa.ForeignKey("branches.id"), nullable=True))
            op.create_index(f"ix_{t}_branch_id", t, ["branch_id"])
        if t in tables:
            bind.execute(sa.text(f"UPDATE {t} SET branch_id = :b WHERE branch_id IS NULL"), {"b": branch_id})
    if "events" in tables and "branch_id" not in _cols("events"):
        op.add_column("events", sa.Column("branch_id", sa.Integer(), sa.ForeignKey("branches.id"), nullable=True))

    # ── 4. roles -> memberships ───────────────────────────
    if "role" in _cols("users"):
        bind.execute(sa.text(
            "INSERT INTO memberships (centre_id, user_id, role, is_active, created_at) "
            "SELECT :c, u.id, u.role, COALESCE(u.is_active, true), :t FROM users u "
            "WHERE u.role IS NOT NULL AND NOT EXISTS "
            "(SELECT 1 FROM memberships m WHERE m.user_id = u.id AND m.centre_id = :c)"),
            {"c": centre_id, "t": datetime.datetime.utcnow()})
        bind.execute(sa.text("UPDATE users SET is_superadmin = true WHERE role = 'admin'"))
        # a user deactivated before was deactivated for this centre; keep the login itself usable
        bind.execute(sa.text("UPDATE users SET is_active = true WHERE role IS NOT NULL"))
        op.drop_column("users", "role")

    # ── 5. unique rules per centre ────────────────────────
    insp = _insp()
    for t, changes in UNIQUE_CHANGES.items():
        if t not in _tables():
            continue
        uniques = insp.get_unique_constraints(t)
        indexes = insp.get_indexes(t)
        existing_names = {u["name"] for u in uniques} | {i["name"] for i in indexes}
        for old_cols, new_name, new_cols in changes:
            dropped = set()
            for u in uniques:
                if u["column_names"] == old_cols:
                    op.drop_constraint(u["name"], t, type_="unique")
                    dropped.add(u["name"])
            for i in indexes:
                # PostgreSQL also reports each unique constraint as an index; skip those
                if (i.get("unique") and i["column_names"] == old_cols
                        and i["name"] not in dropped and not i.get("duplicates_constraint")):
                    op.drop_index(i["name"], table_name=t)
            if new_name not in existing_names:
                op.create_unique_constraint(new_name, t, new_cols)

    # ── 6. NRIC: permanently removed ──────────────────────
    for t in ("students", "tutors"):
        if t in _tables() and "nric" in _cols(t):
            op.drop_column(t, "nric")

    # ── 7. results without an assessment -> published assessments ──
    if "results" in _tables():
        if "assessment_id" not in _cols("results"):
            op.add_column("results", sa.Column("assessment_id", sa.Integer(),
                          sa.ForeignKey("assessments.id", ondelete="CASCADE"), nullable=True))
        loose = bind.execute(sa.text(
            "SELECT id, class_id, centre_id, COALESCE(NULLIF(TRIM(title), ''), 'Untitled assessment') AS title, "
            "COALESCE(date, CURRENT_DATE) AS date, COALESCE(max_score, 100) AS max_score, topic_id "
            "FROM results WHERE assessment_id IS NULL")).mappings().all()
        groups = {}
        for r in loose:
            groups.setdefault((r["class_id"], r["centre_id"], r["title"], r["date"], r["max_score"]), []).append(r)
        now = datetime.datetime.utcnow()
        for (class_id, cid, title, date, max_score), rows in groups.items():
            aid = bind.execute(sa.text(
                "INSERT INTO assessments (class_id, centre_id, topic_id, title, date, max_score, "
                "is_published, published_at, created_at) "
                "VALUES (:cl, :ce, :tp, :ti, :d, :m, true, :now, :now) RETURNING id"),
                {"cl": class_id, "ce": cid, "tp": rows[0]["topic_id"], "ti": title, "d": date,
                 "m": max_score, "now": now}).scalar()
            bind.execute(sa.text("UPDATE results SET assessment_id = :a WHERE id = ANY(:ids)"),
                         {"a": aid, "ids": [r["id"] for r in rows]})

    # ── 8. Settings menu item ─────────────────────────────
    if "menu_items" in _tables():
        has = bind.execute(sa.text("SELECT 1 FROM menu_items WHERE url = '/admin/settings'")).first()
        admin_parent = bind.execute(sa.text(
            "SELECT id FROM menu_items WHERE parent_id IS NULL AND (url = '/admin' OR name = 'Admin') "
            "ORDER BY id LIMIT 1")).scalar()
        if not has:
            seq = bind.execute(sa.text(
                "SELECT COALESCE(MAX(sequence), 0) + 1 FROM menu_items WHERE parent_id IS NOT DISTINCT FROM :p"),
                {"p": admin_parent}).scalar()
            bind.execute(sa.text(
                "INSERT INTO menu_items (name, url, sequence, icon, is_system, parent_id) "
                "VALUES ('Settings', '/admin/settings', :s, '⚙️', false, :p)"),
                {"s": seq, "p": admin_parent})


    if bind.dialect.name == "postgresql":
        _sync_id_counters(bind)


def downgrade():
    raise RuntimeError("Not reversible (NRIC data and the old role column are removed). "
                       "Restore the backup taken before upgrading instead.")
