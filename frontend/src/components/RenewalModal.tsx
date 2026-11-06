import React, { useState, useEffect } from 'react';
import { X, RefreshCw, AlertCircle, Loader2, Dumbbell, Receipt } from 'lucide-react';
import { format, parseISO, addDays } from 'date-fns';
import api from '../api/client';
import { Member, MembershipPlan } from '../types';

interface RenewalModalProps {
  member: Member | null;
  isOpen: boolean;
  onClose: () => void;
  onRenewed: () => void;
}

export const RenewalModal: React.FC<RenewalModalProps> = ({
  member,
  isOpen,
  onClose,
  onRenewed,
}) => {
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  // Payment
  const [recordPayment, setRecordPayment] = useState<boolean>(true);
  const [amountPaid, setAmountPaid] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'UPI' | 'Bank Transfer' | 'Card' | 'Other'>('UPI');
  const [transactionReference, setTransactionReference] = useState<string>('');

  // Outstanding balance handling
  const [carryForward, setCarryForward] = useState<boolean>(false);
  const [acknowledgeOutstanding, setAcknowledgeOutstanding] = useState<boolean>(false);

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const isStudentOrLady =
    member?.gender === 'Female' ||
    member?.category?.toLowerCase().includes('student') ||
    member?.category?.toLowerCase().includes('lad');

  const tierName = isStudentOrLady ? 'STUDENTS_AND_LADIES' : 'ADULT_MEN';

  const tierPlans = plans.filter((p) => {
    if (tierName === 'STUDENTS_AND_LADIES') {
      return p.name.includes('Students & Ladies');
    }
    return p.name.includes('Adult Men');
  });
  const visiblePlans = tierPlans.length > 0 ? tierPlans : plans;

  useEffect(() => {
    if (isOpen && member) {
      const fetchPlans = async () => {
        try {
          const res = await api.get('/plans');
          const allPlans: MembershipPlan[] = res.data;
          setPlans(allPlans);

          const filtered = allPlans.filter((p) => {
            if (isStudentOrLady) {
              return p.name.includes('Students & Ladies');
            }
            return p.name.includes('Adult Men');
          });
          const targetPool = filtered.length > 0 ? filtered : allPlans;

          if (targetPool.length > 0) {
            const defaultPlan =
              targetPool.find((p) => member.current_plan_name && p.name.split(' ')[0] === member.current_plan_name.split(' ')[0]) ||
              targetPool[0];
            setSelectedPlanId(defaultPlan.id.toString());
            setAmountPaid(defaultPlan.fee.toString());
          }
        } catch (err) {
          console.error('Failed to load plans:', err);
        }
      };
      fetchPlans();

      // Compute initial renewal start date:
      // If currently active or expiring soon, extend from current expiry date + 1 day
      // If already expired or no plan, start from today!
      const todayStr = format(new Date(), 'yyyy-MM-dd');
      if (
        member.membership_expiry_date &&
        (member.membership_status === 'ACTIVE' || member.membership_status === 'EXPIRING_SOON')
      ) {
        try {
          const currentExpiry = parseISO(member.membership_expiry_date);
          const nextDay = addDays(currentExpiry, 1);
          setStartDate(format(nextDay, 'yyyy-MM-dd'));
        } catch {
          setStartDate(todayStr);
        }
      } else {
        setStartDate(todayStr);
      }
    }
  }, [isOpen, member, isStudentOrLady]);

  const handlePlanChange = (planId: string) => {
    setSelectedPlanId(planId);
    const plan = plans.find((p) => p.id.toString() === planId);
    if (plan) {
      setAmountPaid(plan.fee.toString());
    }
  };

  if (!isOpen || !member) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlanId) {
      setError('Please select a membership plan.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const payload: any = {
        plan_id: parseInt(selectedPlanId, 10),
        start_date: startDate,
        notes: notes.trim() || undefined,
        record_payment: recordPayment,
        carry_forward_balance: carryForward,
        resolve_outstanding_confirmed: acknowledgeOutstanding || carryForward,
      };

      if (recordPayment && amountPaid) {
        payload.amount_paid = parseFloat(amountPaid);
        payload.payment_method = paymentMethod;
        payload.transaction_reference = transactionReference.trim() || undefined;
      }

      await api.post(`/members/${member.id}/renew`, payload);
      onRenewed();
      onClose();
    } catch (err: any) {
      console.error('Renewal failed:', err);
      setError(err.response?.data?.detail || 'Failed to renew membership.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between p-5 bg-slate-900 text-white">
          <div className="flex items-center gap-2.5">
            <RefreshCw className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="text-base font-bold">Renew Membership</h3>
              <p className="text-xs text-slate-400">{member.full_name} ({member.member_code})</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="flex items-center gap-2 p-3 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Current Membership Context */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500">Current Plan:</span>
              <span className="font-semibold text-slate-800">{member.current_plan_name || 'None'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Current Expiry:</span>
              <span className="font-semibold text-slate-800">{member.membership_expiry_date || 'N/A'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Status:</span>
              <span className="font-bold text-emerald-700">{member.membership_status}</span>
            </div>
          </div>

          {/* Outstanding Balance Warning & Carry Forward Options */}
          {Number(member.outstanding_balance) > 0 && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs space-y-2">
              <div className="flex items-center gap-2 text-amber-900 font-semibold">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Unpaid Balance Detected: ₹{Number(member.outstanding_balance).toLocaleString('en-IN')}</span>
              </div>
              <p className="text-[11px] text-amber-800">
                Mode A protects unpaid records and will not purge them silently. Please select how to handle this balance:
              </p>
              <div className="space-y-1.5 pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-amber-950 font-medium">
                  <input
                    type="checkbox"
                    checked={carryForward}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setCarryForward(checked);
                      if (checked) {
                        setAcknowledgeOutstanding(true);
                        const plan = plans.find((p) => p.id.toString() === selectedPlanId);
                        const baseFee = plan ? Number(plan.fee) : 0;
                        setAmountPaid((baseFee + Number(member.outstanding_balance)).toFixed(2));
                      } else {
                        const plan = plans.find((p) => p.id.toString() === selectedPlanId);
                        if (plan) setAmountPaid(plan.fee.toString());
                      }
                    }}
                    className="rounded border-amber-400 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Carry forward balance into this renewal (Adds ₹{Number(member.outstanding_balance).toFixed(2)} to total due)</span>
                </label>

                {!carryForward && (
                  <label className="flex items-center gap-2 cursor-pointer text-amber-950">
                    <input
                      type="checkbox"
                      checked={acknowledgeOutstanding}
                      onChange={(e) => setAcknowledgeOutstanding(e.target.checked)}
                      className="rounded border-amber-400 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Acknowledge existing unpaid balance without carrying forward</span>
                  </label>
                )}
              </div>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Select Renewal Plan <span className="text-rose-500">*</span>
                </label>
                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  {isStudentOrLady ? 'Students & Ladies Tier' : 'Adult Men Tier'}
                </span>
              </div>
              <select
                required
                value={selectedPlanId}
                onChange={(e) => handlePlanChange(e.target.value)}
                className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 bg-white font-medium"
              >
                {visiblePlans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — ₹{Number(p.fee).toLocaleString('en-IN')}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Renewal Start Date <span className="text-rose-500">*</span>
                </label>
                <span className="text-[11px] text-slate-400">
                  {member.membership_status === 'ACTIVE' || member.membership_status === 'EXPIRING_SOON'
                    ? 'Extends from next day of expiry'
                    : 'Starts from selected date'}
                </span>
              </div>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
              <input
                type="text"
                placeholder="Optional renewal note"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Payment Section */}
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={recordPayment}
                  onChange={(e) => setRecordPayment(e.target.checked)}
                  className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                />
                <span>Record Fee Payment with Renewal</span>
              </label>
            </div>

            {recordPayment && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Amount Received (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required={recordPayment}
                    value={amountPaid}
                    onChange={(e) => setAmountPaid(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e: any) => setPaymentMethod(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 bg-white"
                  >
                    <option value="UPI">UPI</option>
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Card">Card</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Transaction Reference / UTR
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. UTR-9876543210"
                    value={transactionReference}
                    onChange={(e) => setTransactionReference(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-xs shadow-emerald-600/30 cursor-pointer"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              <span>{isLoading ? 'Processing Renewal...' : 'Confirm Renewal'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

