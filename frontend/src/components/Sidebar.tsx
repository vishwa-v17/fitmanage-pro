import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Dumbbell,
  Receipt,
  Clock,
  UserX,
  AlertCircle,
  Settings,
  LogOut,
  ShieldCheck,
  RotateCw,
  BarChart3,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onLogoutClick: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose, onLogoutClick }) => {
  const { admin } = useAuth();

  const navigation = [
    { name: 'Dashboard', href: '/', icon: LayoutDashboard },
    { name: 'Members', href: '/members', icon: Users },
    { name: 'Membership Plans', href: '/plans', icon: Dumbbell },
    { name: 'Payments', href: '/payments', icon: Receipt },
    { name: 'Renewals', href: '/renewals', icon: RotateCw },
    { name: 'Expiring Soon', href: '/expiring-soon', icon: Clock },
    { name: 'Expired Members', href: '/expired', icon: UserX },
    { name: 'Outstanding Payments', href: '/outstanding', icon: AlertCircle },
    { name: 'Reports', href: '/reports', icon: BarChart3 },
    { name: 'Settings', href: '/settings', icon: Settings },
  ];

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 flex flex-col w-64 bg-slate-900 border-r border-slate-800 text-slate-300 transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between h-16 px-4 bg-slate-950/50 border-b border-slate-800/80">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/logo.png"
              alt="Evolution Gym & Fitness Logo"
              className="w-10 h-10 object-contain rounded-full shadow-md shrink-0 border border-emerald-500/30 bg-slate-950"
            />
            <div className="min-w-0">
              <span className="text-xs sm:text-sm font-bold tracking-tight text-white flex items-center gap-1 truncate">
                <span>Evolution Gym</span>
                <span className="text-[9px] px-1 py-0.2 rounded bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/30">PRO</span>
              </span>
              <a
                href="tel:7760024061"
                className="block text-[11px] text-emerald-400/90 hover:text-emerald-300 transition-colors font-medium truncate"
                title="Call Evolution Gym & Fitness"
              >
                📞 7760024061
              </a>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 lg:hidden shrink-0"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navigation.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.name}
                to={item.href}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30 font-semibold'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.name}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Administrator Profile Card & Logout */}
        <div className="p-3 border-t border-slate-800 bg-slate-950/40">
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-slate-800/50 border border-slate-700/50 mb-2">
            <div className="flex items-center justify-center w-8 h-8 rounded-full bg-emerald-950 border border-emerald-500/40 text-emerald-400 font-bold text-xs">
              {admin?.full_name?.charAt(0) || 'A'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-white truncate">{admin?.full_name || 'Gym Admin'}</p>
              <p className="text-[11px] text-slate-400 truncate">{admin?.email}</p>
            </div>
            <span title="Administrator">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            </span>
          </div>

          <button
            onClick={onLogoutClick}
            className="flex items-center justify-center gap-2 w-full px-3 py-2 text-xs font-semibold text-rose-400 hover:text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
};

