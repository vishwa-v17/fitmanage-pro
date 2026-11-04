import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  Download,
  Calendar,
  CreditCard,
  Users,
  AlertCircle,
  FileSpreadsheet,
  ShieldAlert,
  ArrowUpRight,
  TrendingUp,
  Clock,
  CheckCircle2,
  Filter
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';
import api from '../api/client';
import { ReportsSummary, AuditLog } from '../types';

const METHOD_COLORS = ['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#ec4899'];
const STATUS_COLORS = ['#10b981', '#f59e0b', '#ef4444', '#64748b'];

export const Reports: React.FC = () => {
  const [summary, setSummary] = useState<ReportsSummary | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isExportingCollections, setIsExportingCollections] = useState(false);
  const [isExportingMembers, setIsExportingMembers] = useState(false);
  const [auditActionFilter, setAuditActionFilter] = useState('');

  const fetchReportsData = async () => {
    try {
      setIsLoading(true);
      const [sumRes, logsRes] = await Promise.all([
        api.get<ReportsSummary>('/reports/summary'),
        api.get<AuditLog[]>('/reports/audit-logs?limit=50')
      ]);
      setSummary(sumRes.data);
      setAuditLogs(logsRes.data);
    } catch (err) {
      console.error('Failed to load reports data', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchReportsData();
  }, []);

  const handleDownloadCollectionsCsv = async () => {
    try {
      setIsExportingCollections(true);
      const res = await api.get('/reports/collections/csv', {
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `collections_report_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      alert('Failed to export collections CSV');
    } finally {
      setIsExportingCollections(false);
    }
  };

  const handleDownloadMembersCsv = async () => {
    try {
      setIsExportingMembers(true);
      const res = await api.get('/reports/members/csv', {
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `members_report_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      alert('Failed to export members CSV');
    } finally {
      setIsExportingMembers(false);
    }
  };

  const filteredLogs = auditActionFilter
    ? auditLogs.filter((log) => log.action === auditActionFilter)
    : auditLogs;

  const paymentMethodData = summary?.payment_method_breakdown
    ? Object.entries(summary.payment_method_breakdown).map(([name, value]) => ({
        name,
        value: Number(value)
      }))
    : [];

  const memberStatusData = summary
    ? [
        { name: 'Active', value: summary.active_count },
        { name: 'Expiring Soon', value: summary.expiring_soon_count },
        { name: 'Expired', value: summary.expired_count }
      ].filter((item) => item.value > 0)
    : [];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
            <BarChart3 className="w-6 h-6 text-emerald-600" />
            Financial Reports & Analytics
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Real-time database collections, revenue trends, member status breakdowns, and CSV exports.
          </p>
        </div>

        {summary && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium shadow-2xs self-start sm:self-auto bg-slate-900 text-slate-100 border-slate-800">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>Active Retention: <strong>{summary.retention_mode === 'CURRENT_CYCLE_ONLY' ? 'Mode A (Current Cycle)' : 'Mode B (Full History)'}</strong></span>
          </div>
        )}
      </div>

      {/* Mode A / Mode B Notice on Reports */}
      {summary?.retention_mode === 'CURRENT_CYCLE_ONLY' && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-3">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p>
            <strong>Note on Mode A:</strong> Reports accurately reflect active database records. In Current Cycle Only mode, older settled payments from previous cycles have been replaced upon renewal and are no longer in the active ledger.
          </p>
        </div>
      )}

      {/* Top Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Collected Today</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">
            ₹{Number(summary?.today_collections || 0).toLocaleString('en-IN')}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Live daily receipts</span>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">This Month</span>
            <Calendar className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">
            ₹{Number(summary?.current_month_collections || 0).toLocaleString('en-IN')}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Month-to-date collections</span>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Recorded</span>
            <CreditCard className="w-4 h-4 text-purple-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">
            ₹{Number(summary?.total_collections || 0).toLocaleString('en-IN')}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Cumulative live receipts</span>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Outstanding Dues</span>
            <AlertCircle className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-bold text-rose-600 mt-2">
            ₹{Number(summary?.outstanding_total || 0).toLocaleString('en-IN')}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Uncollected balances</span>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Daily Collections Bar Chart */}
        <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <h2 className="text-base font-semibold text-slate-900 mb-1">Collections Trend (Last 30 Days)</h2>
          <p className="text-xs text-slate-500 mb-4">Daily fee payments recorded in database</p>
          
          <div className="h-64">
            {summary?.daily_collections ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.daily_collections}>
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} interval={4} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(val) => `₹${val}`} />
                  <Tooltip
                    formatter={(value: any) => [`₹${Number(value).toLocaleString('en-IN')}`, 'Collected']}
                    labelFormatter={(label) => `Date: ${label}`}
                  />
                  <Bar dataKey="amount" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400">Loading trend...</div>
            )}
          </div>
        </div>

        {/* Payment Methods Breakdown */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
          <h2 className="text-base font-semibold text-slate-900 mb-1">Payment Methods</h2>
          <p className="text-xs text-slate-500 mb-4">Revenue distribution by channel</p>

          <div className="h-64 flex flex-col justify-center">
            {paymentMethodData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentMethodData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {paymentMethodData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={METHOD_COLORS[index % METHOD_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: any) => [`₹${Number(value).toLocaleString('en-IN')}`, 'Amount']} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 text-xs">No transactions recorded yet</div>
            )}
          </div>
        </div>
      </div>

      {/* CSV Export Quick Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Collections Export</h3>
              <p className="text-xs text-slate-500">Download all receipt numbers, amounts, dates, and payment methods in CSV.</p>
            </div>
          </div>
          <button
            onClick={handleDownloadCollectionsCsv}
            disabled={isExportingCollections}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 text-white rounded-lg text-xs font-medium hover:bg-slate-800 transition-colors shrink-0 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            {isExportingCollections ? 'Exporting...' : 'Export CSV'}
          </button>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Members & Roster Export</h3>
              <p className="text-xs text-slate-500">Download all member details, plans, dues, and statuses in CSV.</p>
            </div>
          </div>
          <button
            onClick={handleDownloadMembersCsv}
            disabled={isExportingMembers}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 text-white rounded-lg text-xs font-medium hover:bg-slate-800 transition-colors shrink-0 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            {isExportingMembers ? 'Exporting...' : 'Export CSV'}
          </button>
        </div>
      </div>

      {/* Immutable Audit Logs Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Administrative Audit Trail</h2>
            <p className="text-xs text-slate-500">Immutable ledger of renewals, mode changes, and Mode A payment purges</p>
          </div>

          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={auditActionFilter}
              onChange={(e) => setAuditActionFilter(e.target.value)}
              className="text-xs py-1.5 px-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none"
            >
              <option value="">All Operations</option>
              <option value="RETENTION_MODE_CHANGED">Mode Changes</option>
              <option value="MEMBERSHIP_RENEWED">Renewals</option>
              <option value="PAYMENT_PURGED_CYCLE">Mode A Purges</option>
              <option value="MEMBER_ARCHIVED">Archivals</option>
            </select>
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">No audit records match the current filter.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-100/60 text-slate-700 font-semibold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4">Timestamp</th>
                  <th className="py-2.5 px-4">Action</th>
                  <th className="py-2.5 px-4">Entity</th>
                  <th className="py-2.5 px-4">Performed By</th>
                  <th className="py-2.5 px-4">Operation Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-semibold ${
                        log.action === 'PAYMENT_PURGED_CYCLE'
                          ? 'bg-amber-100 text-amber-800 border border-amber-200'
                          : log.action === 'RETENTION_MODE_CHANGED'
                          ? 'bg-purple-100 text-purple-800 border border-purple-200'
                          : log.action === 'MEMBERSHIP_RENEWED'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : 'bg-slate-100 text-slate-700'
                      }`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-700">{log.entity_type}</td>
                    <td className="py-2.5 px-4 text-slate-600">{log.performed_by_name || 'System Admin'}</td>
                    <td className="py-2.5 px-4 text-slate-800 max-w-md truncate" title={log.details || ''}>
                      {log.details || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
