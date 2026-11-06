import React, { useState, useEffect } from 'react';
import { X, Printer, Download, CheckCircle2, Dumbbell, Loader2, Receipt } from 'lucide-react';
import api from '../api/client';

interface ReceiptModalProps {
  paymentId: number | null;
  isOpen: boolean;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ paymentId, isOpen, onClose }) => {
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen && paymentId) {
      const fetchReceipt = async () => {
        setIsLoading(true);
        try {
          const res = await api.get(`/payments/${paymentId}/receipt`);
          setData(res.data);
        } catch (err) {
          console.error('Failed to load receipt:', err);
        } finally {
          setIsLoading(false);
        }
      };
      fetchReceipt();
    } else {
      setData(null);
    }
  }, [isOpen, paymentId]);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    if (!paymentId) return;
    setIsDownloading(true);
    try {
      const response = await api.get(`/payments/${paymentId}/receipt/pdf`, {
        responseType: 'blob',
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Receipt_${data?.receipt_number || paymentId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Download PDF failed:', err);
      alert('Failed to generate PDF receipt. Please try printing directly.');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-8">
        {/* Header Actions */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white print:hidden">
          <div className="flex items-center gap-2">
            <Receipt className="w-5 h-5 text-emerald-400" />
            <h3 className="text-base font-bold">Payment Receipt Preview</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              disabled={isLoading || !data}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print</span>
            </button>
            <button
              onClick={handleDownloadPdf}
              disabled={isLoading || !data || isDownloading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white rounded-lg border border-slate-700 transition-colors cursor-pointer"
            >
              {isDownloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>Download PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Content */}
        <div className="p-8" id="printable-receipt">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
              <p className="text-sm text-slate-500 font-medium">Generating official receipt...</p>
            </div>
          ) : data ? (
            <div className="space-y-6">
              {/* Gym Branding */}
              <div className="flex items-start justify-between border-b border-slate-200 pb-6">
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <img
                      src="/logo.png"
                      alt="Evolution Gym & Fitness Logo"
                      className="w-12 h-12 rounded-full object-contain border border-slate-200 bg-slate-900 shrink-0"
                    />
                    <div>
                      <h2 className="text-xl font-black tracking-tight text-slate-900">{data.gym_settings?.gym_name || 'Evolution Gym & Fitness'}</h2>
                      {data.gym_settings?.tagline && (
                        <p className="text-xs text-slate-500 font-medium italic">{data.gym_settings?.tagline}</p>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 mt-2 max-w-md">{data.gym_settings?.address}</p>
                  <p className="text-xs text-slate-500">
                    Phone:{' '}
                    <a href={`tel:${data.gym_settings?.contact_phone}`} className="text-emerald-600 hover:text-emerald-700 font-semibold">
                      {data.gym_settings?.contact_phone}
                    </a>{' '}
                    | Email: {data.gym_settings?.contact_email}
                  </p>
                  {data.gym_settings?.tax_id && (
                    <p className="text-[11px] text-slate-400 mt-0.5">GST/Tax ID: {data.gym_settings?.tax_id}</p>
                  )}
                </div>

                <div className="text-right">
                  <span className="inline-block px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-800 bg-emerald-100 rounded-full mb-2">
                    Payment Receipt
                  </span>
                  <p className="text-xs text-slate-400 font-semibold uppercase">Receipt No</p>
                  <p className="text-sm font-mono font-bold text-slate-800">{data.receipt_number}</p>
                  <p className="text-xs text-slate-400 font-semibold uppercase mt-2">Date</p>
                  <p className="text-xs font-medium text-slate-700">{data.payment_date}</p>
                </div>
              </div>

              {/* Billed To Member */}
              <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Billed To</p>
                  <p className="text-sm font-bold text-slate-800 mt-0.5">{data.member?.full_name}</p>
                  <p className="text-xs text-slate-600">Member ID: <span className="font-mono font-semibold">{data.member?.member_code}</span></p>
                  <p className="text-xs text-slate-600">Phone: {data.member?.mobile_number}</p>
                  {data.member?.email && <p className="text-xs text-slate-600">Email: {data.member?.email}</p>}
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Payment Details</p>
                  <p className="text-xs text-slate-700 mt-0.5"><span className="font-semibold">Method:</span> {data.payment_method}</p>
                  <p className="text-xs text-slate-700"><span className="font-semibold">Reference/UTR:</span> {data.transaction_reference || 'N/A'}</p>
                  <p className="text-xs text-slate-700">
                    <span className="font-semibold">Status:</span>{' '}
                    <span className={`font-bold ${data.status === 'COMPLETED' ? 'text-emerald-700' : 'text-amber-700'}`}>
                      {data.status}
                    </span>
                  </p>
                </div>
              </div>

              {/* Line Items Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-900 text-white text-xs uppercase font-semibold">
                      <th className="py-3 px-4">Description</th>
                      <th className="py-3 px-4 text-right">Total Due</th>
                      <th className="py-3 px-4 text-right">Amount Paid</th>
                      <th className="py-3 px-4 text-right">Balance Due</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    <tr>
                      <td className="py-4 px-4">
                        <p className="font-bold text-slate-800">{data.plan_name || 'Gym Membership Subscription'}</p>
                        {data.notes && <p className="text-[11px] text-slate-500 mt-0.5 italic">{data.notes}</p>}
                      </td>
                      <td className="py-4 px-4 text-right font-semibold text-slate-700">₹{data.total_due?.toFixed(2)}</td>
                      <td className="py-4 px-4 text-right font-bold text-emerald-700">₹{data.amount_paid?.toFixed(2)}</td>
                      <td className="py-4 px-4 text-right font-semibold text-slate-700">₹{data.balance_due?.toFixed(2)}</td>
                    </tr>
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50 border-t border-slate-200">
                      <td colSpan={2} className="py-3 px-4 text-right font-bold text-slate-800 text-xs">
                        Net Amount Received:
                      </td>
                      <td className="py-3 px-4 text-right font-black text-sm text-emerald-700">
                        ₹{data.amount_paid?.toFixed(2)}
                      </td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Footer and Signature */}
              <div className="pt-4 border-t border-slate-200 flex items-end justify-between">
                <div className="max-w-xs">
                  <p className="text-xs text-slate-600 font-medium italic">
                    "{data.gym_settings?.receipt_footer_note}"
                  </p>
                  <p className="text-[10px] text-slate-400 mt-2">
                    Computer-generated receipt authorized by {data.gym_settings?.gym_name}.
                  </p>
                </div>
                <div className="text-center">
                  <div className="w-40 border-b border-slate-400 mb-1"></div>
                  <p className="text-xs font-semibold text-slate-700">Authorized Signatory</p>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-center text-sm text-slate-500">Failed to load receipt.</p>
          )}
        </div>
      </div>
    </div>
  );
};
