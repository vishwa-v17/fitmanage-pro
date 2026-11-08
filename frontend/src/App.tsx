import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Sidebar } from './components/Sidebar';
import { Navbar } from './components/Navbar';
import { ConfirmModal } from './components/ConfirmModal';
import { NewMemberModal } from './components/NewMemberModal';
import { RenewalModal } from './components/RenewalModal';
import { RecordPaymentModal } from './components/RecordPaymentModal';
import { ReceiptModal } from './components/ReceiptModal';
import { ReminderModal } from './components/ReminderModal';

// Pages
import { Login } from './pages/Login';
import { RegisterAdmin } from './pages/RegisterAdmin';
import { Dashboard } from './pages/Dashboard';
import { Members } from './pages/Members';
import { MemberDetail } from './pages/MemberDetail';
import { Plans } from './pages/Plans';
import { Payments } from './pages/Payments';
import { ExpiringSoon } from './pages/ExpiringSoon';
import { ExpiredMembers } from './pages/ExpiredMembers';
import { OutstandingFees } from './pages/OutstandingFees';
import { Renewals } from './pages/Renewals';
import { Reports } from './pages/Reports';
import { Settings } from './pages/Settings';
import { Member } from './types';
import { Loader2 } from 'lucide-react';

const ProtectedLayout: React.FC<{
  onOpenNewMemberModal: () => void;
  onOpenPaymentModal: (memberId?: number) => void;
  onOpenRenewalModal: (member: Member) => void;
  onOpenReminderModal: (member: Member) => void;
  onOpenReceiptModal: (paymentId: number) => void;
}> = ({
  onOpenNewMemberModal,
  onOpenPaymentModal,
  onOpenRenewalModal,
  onOpenReminderModal,
  onOpenReceiptModal,
}) => {
  const { isAuthenticated, isLoading, logout } = useAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center px-4 relative overflow-hidden">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col items-center text-center">
          <div className="inline-flex items-center justify-center mb-4">
            <img
              src="/logo.png"
              alt="Evolution Gym & Fitness"
              className="w-20 h-20 object-contain rounded-full shadow-2xl shadow-emerald-500/20 border-2 border-emerald-500/30 bg-slate-950 p-0.5 animate-pulse"
            />
          </div>
          <div className="flex items-center gap-2.5 text-emerald-400 font-semibold mb-2">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm">Connecting to Evolution Gym &amp; Fitness...</span>
          </div>
          <p className="text-xs text-slate-400 max-w-xs">
            Verifying your session. Please wait a moment.
          </p>
          <a
            href="/login"
            className="mt-6 text-xs text-slate-400 hover:text-emerald-400 underline transition-colors"
          >
            Go to Login
          </a>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar Navigation */}
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onLogoutClick={() => setIsLogoutModalOpen(true)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        <Navbar
          onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
          onOpenNewMemberModal={onOpenNewMemberModal}
          onOpenPaymentModal={() => onOpenPaymentModal()}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          <Routes>
            <Route
              path="/"
              element={
                <Dashboard
                  onOpenNewMemberModal={onOpenNewMemberModal}
                  onOpenPaymentModal={() => onOpenPaymentModal()}
                  onOpenReceiptModal={onOpenReceiptModal}
                  onOpenReminderModal={onOpenReminderModal}
                />
              }
            />
            <Route
              path="/members"
              element={
                <Members
                  onOpenNewMemberModal={onOpenNewMemberModal}
                  onOpenRenewalModal={onOpenRenewalModal}
                  onOpenReminderModal={onOpenReminderModal}
                />
              }
            />
            <Route
              path="/members/:id"
              element={
                <MemberDetail
                  onOpenRenewalModal={onOpenRenewalModal}
                  onOpenPaymentModal={(mId) => onOpenPaymentModal(mId)}
                  onOpenReminderModal={onOpenReminderModal}
                  onOpenReceiptModal={onOpenReceiptModal}
                />
              }
            />
            <Route path="/plans" element={<Plans />} />
            <Route
              path="/payments"
              element={
                <Payments
                  onOpenPaymentModal={() => onOpenPaymentModal()}
                  onOpenReceiptModal={onOpenReceiptModal}
                />
              }
            />
            <Route
              path="/renewals"
              element={
                <Renewals
                  onOpenRenewalModal={onOpenRenewalModal}
                  onOpenReminderModal={onOpenReminderModal}
                />
              }
            />
            <Route
              path="/expiring-soon"
              element={
                <ExpiringSoon
                  onOpenRenewalModal={onOpenRenewalModal}
                  onOpenReminderModal={onOpenReminderModal}
                />
              }
            />
            <Route
              path="/expired"
              element={
                <ExpiredMembers
                  onOpenRenewalModal={onOpenRenewalModal}
                  onOpenReminderModal={onOpenReminderModal}
                />
              }
            />
            <Route
              path="/outstanding"
              element={
                <OutstandingFees
                  onOpenPaymentModal={(mId) => onOpenPaymentModal(mId)}
                  onOpenReminderModal={onOpenReminderModal}
                />
              }
            />
            <Route path="/reports" element={<Reports />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>

      {/* Logout Confirmation Modal */}
      <ConfirmModal
        isOpen={isLogoutModalOpen}
        title="Sign Out of Evolution Gym & Fitness"
        message="Are you sure you want to sign out? Your session token will be cleared."
        confirmLabel="Sign Out"
        isDestructive={false}
        onConfirm={async () => {
          setIsLogoutModalOpen(false);
          await logout();
        }}
        onCancel={() => setIsLogoutModalOpen(false)}
      />
    </div>
  );
};

export const App: React.FC = () => {
  // Global Modals State
  const [isNewMemberModalOpen, setIsNewMemberModalOpen] = useState(false);
  const [renewalMember, setRenewalMember] = useState<Member | null>(null);
  const [reminderMember, setReminderMember] = useState<Member | null>(null);
  const [receiptPaymentId, setReceiptPaymentId] = useState<number | null>(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentDefaultMemberId, setPaymentDefaultMemberId] = useState<number | undefined>(undefined);

  const handleOpenPayment = (memberId?: number) => {
    setPaymentDefaultMemberId(memberId);
    setPaymentModalOpen(true);
  };

  const handlePaymentRecorded = (paymentId: number) => {
    setReceiptPaymentId(paymentId);
  };

  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register-initial" element={<RegisterAdmin />} />
          <Route
            path="/*"
            element={
              <ProtectedLayout
                onOpenNewMemberModal={() => setIsNewMemberModalOpen(true)}
                onOpenPaymentModal={handleOpenPayment}
                onOpenRenewalModal={(m) => setRenewalMember(m)}
                onOpenReminderModal={(m) => setReminderMember(m)}
                onOpenReceiptModal={(pId) => setReceiptPaymentId(pId)}
              />
            }
          />
        </Routes>

        {/* Global Modals Mounted at Root */}
        <NewMemberModal
          isOpen={isNewMemberModalOpen}
          onClose={() => setIsNewMemberModalOpen(false)}
          onMemberCreated={() => {
            window.location.reload();
          }}
        />

        <RenewalModal
          member={renewalMember}
          isOpen={!!renewalMember}
          onClose={() => setRenewalMember(null)}
          onRenewed={() => {
            window.location.reload();
          }}
        />

        <RecordPaymentModal
          isOpen={paymentModalOpen}
          defaultMemberId={paymentDefaultMemberId}
          onClose={() => setPaymentModalOpen(false)}
          onPaymentRecorded={handlePaymentRecorded}
        />

        <ReceiptModal
          paymentId={receiptPaymentId}
          isOpen={!!receiptPaymentId}
          onClose={() => setReceiptPaymentId(null)}
        />

        <ReminderModal
          member={reminderMember}
          isOpen={!!reminderMember}
          onClose={() => setReminderMember(null)}
        />
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
