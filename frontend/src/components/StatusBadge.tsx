import React from 'react';
import { CheckCircle2, Clock, AlertTriangle, Calendar, Ban } from 'lucide-react';

interface StatusBadgeProps {
  status: 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED' | 'UPCOMING' | 'NO_PLAN' | string;
  daysUntilExpiry?: number;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, daysUntilExpiry }) => {
  switch (status) {
    case 'ACTIVE':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
          Active {daysUntilExpiry !== undefined && `(${daysUntilExpiry}d left)`}
        </span>
      );

    case 'EXPIRING_SOON':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-300">
          <Clock className="w-3.5 h-3.5 text-amber-600" />
          Expiring Soon {daysUntilExpiry !== undefined && `(${daysUntilExpiry}d left)`}
        </span>
      );

    case 'EXPIRED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
          Expired
        </span>
      );

    case 'UPCOMING':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
          <Calendar className="w-3.5 h-3.5 text-blue-500" />
          Upcoming
        </span>
      );

    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
          <Ban className="w-3.5 h-3.5 text-slate-400" />
          No Active Plan
        </span>
      );
  }
};

