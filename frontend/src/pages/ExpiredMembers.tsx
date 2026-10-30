import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { UserX, MessageSquare, RotateCcw, AlertCircle, Users, Loader2 } from 'lucide-react';
import api from '../api/client';
import { Member } from '../types';

interface ExpiredMembersProps {
  onOpenRenewalModal: (member: Member) => void;
  onOpenReminderModal: (member: Member) => void;
}

export const ExpiredMembers: React.FC<ExpiredMembersProps> = ({
  onOpenRenewalModal,
  onOpenReminderModal,
}) => {
  const [members, setMembers] = useState<Member[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const fetchExpiredMembers = async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/members', { params: { status_filter: 'EXPIRED' } });
      setMembers(res.data);
    } catch (err) {
      console.error('Failed to load expired members:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchExpiredMembers();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-rose-100 text-rose-700">
              <UserX className="w-5 h-5" />
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Expired Memberships
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Members whose subscriptions have passed their expiry date without active renewal.
          </p>
        </div>

        <span className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 text-xs font-bold">
          {members.length} {members.length === 1 ? 'member' : 'members'} expired
        </span>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[10px] border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Member</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Previous Plan</th>
                <th className="py-3 px-4">Expired On</th>
                <th className="py-3 px-4">Elapsed</th>
                <th className="py-3 px-4">Outstanding Fee</th>
                <th className="py-3 px-4 text-right">Reactivation Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Checking expired memberships...
                  </td>
                </tr>
              ) : members.length > 0 ? (
                members.map((m) => (
                  <tr key={m.id} className="hover:bg-rose-50/20 transition-colors">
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
                          <Link to={`/members/${m.id}`} className="font-bold text-slate-900 hover:text-emerald-600">
                            {m.full_name}
                          </Link>
                          <p className="font-mono text-[10px] text-slate-400">{m.member_code}</p>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-800">{m.mobile_number}</p>
                      {m.email && <p className="text-[11px] text-slate-400">{m.email}</p>}
                    </td>

                    <td className="py-3.5 px-4 font-semibold text-slate-700">
                      {m.current_plan_name || 'N/A'}
                    </td>

                    <td className="py-3.5 px-4 font-bold text-rose-700">
                      {m.membership_expiry_date}
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                        {m.days_until_expiry ? `${Math.abs(m.days_until_expiry)} days ago` : 'Expired'}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      {Number(m.outstanding_balance) > 0 ? (
                        <span className="font-mono font-bold text-rose-600">
                          ₹{Number(m.outstanding_balance).toFixed(2)}
                        </span>
                      ) : (
                        <span className="text-slate-500">None</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => onOpenReminderModal(m)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Re-engage</span>
                        </button>

                        <button
                          onClick={() => onOpenRenewalModal(m)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-2xs cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Renew Pass</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <p className="font-semibold text-slate-700">No Expired Members</p>
                    <p className="text-xs text-slate-400 mt-1">All gym members currently hold active plans.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

