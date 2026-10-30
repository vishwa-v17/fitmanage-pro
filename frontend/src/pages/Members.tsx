import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Search,
  Filter,
  Plus,
  RefreshCw,
  MessageSquare,
  Mail,
  Archive,
  RotateCcw,
  Eye,
  AlertCircle,
  Phone,
  Calendar,
  CheckCircle2,
  Trash2
} from 'lucide-react';
import api from '../api/client';
import { Member } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmModal } from '../components/ConfirmModal';

interface MembersPageProps {
  onOpenNewMemberModal: () => void;
  onOpenRenewalModal: (member: Member) => void;
  onOpenReminderModal: (member: Member) => void;
}

export const Members: React.FC<MembersPageProps> = ({
  onOpenNewMemberModal,
  onOpenRenewalModal,
  onOpenReminderModal,
}) => {
  const [members, setMembers] = useState<Member[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [genderFilter, setGenderFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [includeArchived, setIncludeArchived] = useState<boolean>(false);

  // Archive modal
  const [memberToArchive, setMemberToArchive] = useState<Member | null>(null);
  const [archiveReason, setArchiveReason] = useState<string>('Relocating or personal choice');
  const [isArchiving, setIsArchiving] = useState<boolean>(false);

  // Restore modal
  const [memberToRestore, setMemberToRestore] = useState<Member | null>(null);
  const [isRestoring, setIsRestoring] = useState<boolean>(false);

  const fetchMembers = async () => {
    setIsLoading(true);
    try {
      const params: any = {};
      if (search.trim()) params.search = search.trim();
      if (categoryFilter !== 'ALL') params.category = categoryFilter;
      if (genderFilter !== 'ALL') params.gender = genderFilter;
      if (statusFilter !== 'ALL') params.status_filter = statusFilter;
      if (includeArchived) params.include_archived = true;

      const res = await api.get('/members', { params });
      setMembers(res.data);
    } catch (err) {
      console.error('Failed to load members:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const delayDebounce = setTimeout(() => {
      fetchMembers();
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [search, categoryFilter, genderFilter, statusFilter, includeArchived]);

  const handleConfirmArchive = async () => {
    if (!memberToArchive) return;
    setIsArchiving(true);
    try {
      await api.post(`/members/${memberToArchive.id}/archive`, {
        archive_reason: archiveReason,
      });
      setMemberToArchive(null);
      fetchMembers();
    } catch (err) {
      console.error('Archive failed:', err);
      alert('Failed to archive member.');
    } finally {
      setIsArchiving(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!memberToRestore) return;
    setIsRestoring(true);
    try {
      await api.post(`/members/${memberToRestore.id}/unarchive`);
      setMemberToRestore(null);
      fetchMembers();
    } catch (err) {
      console.error('Restore failed:', err);
      alert('Failed to restore member.');
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">Gym Members</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage registrations, track live validity, initiate renewals, and dispatch reminders.
          </p>
        </div>

        <button
          onClick={onOpenNewMemberModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-xs shadow-emerald-600/30 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Register New Member</span>
        </button>
      </div>

      {/* Search and Filters Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by full name, member code (MEM-0001), or mobile number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs text-slate-800 bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs text-slate-700 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
          >
            <option value="ALL">All Membership Statuses</option>
            <option value="ACTIVE">Active Memberships</option>
            <option value="EXPIRING_SOON">Expiring Soon (Within 7 Days)</option>
            <option value="EXPIRED">Expired Memberships</option>
            <option value="OUTSTANDING">Outstanding Fee Balance</option>
          </select>

          {/* Category Filter */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-xs text-slate-700 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
          >
            <option value="ALL">All Categories</option>
            <option value="Adult">Adult</option>
            <option value="Student">Student</option>
            <option value="Senior">Senior</option>
            <option value="Other">Other</option>
          </select>

          {/* Gender Filter */}
          <select
            value={genderFilter}
            onChange={(e) => setGenderFilter(e.target.value)}
            className="px-3 py-2 text-xs text-slate-700 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
          >
            <option value="ALL">All Genders</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </select>
        </div>

        {/* Bottom Toggle: Include Archived */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
          <label className="inline-flex items-center gap-2 text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
              className="w-3.5 h-3.5 rounded text-emerald-600 focus:ring-emerald-500"
            />
            <span>Include Archived / Inactive records ({members.filter(m => m.is_archived).length} archived)</span>
          </label>

          <span className="text-slate-400 font-medium">
            Showing {members.length} {members.length === 1 ? 'member' : 'members'}
          </span>
        </div>
      </div>

      {/* Members Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[10px] border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Member</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Current Plan</th>
                <th className="py-3 px-4">Expiry Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Fee Balance</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    Loading gym members...
                  </td>
                </tr>
              ) : members.length > 0 ? (
                members.map((m) => (
                  <tr
                    key={m.id}
                    className={`hover:bg-slate-50/80 transition-colors ${
                      m.is_archived ? 'bg-slate-50/50 opacity-75' : ''
                    }`}
                  >
                    {/* Member Name and Code */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-slate-100 overflow-hidden border border-slate-200 shrink-0 flex items-center justify-center">
                          {m.photo_url ? (
                            <img src={m.photo_url} alt={m.full_name} className="w-full h-full object-cover" />
                          ) : (
                            <Users className="w-4 h-4 text-slate-400" />
                          )}
                        </div>
                        <div>
                          <Link
                            to={`/members/${m.id}`}
                            className="font-bold text-slate-900 hover:text-emerald-600 transition-colors"
                          >
                            {m.full_name}
                          </Link>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="font-mono text-[10px] text-slate-500 font-semibold">{m.member_code}</span>
                            {m.is_archived && (
                              <span className="px-1.5 py-0.2 rounded bg-slate-200 text-slate-700 text-[9px] font-bold">
                                ARCHIVED
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Contact */}
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-800 flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-400" />
                        {m.mobile_number}
                      </p>
                      {m.email && <p className="text-[11px] text-slate-400 truncate max-w-[140px]">{m.email}</p>}
                    </td>

                    {/* Category & Gender */}
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[11px]">
                        {m.category} • {m.gender.charAt(0)}
                      </span>
                    </td>

                    {/* Plan */}
                    <td className="py-3.5 px-4 font-semibold text-slate-800">
                      {m.current_plan_name || <span className="text-slate-400 italic font-normal">None</span>}
                    </td>

                    {/* Expiry */}
                    <td className="py-3.5 px-4">
                      {m.membership_expiry_date ? (
                        <div>
                          <p className="font-medium text-slate-800">{m.membership_expiry_date}</p>
                          {m.days_until_expiry !== null && m.days_until_expiry !== undefined && (
                            <p
                              className={`text-[10px] font-semibold ${
                                m.days_until_expiry < 0
                                  ? 'text-rose-600'
                                  : m.days_until_expiry <= 7
                                  ? 'text-amber-600'
                                  : 'text-slate-400'
                              }`}
                            >
                              {m.days_until_expiry < 0
                                ? `${Math.abs(m.days_until_expiry)}d ago`
                                : `${m.days_until_expiry}d left`}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">N/A</span>
                      )}
                    </td>

                    {/* Status Badge */}
                    <td className="py-3.5 px-4">
                      <StatusBadge status={m.membership_status} daysUntilExpiry={m.days_until_expiry ?? undefined} />
                    </td>

                    {/* Outstanding Balance */}
                    <td className="py-3.5 px-4">
                      {Number(m.outstanding_balance) > 0 ? (
                        <span className="font-mono font-bold text-rose-600 text-xs">
                          ₹{Number(m.outstanding_balance).toFixed(2)}
                        </span>
                      ) : (
                        <span className="text-emerald-700 text-xs font-semibold">Paid</span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {/* Profile view */}
                        <Link
                          to={`/members/${m.id}`}
                          className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
                          title="View Profile & Payments"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>

                        {/* Renewal */}
                        {!m.is_archived && (
                          <button
                            type="button"
                            onClick={() => onOpenRenewalModal(m)}
                            className="p-1.5 text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                            title="Renew Membership"
                          >
                            <RotateCcw className="w-4 h-4" />
                          </button>
                        )}

                        {/* Reminders */}
                        <button
                          type="button"
                          onClick={() => onOpenReminderModal(m)}
                          className="p-1.5 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                          title="Send WhatsApp or Email Reminder"
                        >
                          <MessageSquare className="w-4 h-4" />
                        </button>

                        {/* Archive or Restore */}
                        {m.is_archived ? (
                          <button
                            type="button"
                            onClick={() => setMemberToRestore(m)}
                            className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            title="Restore Archived Member"
                          >
                            <RotateCcw className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setMemberToArchive(m)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Archive Member (Safely Retains Records)"
                          >
                            <Archive className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No members found matching your search and filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirmation Modal for Archiving */}
      <ConfirmModal
        isOpen={!!memberToArchive}
        title={`Archive Member: ${memberToArchive?.full_name}`}
        message={`Are you sure you want to archive this member? Their profile will be hidden from the active members list, but all historical membership periods and payment records will be permanently preserved in the database.`}
        confirmLabel="Archive Member"
        isDestructive={true}
        isLoading={isArchiving}
        onConfirm={handleConfirmArchive}
        onCancel={() => setMemberToArchive(null)}
      />

      {/* Confirmation Modal for Restoring */}
      <ConfirmModal
        isOpen={!!memberToRestore}
        title={`Restore Member: ${memberToRestore?.full_name}`}
        message={`Restore this member to active status? They will reappear in the main members directory.`}
        confirmLabel="Restore Member"
        isDestructive={false}
        isLoading={isRestoring}
        onConfirm={handleConfirmRestore}
        onCancel={() => setMemberToRestore(null)}
      />
    </div>
  );
};

