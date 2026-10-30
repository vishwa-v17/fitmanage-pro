import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Receipt,
  Search,
  Filter,
  Plus,
  Printer,
  Download,
  Calendar,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  FileText,
  Loader2
} from 'lucide-react';
import api from '../api/client';
import { Payment } from '../types';

interface PaymentsPageProps {
  onOpenPaymentModal: () => void;
  onOpenReceiptModal: (paymentId: number) => void;
}

export const Payments: React.FC<PaymentsPageProps> = ({
  onOpenPaymentModal,
  onOpenReceiptModal,
}) => {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [methodFilter, setMethodFilter] = useState<string>('ALL');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  const fetchPayments = async () => {
    setIsLoading(true);
    try {
      const params: any = {};
      if (search.trim()) params.search = search.trim();
      if (methodFilter !== 'ALL') params.payment_method = methodFilter;
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;

      const res = await api.get('/payments', { params });
      setPayments(res.data);
    } catch (err) {
      console.error('Failed to load payments:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const delayDebounce = setTimeout(() => {
      fetchPayments();
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [search, methodFilter, startDate, endDate]);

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
      console.error('PDF download error:', err);
      alert('Failed to download PDF receipt.');
    }
  };

  const totalCollected = payments.reduce((sum, p) => sum + Number(p.amount_paid), 0);

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">Payments & Receipts</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Audit trail of membership fees, payment receipts, and balance reconciliations.
          </p>
        </div>

        <button
          onClick={onOpenPaymentModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-xs shadow-emerald-600/30 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Record New Payment</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {/* Search input */}
          <div className="relative md:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
            <input
              type="text"
              placeholder="Search receipt #, member name, member code (MEM-0001)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs text-slate-800 bg-slate-50 border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Payment Method filter */}
          <div>
            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs text-slate-700 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
            >
              <option value="ALL">All Payment Methods</option>
              <option value="UPI">UPI</option>
              <option value="Cash">Cash</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Card">Card</option>
              <option value="Other">Other</option>
            </select>
          </div>

          {/* Date range shortcut / clear */}
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-2 py-2 text-xs text-slate-700 bg-white border border-slate-300 rounded-lg"
              title="From Date"
            />
            <span className="text-slate-400 text-xs">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-2 py-2 text-xs text-slate-700 bg-white border border-slate-300 rounded-lg"
              title="To Date"
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
          <span className="text-slate-500 font-medium">
            Found <span className="font-bold text-slate-800">{payments.length}</span> payment records
          </span>
          <span className="font-mono font-bold text-slate-800">
            Total Filtered Collections: <span className="text-emerald-700 font-black">₹{totalCollected.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </span>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[10px] border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Receipt #</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Member</th>
                <th className="py-3 px-4">Plan / Purpose</th>
                <th className="py-3 px-4">Amount Paid</th>
                <th className="py-3 px-4">Balance</th>
                <th className="py-3 px-4">Method & Ref</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Receipt Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    Loading payment records...
                  </td>
                </tr>
              ) : payments.length > 0 ? (
                payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-slate-800">{p.receipt_number}</td>
                    <td className="py-3 px-4 text-slate-600 font-medium">{p.payment_date}</td>
                    <td className="py-3 px-4">
                      <Link to={`/members/${p.member_id}`} className="font-bold text-slate-900 hover:text-emerald-600">
                        {p.member_name}
                      </Link>
                      <p className="font-mono text-[10px] text-slate-400 font-medium">{p.member_code}</p>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-700">{p.plan_name || 'Membership Fee'}</td>
                    <td className="py-3 px-4 font-mono font-black text-emerald-700">
                      ₹{Number(p.amount_paid).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold">
                      {Number(p.balance_due) > 0 ? (
                        <span className="text-rose-600">₹{Number(p.balance_due).toFixed(2)}</span>
                      ) : (
                        <span className="text-slate-400">₹0.00</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-800">{p.payment_method}</p>
                      {p.transaction_reference && (
                        <p className="text-[10px] text-slate-400 font-mono truncate max-w-[120px]">{p.transaction_reference}</p>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                          p.status === 'COMPLETED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenReceiptModal(p.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 transition-colors cursor-pointer"
                          title="Print Receipt"
                        >
                          <Printer className="w-3 h-3 text-slate-500" />
                          <span>Print</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDownloadPdf(p.id, p.receipt_number)}
                          className="p-1 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100 transition-colors cursor-pointer"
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
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    No payment transactions found matching your criteria.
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

