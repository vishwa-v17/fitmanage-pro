import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  CheckCircle2,
  Clock,
  UserX,
  AlertCircle,
  Receipt,
  TrendingUp,
  UserPlus,
  ArrowRight,
  RefreshCw,
  Calendar,
  CreditCard,
  Eye,
  MessageSquare
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import api from '../api/client';
import { DashboardSummary } from '../types';
import { StatusBadge } from '../components/StatusBadge';

interface DashboardProps {
  onOpenNewMemberModal: () => void;
  onOpenPaymentModal: () => void;
  onOpenReceiptModal: (paymentId: number) => void;
  onOpenReminderModal: (member: any) => void;
}

const STATUS_COLORS = {
  active: '#10b981', // emerald-500
  expiring_soon: '#f59e0b', // amber-500
  expired: '#ef4444', // rose-500
  no_plan: '#94a3b8', // slate-400
};

export const Dashboard: React.FC<DashboardProps> = ({
  onOpenNewMemberModal,
  onOpenPaymentModal,
  onOpenReceiptModal,
  onOpenReminderModal,
}) => {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboardData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.get('/dashboard/summary');
      setData(res.data);
    } catch (err: any) {
      console.error('Failed to load dashboard metrics:', err);
      setError('Unable to load live database metrics. Please refresh.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const pieData = data
    ? [
        { name: 'Active', value: data.status_distribution.active, color: STATUS_COLORS.active },
        { name: 'Expiring Soon', value: data.status_distribution.expiring_soon, color: STATUS_COLORS.expiring_soon },
        { name: 'Expired', value: data.status_distribution.expired, color: STATUS_COLORS.expired },
        { name: 'No Active Plan', value: data.status_distribution.no_plan, color: STATUS_COLORS.no_plan },
      ].filter((item) => item.value > 0)
    : [];

  return (
    <div className="space-y-6">
      {/* Top Header & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">Evolution Gym &amp; Fitness</h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">OVERVIEW</span>
          </div>
          <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>2nd Floor, Sagarnidhi Complex, Hosabettu, Kulai, Mangaluru – 575019</span>
            <a href="tel:7760024061" className="text-emerald-600 hover:text-emerald-700 font-semibold transition-colors">
              📞 7760024061
            </a>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchDashboardData}
            disabled={isLoading}
            className="p-2 text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors shadow-2xs"
            title="Refresh Live Data"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={onOpenPaymentModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
          >
            <Receipt className="w-4 h-4 text-emerald-600" />
            <span>Record Payment</span>
          </button>

          <button
            onClick={onOpenNewMemberModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-xs shadow-emerald-600/30 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Member</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={fetchDashboardData} className="underline font-bold text-rose-800">
            Retry
          </button>
        </div>
      )}

      {/* Primary KPI Grid (7 Stats) */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
        {/* Total Members */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Members</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-black text-slate-900">{isLoading ? '...' : data?.total_members ?? 0}</p>
          <span className="text-[10px] text-slate-400">Registered in database</span>
        </div>

        {/* Active Memberships */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-emerald-600 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Active</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-black text-emerald-700">{isLoading ? '...' : data?.active_memberships ?? 0}</p>
          <span className="text-[10px] text-emerald-600/80 font-medium">Valid subscriptions</span>
        </div>

        {/* Expiring in 7 Days */}
        <Link
          to="/expiring-soon"
          className="bg-white p-4 rounded-xl border border-amber-200 hover:border-amber-400 shadow-2xs transition-all group"
        >
          <div className="flex items-center justify-between text-amber-600 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 group-hover:text-amber-700">
              Expiring (7d)
            </span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-black text-amber-600">{isLoading ? '...' : data?.expiring_soon ?? 0}</p>
          <span className="text-[10px] text-amber-600 font-medium">Needs renewal reminder →</span>
        </Link>

        {/* Expired Memberships */}
        <Link
          to="/expired"
          className="bg-white p-4 rounded-xl border border-rose-200 hover:border-rose-400 shadow-2xs transition-all group"
        >
          <div className="flex items-center justify-between text-rose-600 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 group-hover:text-rose-700">
              Expired
            </span>
            <UserX className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-2xl font-black text-rose-600">{isLoading ? '...' : data?.expired_memberships ?? 0}</p>
          <span className="text-[10px] text-rose-500 font-medium">Overdue renewals →</span>
        </Link>

        {/* Outstanding Fees */}
        <Link
          to="/outstanding"
          className="bg-white p-4 rounded-xl border border-red-200 hover:border-red-400 shadow-2xs transition-all group"
        >
          <div className="flex items-center justify-between text-red-600 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 group-hover:text-red-700">
              Outstanding
            </span>
            <AlertCircle className="w-4 h-4 text-red-500" />
          </div>
          <p className="text-xl font-black text-red-600">
            ₹{isLoading ? '...' : Number(data?.outstanding_fees ?? 0).toLocaleString('en-IN')}
          </p>
          <span className="text-[10px] text-red-500 font-medium">Unpaid balances →</span>
        </Link>

        {/* Payments Today */}
        <div className="bg-emerald-50/50 p-4 rounded-xl border border-emerald-200 shadow-2xs">
          <div className="flex items-center justify-between text-emerald-800 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Today</span>
            <CreditCard className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl font-black text-emerald-800">
            ₹{isLoading ? '...' : Number(data?.payments_today ?? 0).toLocaleString('en-IN')}
          </p>
          <span className="text-[10px] text-emerald-700 font-medium">Collected today</span>
        </div>

        {/* Payments This Month */}
        <div className="bg-slate-900 text-white p-4 rounded-xl border border-slate-800 shadow-md">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">This Month</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-xl font-black text-white">
            ₹{isLoading ? '...' : Number(data?.payments_this_month ?? 0).toLocaleString('en-IN')}
          </p>
          <span className="text-[10px] text-emerald-400 font-medium">Monthly revenue</span>
        </div>
      </div>

      {/* Visual Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Revenue Chart */}
        <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Monthly Revenue Trend (Last 6 Months)</h3>
              <p className="text-xs text-slate-400">Actual collections from recorded payments</p>
            </div>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">INR (₹)</span>
          </div>

          <div className="h-64 w-full">
            {isLoading ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">Loading chart...</div>
            ) : data?.monthly_revenue && data.monthly_revenue.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.monthly_revenue} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(val) => `₹${val}`}
                  />
                  <Tooltip
                    formatter={(value: any) => [`₹${Number(value).toLocaleString('en-IN')}`, 'Revenue']}
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                  />
                  <Bar dataKey="amount" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">No revenue data yet</div>
            )}
          </div>
        </div>

        {/* Membership Status Distribution */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Membership Status Breakdown</h3>
            <p className="text-xs text-slate-400">Calculated automatically from database dates</p>
          </div>

          <div className="h-56 w-full my-auto">
            {isLoading ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">Loading chart...</div>
            ) : pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={75}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">No members registered</div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
              <span className="text-slate-600">Active ({data?.status_distribution.active ?? 0})</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
              <span className="text-slate-600">Expiring ({data?.status_distribution.expiring_soon ?? 0})</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
              <span className="text-slate-600">Expired ({data?.status_distribution.expired ?? 0})</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400"></span>
              <span className="text-slate-600">No Plan ({data?.status_distribution.no_plan ?? 0})</span>
            </div>
          </div>
        </div>
      </div>

      {/* Two Column Tables: Recent Transactions & Recent Members */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Transactions */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="flex items-center justify-between p-5 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Recent Payment Transactions</h3>
              <p className="text-xs text-slate-400">Confirmed receipts saved in database</p>
            </div>
            <Link to="/payments" className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 hover:text-emerald-700">
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-2.5 px-4">Receipt</th>
                  <th className="py-2.5 px-4">Member</th>
                  <th className="py-2.5 px-4">Amount</th>
                  <th className="py-2.5 px-4">Method</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">Loading payments...</td>
                  </tr>
                ) : data?.recent_transactions && data.recent_transactions.length > 0 ? (
                  data.recent_transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-800">{tx.receipt_number}</td>
                      <td className="py-3 px-4 font-medium text-slate-700">{tx.member_name}</td>
                      <td className="py-3 px-4 font-bold text-emerald-700 font-mono">
                        ₹{Number(tx.amount_paid).toFixed(2)}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium text-[11px]">
                          {tx.payment_method}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => onOpenReceiptModal(tx.id)}
                          className="inline-flex items-center gap-1 text-slate-600 hover:text-emerald-600 font-semibold cursor-pointer"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          <span>Receipt</span>
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">No payment transactions recorded yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recently Registered Members */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="flex items-center justify-between p-5 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Recently Registered Members</h3>
              <p className="text-xs text-slate-400">Newly added gym member profiles</p>
            </div>
            <Link to="/members" className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 hover:text-emerald-700">
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {isLoading ? (
              <div className="py-8 text-center text-xs text-slate-400">Loading members...</div>
            ) : data?.recent_members && data.recent_members.length > 0 ? (
              data.recent_members.map((m) => (
                <div key={m.id} className="flex items-center justify-between p-3.5 hover:bg-slate-50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-slate-100 overflow-hidden border border-slate-200 shrink-0 flex items-center justify-center">
                      {m.photo_url ? (
                        <img src={m.photo_url} alt={m.full_name} className="w-full h-full object-cover" />
                      ) : (
                        <Users className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                    <div>
                      <Link to={`/members/${m.id}`} className="text-xs font-bold text-slate-800 hover:text-emerald-600">
                        {m.full_name}
                      </Link>
                      <p className="text-[11px] text-slate-400">
                        <span className="font-mono font-medium text-slate-500">{m.member_code}</span> • {m.mobile_number}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-slate-600 px-2 py-0.5 rounded bg-slate-100">
                      {m.plan_name || 'No Plan'}
                    </span>
                    <Link
                      to={`/members/${m.id}`}
                      className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200"
                      title="View Member Profile"
                    >
                      <Eye className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-xs text-slate-400">No members registered yet.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

