"""mfa and auth codes

Revision ID: 0008
Revises: 0007
Create Date: 2026-12-03 15:40:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0008'
down_revision: Union[str, Sequence[str], None] = '0007'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('users', sa.Column('mfa_enabled', sa.Boolean(), server_default=sa.text('false'), nullable=False))

    op.create_table(
        'auth_codes',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('purpose', sa.String(length=20), nullable=False),
        sa.Column('code_hash', sa.String(length=64), nullable=False),
        sa.Column('link_token_hash', sa.String(length=64), nullable=True),
        sa.Column('challenge_token', sa.String(length=64), nullable=False),
        sa.Column('attempts', sa.Integer(), server_default=sa.text('0'), nullable=False),
        sa.Column('used', sa.Boolean(), server_default=sa.text('false'), nullable=False),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_auth_codes_user_id'), 'auth_codes', ['user_id'], unique=False)
    op.create_index(op.f('ix_auth_codes_purpose'), 'auth_codes', ['purpose'], unique=False)
    op.create_index(op.f('ix_auth_codes_link_token_hash'), 'auth_codes', ['link_token_hash'], unique=False)
    op.create_index(op.f('ix_auth_codes_challenge_token'), 'auth_codes', ['challenge_token'], unique=True)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f('ix_auth_codes_challenge_token'), table_name='auth_codes')
    op.drop_index(op.f('ix_auth_codes_link_token_hash'), table_name='auth_codes')
    op.drop_index(op.f('ix_auth_codes_purpose'), table_name='auth_codes')
    op.drop_index(op.f('ix_auth_codes_user_id'), table_name='auth_codes')
    op.drop_table('auth_codes')
    op.drop_column('users', 'mfa_enabled')
