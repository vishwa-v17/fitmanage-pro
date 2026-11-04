import React, { useState, useEffect } from 'react';
import {
  RotateCw,
  Search,
  Calendar,
  AlertTriangle,
  Clock,
  UserX,
  CreditCard,
  MessageCircle,
  Mail,
  ArrowRight,
  ShieldAlert,
  CheckCircle2,
  Filter
} from 'lucide-react';
import api from '../api/client';
import { Member, GymSettings } from '../types';
import { StatusBadge } from '../components/StatusBadge';

interface RenewalsProps {
  onOpenRenewalModal: (member: Member) => void;
  onOpenReminderModal: (member: Member) => void;
}

export const Renewals: React.FC<RenewalsProps> = ({
  onOpenRenewalModal,
  onOpenReminderModal,
}) => {
  const [members, setMembers] = useState<Member[]>([]);
  const [settings, setSettings] = useState<GymSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<'ALL' | 'EXPIRING_SOON' | 'EXPIRED' | 'OUTSTANDING'>('ALL');

  const fetchRenewalsData = async () => {
    try {
      setIsLoading(true);
      const [membersRes, settingsRes] = await Promise.all([
        api.get<Member[]>('/members'),
        api.get<GymSettings>('/settings')
      ]);
      setMembers(membersRes.data);
      setSettings(settingsRes.data);
    } catch (err) {
      console.error('Failed to load renewals data', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRenewalsData();
  }, []);

  // Filter members based on tab and search
  const filteredMembers = members.filter((m) => {
    // Search match
    const q = search.toLowerCase();
    const matchesSearch =
      m.full_name.toLowerCase().includes(q) ||
      m.member_code.toLowerCase().includes(q) ||
      m.mobile_number.includes(q);

    if (!matchesSearch) return false;

    if (filterTab === 'EXPIRING_SOON') {
      return m.membership_status === 'EXPIRING_SOON';
    }
    if (filterTab === 'EXPIRED') {
      return m.membership_status === 'EXPIRED';
    }
    if (filterTab === 'OUTSTANDING') {
      return Number(m.outstanding_balance) > 0;
    }
    // 'ALL' shows expiring, expired, or outstanding
    return (
      m.membership_status === 'EXPIRING_SOON' ||
      m.membership_status === 'EXPIRED' ||
      Number(m.outstanding_balance) > 0
    );
  });

  const expiringSoonCount = members.filter((m) => m.membership_status === 'EXPIRING_SOON').length;
  const expiredCount = members.filter((m) => m.membership_status === 'EXPIRED').length;
  const outstandingCount = members.filter((m) => Number(m.outstanding_balance) > 0).length;

  return (
    <div className="space-y-6">
      {/* Header with Title & Mode Notice */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
            <RotateCw className="w-6 h-6 text-emerald-600" />
            Membership Renewals
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Review expiring and expired gym members, calculate renewal fees, and update memberships with automated retention protection.
          </p>
        </div>

        {/* Current Retention Mode Pill */}
        {settings && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium shadow-2xs self-start sm:self-auto bg-slate-900 text-slate-100 border-slate-800">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Mode: <strong>{settings.payment_retention_mode === 'CURRENT_CYCLE_ONLY' ? 'Mode A (Current Cycle Only)' : 'Mode B (Full History)'}</strong></span>
          </div>
        )}
      </div>

      {/* Retention Mode Informational Banner */}
      {settings?.payment_retention_mode === 'CURRENT_CYCLE_ONLY' ? (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-3 text-sm text-emerald-900">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-emerald-950">Active Retention Policy: Mode A (Current Cycle Only).</span>
            <p className="mt-0.5 text-xs text-emerald-800">
              When renewing a member, once the new payment is confirmed, previous settled cycle payments for this member are cleanly replaced. Unresolved balances are protected and never deleted.
            </p>
          </div>
        </div>
      ) : (
        <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl flex items-start gap-3 text-sm text-blue-900">
          <CheckCircle2 className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-blue-950">Active Retention Policy: Mode B (Keep Full History).</span>
            <p className="mt-0.5 text-xs text-blue-800">
              All historical payments and renewals are permanently retained in the database across all cycles.
            </p>
          </div>
        </div>
      )}

      {/* Quick Filter KPI Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          onClick={() => setFilterTab('EXPIRING_SOON')}
          className={`p-4 rounded-xl border text-left transition-all ${
            filterTab === 'EXPIRING_SOON'
              ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-400/20 shadow-xs'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-amber-600">
            <span className="text-xs font-semibold uppercase tracking-wider">Expiring in 7 Days</span>
            <Clock className="w-4 h-4" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{expiringSoonCount}</p>
          <p className="text-xs text-slate-500 mt-0.5">Urgent renewal follow-ups</p>
        </button>

        <button
          onClick={() => setFilterTab('EXPIRED')}
          className={`p-4 rounded-xl border text-left transition-all ${
            filterTab === 'EXPIRED'
              ? 'bg-rose-50 border-rose-300 ring-2 ring-rose-400/20 shadow-xs'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-rose-600">
            <span className="text-xs font-semibold uppercase tracking-wider">Expired Memberships</span>
            <UserX className="w-4 h-4" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{expiredCount}</p>
          <p className="text-xs text-slate-500 mt-0.5">Lapsed subscriptions</p>
        </button>

        <button
          onClick={() => setFilterTab('OUTSTANDING')}
          className={`p-4 rounded-xl border text-left transition-all ${
            filterTab === 'OUTSTANDING'
              ? 'bg-purple-50 border-purple-300 ring-2 ring-purple-400/20 shadow-xs'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-purple-600">
            <span className="text-xs font-semibold uppercase tracking-wider">Outstanding Dues</span>
            <CreditCard className="w-4 h-4" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{outstandingCount}</p>
          <p className="text-xs text-slate-500 mt-0.5">Members with unpaid balances</p>
        </button>
      </div>

      {/* Search & Secondary Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by name, phone, code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={() => setFilterTab('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              filterTab === 'ALL'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            All Pending ({filteredMembers.length})
          </button>
        </div>
      </div>

      {/* Renewals Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-slate-400">Loading renewal pipeline...</div>
        ) : filteredMembers.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-slate-900">All memberships are up to date</h3>
            <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">
              There are no members currently pending renewal in this category.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700 uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">Member</th>
                  <th className="py-3.5 px-4">Current Plan</th>
                  <th className="py-3.5 px-4">Expiry Date</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Outstanding</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMembers.map((m) => {
                  const hasDue = Number(m.outstanding_balance) > 0;
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          {m.photo_url ? (
                            <img
                              src={m.photo_url}
                              alt={m.full_name}
                              className="w-10 h-10 rounded-full object-cover border border-slate-200"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-700 font-semibold flex items-center justify-center text-sm border border-slate-200">
                              {m.full_name.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <span className="font-semibold text-slate-900 block">{m.full_name}</span>
                            <span className="text-xs text-slate-500">{m.member_code} • {m.mobile_number}</span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-medium text-slate-800">{m.current_plan_name || 'No Active Plan'}</span>
                      </td>

                      <td className="py-3.5 px-4">
                        {m.membership_expiry_date ? (
                          <div>
                            <span className="font-medium text-slate-900 block">{m.membership_expiry_date}</span>
                            {m.days_until_expiry !== undefined && (
                              <span className={`text-xs ${m.days_until_expiry < 0 ? 'text-rose-600 font-medium' : 'text-amber-600'}`}>
                                {m.days_until_expiry < 0
                                  ? `${Math.abs(m.days_until_expiry)} days overdue`
                                  : `${m.days_until_expiry} days left`}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">N/A</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <StatusBadge status={m.membership_status} />
                      </td>

                      <td className="py-3.5 px-4">
                        {hasDue ? (
                          <span className="font-bold text-rose-600">
                            ₹{Number(m.outstanding_balance).toLocaleString('en-IN')}
                          </span>
                        ) : (
                          <span className="text-emerald-600 text-xs font-medium">Fully Settled</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => onOpenRenewalModal(m)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-medium hover:bg-emerald-700 shadow-2xs transition-colors"
                          >
                            <RotateCw className="w-3.5 h-3.5" />
                            Renew
                          </button>

                          <button
                            onClick={() => onOpenReminderModal(m)}
                            title="Send WhatsApp or Email Reminder"
                            className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors border border-slate-200"
                          >
                            <MessageCircle className="w-4 h-4 text-emerald-600" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
