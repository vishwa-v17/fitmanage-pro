import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Receipt, MessageSquare, Phone, Users, Loader2 } from 'lucide-react';
import api from '../api/client';
import { Member } from '../types';

interface OutstandingFeesProps {
  onOpenPaymentModal: (memberId?: number) => void;
  onOpenReminderModal: (member: Member) => void;
}

export const OutstandingFees: React.FC<OutstandingFeesProps> = ({
  onOpenPaymentModal,
  onOpenReminderModal,
}) => {
  const [members, setMembers] = useState<Member[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const fetchOutstandingMembers = async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/members', { params: { status_filter: 'OUTSTANDING' } });
      setMembers(res.data);
    } catch (err) {
      console.error('Failed to load members with outstanding balance:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchOutstandingMembers();
  }, []);

  const totalOutstanding = members.reduce((sum, m) => sum + Number(m.outstanding_balance), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-rose-100 text-rose-700">
              <AlertCircle className="w-5 h-5" />
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Outstanding Fee Balances
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Members with pending balances. An expired membership and an unpaid balance are tracked separately.
          </p>
        </div>

        <div className="self-start sm:self-auto px-4 py-2 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 text-xs">
          <span className="font-semibold">Total Pending: </span>
          <span className="font-mono font-black text-sm text-rose-700">
            ₹{totalOutstanding.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </span>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[10px] border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Member</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Plan Name</th>
                <th className="py-3 px-4">Total Billed</th>
                <th className="py-3 px-4">Paid So Far</th>
                <th className="py-3 px-4">Balance Due</th>
                <th className="py-3 px-4 text-right">Settlement Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Calculating fee balances from payment history...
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
                      {m.current_plan_name || 'Custom Subscription'}
                    </td>

                    <td className="py-3.5 px-4 font-mono font-semibold text-slate-700">
                      ₹{Number(m.total_due).toFixed(2)}
                    </td>

                    <td className="py-3.5 px-4 font-mono font-bold text-emerald-700">
                      ₹{Number(m.total_paid).toFixed(2)}
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="font-mono font-black text-rose-600 text-sm">
                        ₹{Number(m.outstanding_balance).toFixed(2)}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => onOpenReminderModal(m)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>WhatsApp Reminder</span>
                        </button>

                        <button
                          onClick={() => onOpenPaymentModal(m.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors shadow-2xs cursor-pointer"
                        >
                          <Receipt className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Collect Balance</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <p className="font-semibold text-slate-700">Zero Outstanding Balances</p>
                    <p className="text-xs text-slate-400 mt-1">All registered members have cleared their fees in full.</p>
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

