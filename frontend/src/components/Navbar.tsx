import React from 'react';
import { Menu, Plus, Receipt, Calendar } from 'lucide-react';
import { format } from 'date-fns';

interface NavbarProps {
  onToggleSidebar: () => void;
  onOpenNewMemberModal: () => void;
  onOpenPaymentModal: () => void;
  gymName?: string;
}

export const Navbar: React.FC<NavbarProps> = ({
  onToggleSidebar,
  onOpenNewMemberModal,
  onOpenPaymentModal,
  gymName = 'Evolution Gym & Fitness'
}) => {
  const todayStr = format(new Date(), 'EEEE, dd MMMM yyyy');

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between h-16 px-4 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs sm:px-6">
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleSidebar}
          className="p-2 text-slate-600 rounded-lg hover:bg-slate-100 lg:hidden focus:outline-hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <img
          src="/logo.png"
          alt="Evolution Gym Logo"
          className="w-8 h-8 rounded-full object-contain shrink-0 lg:hidden border border-slate-200 bg-slate-900"
        />

        <div>
          <h1 className="text-base font-bold text-slate-800 leading-tight truncate sm:text-lg">
            {gymName}
          </h1>
          <p className="hidden text-xs text-slate-500 sm:flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            {todayStr}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <button
          onClick={onOpenPaymentModal}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 hover:border-slate-400 transition-colors shadow-xs cursor-pointer"
        >
          <Receipt className="w-3.5 h-3.5 text-emerald-600" />
          <span className="hidden sm:inline">Record</span> Payment
        </button>

        <button
          onClick={onOpenNewMemberModal}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-xs shadow-emerald-600/20 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Member</span>
        </button>
      </div>
    </header>
  );
};

