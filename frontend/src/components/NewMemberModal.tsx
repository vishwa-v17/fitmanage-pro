import React, { useState, useEffect } from 'react';
import { X, UserPlus, Dumbbell, Receipt, AlertCircle, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import api from '../api/client';
import { MembershipPlan } from '../types';
import { PhotoUpload } from './PhotoUpload';

interface NewMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  onMemberCreated: () => void;
}

export const NewMemberModal: React.FC<NewMemberModalProps> = ({
  isOpen,
  onClose,
  onMemberCreated,
}) => {
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [category, setCategory] = useState<'Adult' | 'Student' | 'Ladies' | 'Senior' | 'Other'>('Adult');
  const [pricingTierSelection, setPricingTierSelection] = useState<'Adult Men' | 'Students' | 'Ladies'>('Adult Men');
  const [joiningDate, setJoiningDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [photoUrl, setPhotoUrl] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [notes, setNotes] = useState('');

  // Initial plan selection
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [planStartDate, setPlanStartDate] = useState(format(new Date(), 'yyyy-MM-dd'));

  // Initial payment
  const [recordInitialPayment, setRecordInitialPayment] = useState<boolean>(true);
  const [paymentAmount, setPaymentAmount] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'UPI' | 'Bank Transfer' | 'Card' | 'Other'>('UPI');
  const [paymentReference, setPaymentReference] = useState('');

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Determine pricing tier
  const isStudentOrLady = pricingTierSelection === 'Students' || pricingTierSelection === 'Ladies' || gender === 'Female' || category === 'Student' || category === 'Ladies';
  const activeTierName = isStudentOrLady ? 'STUDENTS_AND_LADIES' : 'ADULT_MEN';

  // Filter plans based on member pricing tier
  const tierPlans = plans.filter((p) => {
    if (activeTierName === 'STUDENTS_AND_LADIES') {
      return p.name.includes('Students & Ladies');
    }
    return p.name.includes('Adult Men');
  });
  const visiblePlans = tierPlans.length > 0 ? tierPlans : plans;

  useEffect(() => {
    if (isOpen) {
      const fetchPlans = async () => {
        try {
          const res = await api.get('/plans');
          setPlans(res.data);
        } catch (err) {
          console.error('Failed to load plans:', err);
        }
      };
      fetchPlans();
    }
  }, [isOpen]);

  // When visible plans change or open, auto-select corresponding plan
  useEffect(() => {
    if (visiblePlans.length > 0) {
      const currentSelected = visiblePlans.find((p) => p.id.toString() === selectedPlanId);
      if (!currentSelected) {
        setSelectedPlanId(visiblePlans[0].id.toString());
        setPaymentAmount(visiblePlans[0].fee.toString());
      }
    }
  }, [activeTierName, visiblePlans, selectedPlanId]);

  const handleTierChange = (val: 'Adult Men' | 'Students' | 'Ladies') => {
    setPricingTierSelection(val);
    if (val === 'Adult Men') {
      setCategory('Adult');
      setGender('Male');
    } else if (val === 'Students') {
      setCategory('Student');
    } else if (val === 'Ladies') {
      setCategory('Ladies');
      setGender('Female');
    }
  };

  const handlePhoneChange = (val: string) => {
    let cleaned = val.replace(/[^\d+]/g, '');
    if (cleaned.startsWith('+91')) cleaned = cleaned.slice(3);
    else if (cleaned.startsWith('91') && cleaned.length > 10) cleaned = cleaned.slice(2);
    cleaned = cleaned.replace(/\D/g, '').slice(0, 10);
    setMobileNumber(cleaned);
  };

  // When selected plan changes, auto-update paymentAmount
  const handlePlanChange = (planId: string) => {
    setSelectedPlanId(planId);
    const plan = plans.find((p) => p.id.toString() === planId);
    if (plan) {
      setPaymentAmount(plan.fee.toString());
    }
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fullName.trim()) {
      setError('Member full name is required.');
      return;
    }
    if (!mobileNumber.trim()) {
      setError('Mobile number is required.');
      return;
    }
    if (mobileNumber.length !== 10) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    setIsLoading(true);

    try {
      const payload: any = {
        full_name: fullName.trim(),
        mobile_number: `+91 ${mobileNumber}`,
        email: email.trim() || null,
        gender,
        category: category === 'Ladies' ? 'Adult' : category,
        joining_date: joiningDate,
        photo_url: photoUrl || null,
        emergency_contact: emergencyContact.trim() || null,
        notes: notes.trim() || null,
      };

      if (selectedPlanId) {
        payload.plan_id = parseInt(selectedPlanId, 10);
        payload.plan_start_date = planStartDate;

        if (recordInitialPayment && paymentAmount) {
          payload.initial_payment_amount = parseFloat(paymentAmount);
          payload.initial_payment_method = paymentMethod;
          payload.initial_payment_reference = paymentReference.trim() || null;
        }
      }

      await api.post('/members', payload);
      onMemberCreated();
      onClose();
    } catch (err: any) {
      console.error('Create member failed:', err);
      const detail = err.response?.data?.detail;
      if (typeof detail === 'string') {
        setError(detail);
      } else if (Array.isArray(detail)) {
        setError(detail.map((d: any) => `${d.loc ? d.loc.slice(-1)[0] : 'field'}: ${d.msg}`).join(', '));
      } else if (err.message?.includes('Network Error')) {
        setError('Network Error / Server is restarting or database connection failed. Please check Neon database tables.');
      } else {
        setError(err.message || 'Failed to register member. Please check form details.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-8">
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white">
          <div className="flex items-center gap-2.5">
            <UserPlus className="w-5 h-5 text-emerald-400" />
            <h3 className="text-base font-bold">Register New Gym Member</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {error && (
            <div className="flex items-center gap-2 p-3 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Member Photo & Basic Details */}
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 border-b border-slate-100 pb-6">
            <PhotoUpload currentPhotoUrl={photoUrl} onPhotoUploaded={setPhotoUrl} />

            <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Vikram Sharma"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mobile Number (India) <span className="text-rose-500">*</span>
                </label>
                <div className="flex rounded-lg shadow-2xs">
                  <span className="inline-flex items-center px-2.5 text-xs font-semibold text-slate-700 bg-slate-100 border border-r-0 border-slate-300 rounded-l-lg select-none">
                    +91
                  </span>
                  <input
                    type="tel"
                    required
                    placeholder="10-digit number e.g. 7760024061"
                    maxLength={10}
                    value={mobileNumber}
                    onChange={(e) => handlePhoneChange(e.target.value)}
                    className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-r-lg focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Address (Optional)
                </label>
                <input
                  type="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Member Category <span className="text-rose-500">*</span>
                </label>
                <select
                  value={pricingTierSelection}
                  onChange={(e: any) => handleTierChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 bg-white font-medium"
                >
                  <option value="Adult Men">Adult Men (₹900 / ₹2400 / ₹4500 / ₹8000)</option>
                  <option value="Students">Students (₹800 / ₹2200 / ₹4000 / ₹7000)</option>
                  <option value="Ladies">Ladies (₹800 / ₹2200 / ₹4000 / ₹7000)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Gender</label>
                <select
                  value={gender}
                  onChange={(e: any) => setGender(e.target.value)}
                  className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 bg-white"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Joining Date</label>
                <input
                  type="date"
                  value={joiningDate}
                  onChange={(e) => {
                    setJoiningDate(e.target.value);
                    setPlanStartDate(e.target.value);
                  }}
                  className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Emergency Contact</label>
                <input
                  type="text"
                  placeholder="Name & Contact phone"
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
          </div>

          {/* Membership Plan Selection */}
          <div className="space-y-4 border-b border-slate-100 pb-6">
            <div className="flex items-center gap-2">
              <Dumbbell className="w-4 h-4 text-emerald-600" />
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Initial Membership Subscription ({isStudentOrLady ? 'Students & Ladies' : 'Adult Men'})
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Select Plan</label>
                <select
                  value={selectedPlanId}
                  onChange={(e) => handlePlanChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 bg-white font-medium"
                >
                  <option value="">No Plan (Register Only)</option>
                  {visiblePlans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — ₹{Number(p.fee).toLocaleString('en-IN')}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Plan Start Date</label>
                <input
                  type="date"
                  value={planStartDate}
                  onChange={(e) => setPlanStartDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>
            </div>
          </div>

          {/* Initial Payment Record */}
          {selectedPlanId && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-emerald-600" />
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Record Initial Fee Payment
                  </h4>
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={recordInitialPayment}
                    onChange={(e) => setRecordInitialPayment(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Record payment now</span>
                </label>
              </div>

              {recordInitialPayment && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Amount Received (₹)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required={recordInitialPayment}
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(e.target.value)}
                      className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 font-mono font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Payment Method
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e: any) => setPaymentMethod(e.target.value)}
                      className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 bg-white"
                    >
                      <option value="UPI">UPI</option>
                      <option value="Cash">Cash</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Card">Card</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Reference / UTR #
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. UTR12345678"
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)}
                      className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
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
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
              <span>{isLoading ? 'Saving Record...' : 'Complete Registration'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

