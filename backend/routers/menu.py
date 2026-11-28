from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from backend.database import get_db
from backend.models import MenuItem as MenuItemModel
from backend.schemas import MenuItem, MenuItemCreate
from backend.dependencies import require_superadmin, get_current_user
from backend.models import User

router = APIRouter(prefix="/menu-items", tags=["menu"])
# The menu is shared by every centre, so only super-admins may change it.


@router.get("/", response_model=list[MenuItem])
def get_menu_items(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Returns all menu items ordered by sequence. Frontend builds the tree."""
    return db.query(MenuItemModel).order_by(
        MenuItemModel.parent_id.nullsfirst(),
        MenuItemModel.sequence
    ).all()


@router.post("/", response_model=MenuItem, status_code=201)
def add_menu_item(
    item: MenuItemCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_superadmin)
):
    new_item = MenuItemModel(
        name=item.name,
        url=item.url,
        sequence=item.sequence,
        icon=item.icon,
        parent_id=item.parent_id
    )
    db.add(new_item)
    db.commit()
    db.refresh(new_item)
    return new_item


@router.put("/{item_id}", response_model=MenuItem)
def update_menu_item(
    item_id: int,
    item: MenuItemCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_superadmin)
):
    db_item = db.query(MenuItemModel).filter(MenuItemModel.id == item_id).first()
    if not db_item:
        raise HTTPException(status_code=404, detail="Item not found")
    db_item.name     = item.name
    db_item.url      = item.url
    db_item.sequence = item.sequence
    db_item.icon     = item.icon
    db_item.parent_id = item.parent_id
    db.commit()
    db.refresh(db_item)
    return db_item


@router.delete("/{item_id}")
def delete_menu_item(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_superadmin)
):
    db_item = db.query(MenuItemModel).filter(MenuItemModel.id == item_id).first()
    if not db_item:
        raise HTTPException(status_code=404, detail="Item not found")
    if db_item.is_system:
        raise HTTPException(status_code=403, detail="System menu items cannot be deleted")
    # Also delete children
    db.query(MenuItemModel).filter(MenuItemModel.parent_id == item_id).delete()
    db.delete(db_item)
    db.commit()
    return {"ok": True}
