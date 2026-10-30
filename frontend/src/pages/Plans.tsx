import React, { useState, useEffect } from 'react';
import { Dumbbell, Plus, Edit, CheckCircle2, AlertCircle, Clock, ShieldCheck, Loader2 } from 'lucide-react';
import api from '../api/client';
import { MembershipPlan } from '../types';
import { PlanModal } from '../components/PlanModal';

export const Plans: React.FC = () => {
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedPlan, setSelectedPlan] = useState<MembershipPlan | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);

  const fetchPlans = async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/plans', { params: { include_inactive: true } });
      setPlans(res.data);
    } catch (err) {
      console.error('Failed to load plans:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPlans();
  }, []);

  const handleEdit = (plan: MembershipPlan) => {
    setSelectedPlan(plan);
    setIsModalOpen(true);
  };

  const handleCreate = () => {
    setSelectedPlan(null);
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">Membership Plans</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure flexible monthly and annual plans. Modifying prices applies to future signups without altering past records.
          </p>
        </div>

        <button
          onClick={handleCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-xs shadow-emerald-600/30 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Custom Plan</span>
        </button>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-24 gap-3">
          <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
          <p className="text-xs text-slate-500 font-medium">Loading membership plans...</p>
        </div>
      ) : plans.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {plans.map((p) => (
            <div
              key={p.id}
              className={`bg-white rounded-2xl border p-6 flex flex-col justify-between transition-all ${
                p.is_active
                  ? 'border-slate-200 shadow-2xs hover:shadow-md hover:border-emerald-200'
                  : 'border-slate-200/60 bg-slate-50/50 opacity-70'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 font-bold">
                    <Dumbbell className="w-5 h-5 text-emerald-600" />
                  </div>
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                      p.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {p.is_active ? 'Active Plan' : 'Inactive'}
                  </span>
                </div>

                <h3 className="text-base font-bold text-slate-900">{p.name}</h3>
                <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    {p.duration_months} {p.duration_months === 1 ? 'Month' : 'Months'}
                    {p.duration_days > 0 ? ` + ${p.duration_days} days` : ''}
                  </span>
                </p>

                <div className="my-5">
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-black text-slate-900 font-mono">
                      ₹{Number(p.fee).toLocaleString('en-IN')}
                    </span>
                    <span className="text-xs text-slate-400">/ subscription</span>
                  </div>
                </div>

                {p.description && (
                  <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed mb-4">
                    {p.description}
                  </p>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[11px] text-slate-400">
                  Updated: {new Date(p.updated_at).toLocaleDateString()}
                </span>
                <button
                  onClick={() => handleEdit(p)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-emerald-600 transition-colors cursor-pointer"
                >
                  <Edit className="w-3.5 h-3.5" />
                  <span>Edit Plan</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
          <Dumbbell className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-800">No Membership Plans Configured</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Create membership plans (e.g. 1 Month, 3 Months, 6 Months, Annual) to subscribe members.
          </p>
          <button
            onClick={handleCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 rounded-lg"
          >
            <Plus className="w-4 h-4" />
            <span>Create First Plan</span>
          </button>
        </div>
      )}

      {/* Plan Modal */}
      <PlanModal
        plan={selectedPlan}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSaved={fetchPlans}
      />
    </div>
  );
};

