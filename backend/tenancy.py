"""
Centre separation ("multi-tenancy") — the ONE place that keeps each centre's data apart.

How it works
------------
* Every centre-owned table inherits `CentreScoped`, which adds a `centre_id` column.
* When a request is authenticated, `get_current_user` stores the user's active centre
  in `db.info["centre_id"]`.
* From then on, for that database session:
    - every SELECT / UPDATE / DELETE on a centre-owned table is automatically limited
      to that centre (including relationship loads such as `student.results`);
    - every new row is stamped with that centre;
    - a row may not point at another centre's row (e.g. enrol centre B's student
      into centre A's class) — the save is refused.

Routers therefore don't need to remember to filter by centre. Sessions without a
centre (login, invite registration, scripts) see everything, so those code paths
must set `centre_id` explicitly.
"""
from sqlalchemy import Column, ForeignKey, Integer, event, inspect, select
from sqlalchemy.orm import Session, declared_attr, with_loader_criteria


class CrossCentreError(Exception):
    """Raised when a write would mix data from two centres."""


class CentreScoped:
    """Mixin for tables whose rows belong to one centre."""

    @declared_attr
    def centre_id(cls):
        return Column(Integer, ForeignKey("centres.id"), index=True, nullable=True)


def current_centre(db: Session):
    return db.info.get("centre_id")


def set_centre(db: Session, centre_id):
    db.info["centre_id"] = centre_id


# ── Reads: limit every query to the active centre ─────────────────────────────

@event.listens_for(Session, "do_orm_execute")
def _limit_to_centre(state):
    cid = state.session.info.get("centre_id")
    if cid is None or state.execution_options.get("all_centres", False):
        return
    if state.is_select or state.is_update or state.is_delete:
        state.statement = state.statement.options(
            with_loader_criteria(CentreScoped, lambda cls: cls.centre_id == cid,
                                 include_aliases=True)
        )


# ── Writes: stamp new rows, refuse cross-centre links ─────────────────────────

def _scoped_target(fk):
    """The referenced table, if it is centre-owned."""
    t = fk.column.table
    return t if ("centre_id" in t.c and t.name != "centres") else None


@event.listens_for(Session, "before_flush")
def _guard_writes(session, flush_context, instances):
    cid = session.info.get("centre_id")
    cache = {}

    def centre_of(table, row_id):
        key = (table.name, row_id)
        if key not in cache:
            cache[key] = session.connection().execute(
                select(table.c.centre_id).where(table.c.id == row_id)
            ).scalar()
        return cache[key]

    for obj in list(session.new):
        if not isinstance(obj, CentreScoped):
            continue
        if obj.centre_id is None:
            if cid is None:
                raise CrossCentreError(
                    f"{type(obj).__name__} has no centre (set centre_id explicitly here)")
            obj.centre_id = cid
        elif cid is not None and obj.centre_id != cid:
            raise CrossCentreError(f"{type(obj).__name__} belongs to another centre")

    for obj in list(session.new) + list(session.dirty):
        if not isinstance(obj, CentreScoped):
            continue
        state = inspect(obj)
        is_new = obj in session.new
        if not is_new and state.attrs.centre_id.history.has_changes():
            raise CrossCentreError("A record cannot be moved to another centre")
        for prop in state.mapper.column_attrs:
            for col in prop.columns:
                for fk in col.foreign_keys:
                    target = _scoped_target(fk)
                    if target is None:
                        continue
                    if not is_new and not state.attrs[prop.key].history.has_changes():
                        continue
                    value = getattr(obj, prop.key)
                    if value is None:
                        continue
                    other = centre_of(target, value)
                    if other is not None and other != obj.centre_id:
                        raise CrossCentreError(
                            f"{type(obj).__name__}.{prop.key} points at another centre's record")
