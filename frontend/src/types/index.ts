export interface Admin {
  id: number;
  full_name: string;
  email: string;
  role: string;
  is_active: boolean;
  created_at: string;
  last_login_at?: string;
}

export interface GymSettings {
  id: number;
  gym_name: string;
  tagline: string;
  contact_phone: string;
  contact_email: string;
  address: string;
  tax_id?: string;
  currency_symbol: string;
  default_country_code: string;
  receipt_prefix: string;
  receipt_footer_note: string;
  whatsapp_reminder_template: string;
  email_reminder_template?: string;
  payment_retention_mode: 'CURRENT_CYCLE_ONLY' | 'KEEP_FULL_HISTORY';
  retention_mode_updated_at?: string;
  updated_at: string;
}

export interface AuditLog {
  id: number;
  action: string;
  entity_type: string;
  entity_id?: number;
  details?: string;
  performed_by_admin_id?: number;
  performed_by_name?: string;
  created_at: string;
}

export interface ReportsSummary {
  today_collections: number;
  current_month_collections: number;
  total_collections: number;
  outstanding_total: number;
  active_count: number;
  expiring_soon_count: number;
  expired_count: number;
  total_members: number;
  retention_mode: string;
  payment_method_breakdown: Record<string, number>;
  daily_collections: Array<{
    date: string;
    amount: number;
    count: number;
  }>;
}

export interface MembershipPlan {
  id: number;
  name: string;
  duration_months: number;
  duration_days: number;
  fee: number | string;
  description?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface MembershipPeriod {
  id: number;
  plan_id: number;
  plan_name: string;
  start_date: string;
  expiry_date: string;
  plan_fee_at_time: number | string;
  status: string;
  notes?: string;
  created_at: string;
}

export interface Member {
  id: number;
  member_code: string;
  full_name: string;
  photo_url?: string;
  mobile_number: string;
  email?: string;
  gender: 'Male' | 'Female' | 'Other';
  category: 'Student' | 'Adult' | 'Senior' | 'Other';
  joining_date: string;
  is_archived: boolean;
  notes?: string;
  emergency_contact?: string;
  current_plan_name?: string;
  current_plan_id?: number;
  membership_start_date?: string;
  membership_expiry_date?: string;
  days_until_expiry?: number;
  membership_status: 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED' | 'UPCOMING' | 'NO_PLAN';
  total_paid: number | string;
  total_due: number | string;
  outstanding_balance: number | string;
  created_at: string;
  updated_at: string;
  periods?: MembershipPeriod[];
  payments?: Payment[];
}

export interface Payment {
  id: number;
  receipt_number: string;
  member_id: number;
  member_name?: string;
  member_code?: string;
  membership_period_id?: number;
  plan_name?: string;
  amount_paid: number | string;
  total_due: number | string;
  balance_due: number | string;
  payment_date: string;
  payment_method: 'Cash' | 'UPI' | 'Bank Transfer' | 'Card' | 'Other';
  transaction_reference?: string;
  notes?: string;
  status: 'COMPLETED' | 'PARTIAL';
  created_at: string;
}

export interface DashboardSummary {
  total_members: number;
  active_memberships: number;
  expiring_soon: number;
  expired_memberships: number;
  outstanding_fees: number | string;
  payments_today: number | string;
  payments_this_month: number | string;
  status_distribution: {
    active: number;
    expiring_soon: number;
    expired: number;
    no_plan: number;
  };
  monthly_revenue: Array<{
    month: string;
    amount: number | string;
  }>;
  recent_transactions: Array<{
    id: number;
    receipt_number: string;
    member_id: number;
    member_name: string;
    amount_paid: number | string;
    payment_method: string;
    payment_date: string;
  }>;
  recent_members: Array<{
    id: number;
    member_code: string;
    full_name: string;
    mobile_number: string;
    plan_name?: string;
    joining_date: string;
    photo_url?: string;
  }>;
}

export interface WhatsAppReminderData {
  phone: string;
  message: string;
  whatsapp_url: string;
}

export interface EmailReminderData {
  email?: string;
  subject?: string;
  body?: string;
  mailto_url?: string;
  can_send: boolean;
}
