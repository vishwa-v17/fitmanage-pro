"""002_add_retention_mode_and_audit_logs

Revision ID: 002_retention_mode_audit
Revises: 001_initial_schema
Create Date: 2026-11-04 10:00:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = '002_retention_mode_audit'
down_revision: Union[str, None] = '001_initial_schema'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

def upgrade() -> None:
    # 1. Update gym_settings with retention mode, email template, and receipt sequence counter
    with op.batch_alter_table('gym_settings') as batch_op:
        batch_op.add_column(sa.Column('payment_retention_mode', sa.String(length=50), nullable=False, server_default='CURRENT_CYCLE_ONLY'))
        batch_op.add_column(sa.Column('retention_mode_updated_at', sa.DateTime(timezone=True), nullable=True))
        batch_op.add_column(sa.Column('email_reminder_template', sa.Text(), nullable=False, server_default='Dear {member_name},\n\nYour membership for {plan_name} at {gym_name} expires on {expiry_date}. Outstanding balance: {currency_symbol}{outstanding_amount}.\n\nPlease renew promptly to continue your fitness journey.\n\nWarm regards,\n{gym_name}'))
        batch_op.add_column(sa.Column('last_receipt_sequence', sa.Integer(), nullable=False, server_default='0'))

    # 2. Create audit_logs table
    op.create_table(
        'audit_logs',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('action', sa.String(length=100), nullable=False),
        sa.Column('entity_type', sa.String(length=50), nullable=False),
        sa.Column('entity_id', sa.Integer(), nullable=True),
        sa.Column('details', sa.Text(), nullable=True),
        sa.Column('performed_by_admin_id', sa.Integer(), nullable=True),
        sa.Column('performed_by_name', sa.String(length=150), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['performed_by_admin_id'], ['admins.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_audit_logs_id'), 'audit_logs', ['id'], unique=False)
    op.create_index(op.f('ix_audit_logs_action'), 'audit_logs', ['action'], unique=False)
    op.create_index(op.f('ix_audit_logs_entity_type'), 'audit_logs', ['entity_type'], unique=False)
    op.create_index(op.f('ix_audit_logs_created_at'), 'audit_logs', ['created_at'], unique=False)

def downgrade() -> None:
    op.drop_index(op.f('ix_audit_logs_created_at'), table_name='audit_logs')
    op.drop_index(op.f('ix_audit_logs_entity_type'), table_name='audit_logs')
    op.drop_index(op.f('ix_audit_logs_action'), table_name='audit_logs')
    op.drop_index(op.f('ix_audit_logs_id'), table_name='audit_logs')
    op.drop_table('audit_logs')

    with op.batch_alter_table('gym_settings') as batch_op:
        batch_op.drop_column('last_receipt_sequence')
        batch_op.drop_column('email_reminder_template')
        batch_op.drop_column('retention_mode_updated_at')
        batch_op.drop_column('payment_retention_mode')

