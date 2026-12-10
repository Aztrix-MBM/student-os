"""add password recovery columns to users table

Revision ID: b2c3d4e5f6a7
Revises: a1b2c3d4e5f6
Create Date: 2026-12-10 13:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b2c3d4e5f6a7'
down_revision: Union[str, Sequence[str], None] = 'a1b2c3d4e5f6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add recovery_pin_hash, reset_otp_hash, and reset_otp_expires_at columns to users table."""
    op.add_column('users', sa.Column('recovery_pin_hash', sa.String(length=255), nullable=True))
    op.add_column('users', sa.Column('reset_otp_hash', sa.String(length=255), nullable=True))
    op.add_column('users', sa.Column('reset_otp_expires_at', sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    """Remove password recovery columns from users table."""
    op.drop_column('users', 'reset_otp_expires_at')
    op.drop_column('users', 'reset_otp_hash')
    op.drop_column('users', 'recovery_pin_hash')
