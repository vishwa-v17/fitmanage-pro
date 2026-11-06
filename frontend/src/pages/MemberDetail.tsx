import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Users,
  Phone,
  Mail,
  Calendar,
  Clock,
  RotateCcw,
  Receipt,
  MessageSquare,
  Archive,
  Edit,
  Download,
  AlertCircle,
  CheckCircle2,
  Dumbbell,
  Loader2,
  Printer,
  X,
  Trash2,
  ShieldCheck
} from 'lucide-react';
import api from '../api/client';
import { Member } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmModal } from '../components/ConfirmModal';
import { PhotoUpload } from '../components/PhotoUpload';

interface MemberDetailProps {
  onOpenRenewalModal: (member: Member) => void;
  onOpenPaymentModal: (memberId?: number) => void;
  onOpenReminderModal: (member: Member) => void;
  onOpenReceiptModal: (paymentId: number) => void;
}

export const MemberDetail: React.FC<MemberDetailProps> = ({
  onOpenRenewalModal,
  onOpenPaymentModal,
  onOpenReminderModal,
  onOpenReceiptModal,
}) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [member, setMember] = useState<Member | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Edit modal state
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editGender, setEditGender] = useState('Male');
  const [editCategory, setEditCategory] = useState('Adult');
  const [editPhotoUrl, setEditPhotoUrl] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editEmergency, setEditEmergency] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  // Archive modal
  const [isArchiveConfirmOpen, setIsArchiveConfirmOpen] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);

  // Photo removal modal
  const [isRemovePhotoOpen, setIsRemovePhotoOpen] = useState(false);
  const [isRemovingPhoto, setIsRemovingPhoto] = useState(false);

  const fetchMember = async () => {
    setIsLoading(true);
    try {
      const res = await api.get(`/members/${id}`);
      setMember(res.data);
      setEditName(res.data.full_name);
      setEditPhone(res.data.mobile_number);
      setEditEmail(res.data.email || '');
      setEditGender(res.data.gender);
      setEditCategory(res.data.category);
      setEditPhotoUrl(res.data.photo_url || '');
      setEditNotes(res.data.notes || '');
      setEditEmergency(res.data.emergency_contact || '');
    } catch (err: any) {
      console.error('Failed to load member profile:', err);
      setError('Member not found or database record unavailable.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMember();
  }, [id]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdating(true);
    try {
      await api.put(`/members/${id}`, {
        full_name: editName.trim(),
        mobile_number: editPhone.trim(),
        email: editEmail.trim() || null,
        gender: editGender,
        category: editCategory,
        photo_url: editPhotoUrl || null,
        notes: editNotes.trim() || null,
        emergency_contact: editEmergency.trim() || null,
      });
      setIsEditOpen(false);
      fetchMember();
    } catch (err: any) {
      console.error('Update failed:', err);
      alert(err.response?.data?.detail || 'Failed to update member details.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleArchiveToggle = async () => {
    if (!member) return;
    setIsArchiving(true);
    try {
      if (member.is_archived) {
        await api.post(`/members/${member.id}/unarchive`);
      } else {
        await api.post(`/members/${member.id}/archive`, { archive_reason: 'Archived by admin' });
      }
      setIsArchiveConfirmOpen(false);
      fetchMember();
    } catch (err) {
      console.error('Archive action failed:', err);
      alert('Failed to update member status.');
    } finally {
      setIsArchiving(false);
    }
  };

  const handleDeletePhoto = async () => {
    if (!member) return;
    setIsRemovingPhoto(true);
    try {
      await api.delete(`/members/${member.id}/photo`);
      setIsRemovePhotoOpen(false);
      fetchMember();
    } catch (err: any) {
      console.error('Delete photo failed:', err);
      alert(err.response?.data?.detail || 'Failed to remove member photo.');
    } finally {
      setIsRemovingPhoto(false);
    }
  };

  const handleDownloadPdf = async (paymentId: number, receiptNo: string) => {
    try {
      const response = await api.get(`/payments/${paymentId}/receipt/pdf`, {
        responseType: 'blob',
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Receipt_${receiptNo}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to download PDF:', err);
      alert('Failed to generate PDF receipt.');
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
        <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
        <p className="text-xs text-slate-500 font-medium">Loading member profile & payment ledger...</p>
      </div>
    );
  }

  if (error || !member) {
    return (
      <div className="p-8 text-center space-y-4 bg-white rounded-2xl border border-slate-200">
        <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
        <h3 className="text-base font-bold text-slate-800">Member Not Found</h3>
        <p className="text-xs text-slate-500">{error || 'Unable to locate this member profile.'}</p>
        <Link
          to="/members"
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Members</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back button */}
      <div>
        <button
          type="button"
          onClick={() => {
            if (window.history.length > 1) {
              navigate(-1);
            } else {
              navigate('/members');
            }
          }}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors py-1.5 px-3 rounded-lg hover:bg-slate-100 cursor-pointer"
          aria-label="Back to previous page"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
      </div>

      {/* Profile Card Header */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-6 space-y-6">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-6 border-b border-slate-100">
          <div className="flex items-center gap-5">
            <div className="relative group w-20 h-20 rounded-full bg-slate-100 border-2 border-slate-200 overflow-hidden shrink-0 flex items-center justify-center shadow-inner">
              {member.photo_url ? (
                <>
                  <img src={member.photo_url} alt={member.full_name} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setIsRemovePhotoOpen(true)}
                    className="absolute inset-0 bg-slate-950/65 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-white text-[10px] font-bold cursor-pointer"
                    title="Remove Photo from Cloud Storage"
                  >
                    <Trash2 className="w-4 h-4 mb-0.5 text-rose-300" />
                    <span>Remove</span>
                  </button>
                </>
              ) : (
                <Users className="w-8 h-8 text-slate-400" />
              )}
            </div>

            <div>
              <div className="flex items-center gap-3">
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">{member.full_name}</h2>
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                  {member.member_code}
                </span>
                {member.is_archived && (
                  <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-700 text-xs font-bold">
                    ARCHIVED
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-2">
                <a
                  href={`tel:${member.mobile_number.replace(/[^\d+]/g, '')}`}
                  className="flex items-center gap-1 hover:text-emerald-600 transition-colors font-medium text-slate-700"
                  title="Call member"
                >
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span>{member.mobile_number}</span>
                </a>
                {member.email && (
                  <span className="flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    {member.email}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  Joined: {member.joining_date}
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[11px]">
                  {member.category} • {member.gender}
                </span>
              </div>
            </div>
          </div>

          {/* Header Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 self-stretch md:self-auto justify-end">
            <button
              onClick={() => onOpenReminderModal(member)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Reminders</span>
            </button>

            {!member.is_archived && (
              <>
                <button
                  onClick={() => onOpenRenewalModal(member)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-2xs shadow-emerald-600/30 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Renew Plan</span>
                </button>

                <button
                  onClick={() => onOpenPaymentModal(member.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors shadow-2xs cursor-pointer"
                >
                  <Receipt className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Record Payment</span>
                </button>
              </>
            )}

            <button
              onClick={() => setIsEditOpen(true)}
              className="p-2 text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
              title="Edit Member Information"
            >
              <Edit className="w-4 h-4" />
            </button>

            <button
              onClick={() => setIsArchiveConfirmOpen(true)}
              className="p-2 text-slate-400 hover:text-rose-600 bg-white border border-slate-200 hover:bg-rose-50 rounded-lg transition-colors"
              title={member.is_archived ? 'Restore Member' : 'Archive Member'}
            >
              <Archive className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Live Status and Financial Highlight Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
              Membership Plan
            </span>
            <p className="text-sm font-bold text-slate-800">{member.current_plan_name || 'No Active Plan'}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {member.membership_start_date ? `Since ${member.membership_start_date}` : 'Awaiting plan subscription'}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
              Membership Status
            </span>
            <div className="mt-1">
              <StatusBadge status={member.membership_status} daysUntilExpiry={member.days_until_expiry} />
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Expires: <span className="font-semibold text-slate-700">{member.membership_expiry_date || 'N/A'}</span>
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
              Total Fees Paid
            </span>
            <p className="text-base font-black text-emerald-700 font-mono">
              ₹{Number(member.total_paid).toFixed(2)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Total due: ₹{Number(member.total_due).toFixed(2)}</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
              Outstanding Balance
            </span>
            <p className={`text-base font-black font-mono ${Number(member.outstanding_balance) > 0 ? 'text-rose-600' : 'text-slate-800'}`}>
              ₹{Number(member.outstanding_balance).toFixed(2)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {Number(member.outstanding_balance) > 0 ? 'Pending payment collection' : 'All fees settled'}
            </p>
          </div>
        </div>

        {member.notes && (
          <div className="p-3.5 rounded-xl bg-amber-50/50 border border-amber-200/60 text-xs">
            <span className="font-bold text-amber-800">Administrative Notes: </span>
            <span className="text-amber-900/90">{member.notes}</span>
          </div>
        )}
      </div>

      {/* Two Column Section: Periods History & Payments Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Membership Periods / Renewals Audit Log */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="flex items-center justify-between p-5 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Dumbbell className="w-4 h-4 text-emerald-600" />
              <h3 className="text-sm font-bold text-slate-800">Membership Periods & Renewals</h3>
            </div>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
              {member.periods?.length || 0} periods recorded
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-2.5 px-4">Plan Name</th>
                  <th className="py-2.5 px-4">Start Date</th>
                  <th className="py-2.5 px-4">Expiry Date</th>
                  <th className="py-2.5 px-4">Locked Fee</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {member.periods && member.periods.length > 0 ? (
                  member.periods.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-semibold text-slate-800">{p.plan_name}</td>
                      <td className="py-3 px-4 text-slate-600">{p.start_date}</td>
                      <td className="py-3 px-4 font-medium text-slate-800">{p.expiry_date}</td>
                      <td className="py-3 px-4 font-mono font-semibold text-slate-700">
                        ₹{Number(p.plan_fee_at_time).toFixed(2)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={p.status} />
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      No membership subscription periods found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Payments Ledger */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="flex items-center justify-between p-5 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-emerald-600" />
              <h3 className="text-sm font-bold text-slate-800">Financial Payments Ledger</h3>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                Protected Ledger
              </span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                {member.payments?.length || 0} transactions
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-2.5 px-4">Receipt #</th>
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Paid</th>
                  <th className="py-2.5 px-4">Balance</th>
                  <th className="py-2.5 px-4">Method</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {member.payments && member.payments.length > 0 ? (
                  member.payments.map((pay: any) => (
                    <tr key={pay.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-800">{pay.receipt_number}</td>
                      <td className="py-3 px-4 text-slate-600">{pay.payment_date}</td>
                      <td className="py-3 px-4 font-mono font-bold text-emerald-700">
                        ₹{Number(pay.amount_paid).toFixed(2)}
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-slate-600">
                        ₹{Number(pay.balance_due).toFixed(2)}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium text-[11px]">
                          {pay.payment_method}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenReceiptModal(pay.id)}
                            className="p-1 text-slate-500 hover:text-emerald-600 rounded hover:bg-slate-100 cursor-pointer"
                            title="Print / View Receipt"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadPdf(pay.id, pay.receipt_number)}
                            className="p-1 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100 cursor-pointer"
                            title="Download PDF"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No payment transactions recorded for this member.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Edit Profile Modal */}
      {isEditOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between p-5 bg-slate-900 text-white">
              <h3 className="text-base font-bold">Edit Member Information</h3>
              <button onClick={() => setIsEditOpen(false)} className="p-1 text-slate-400 hover:text-white rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdate} className="p-6 space-y-4">
              <PhotoUpload currentPhotoUrl={editPhotoUrl} onPhotoUploaded={setEditPhotoUrl} />

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number</label>
                  <input
                    type="tel"
                    required
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 bg-white"
                  >
                    <option value="Adult">Adult</option>
                    <option value="Student">Student</option>
                    <option value="Senior">Senior</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Gender</label>
                  <select
                    value={editGender}
                    onChange={(e) => setEditGender(e.target.value)}
                    className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 bg-white"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Emergency Contact</label>
                <input
                  type="text"
                  value={editEmergency}
                  onChange={(e) => setEditEmergency(e.target.value)}
                  className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsEditOpen(false)}
                  disabled={isUpdating}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="inline-flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors"
                >
                  {isUpdating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Edit className="w-4 h-4" />}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Archiving / Unarchiving */}
      <ConfirmModal
        isOpen={isArchiveConfirmOpen}
        title={member.is_archived ? `Restore Member: ${member.full_name}` : `Archive Member: ${member.full_name}`}
        message={
          member.is_archived
            ? 'Restore this member back to the active directory?'
            : 'Archiving hides the member from regular active lists while permanently retaining all past membership periods, fee payments, and receipt records.'
        }
        confirmLabel={member.is_archived ? 'Restore' : 'Archive Member'}
        isDestructive={!member.is_archived}
        isLoading={isArchiving}
        onConfirm={handleArchiveToggle}
        onCancel={() => setIsArchiveConfirmOpen(false)}
      />

      {/* Confirmation Modal for Photo Removal */}
      <ConfirmModal
        isOpen={isRemovePhotoOpen}
        title="Remove Member Photo"
        message="Are you sure you want to permanently delete this member's profile photo from Cloudinary storage? The member will revert to the default avatar."
        confirmLabel="Remove Photo"
        isDestructive={true}
        isLoading={isRemovingPhoto}
        onConfirm={handleDeletePhoto}
        onCancel={() => setIsRemovePhotoOpen(false)}
      />
    </div>
  );
};
