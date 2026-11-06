import React, { useState, useEffect } from 'react';
import {
  Settings as SettingsIcon,
  Building,
  Lock,
  MessageSquare,
  Database,
  CheckCircle2,
  AlertCircle,
  Save,
  ShieldCheck,
  Loader2,
  Receipt,
  Mail,
  RotateCcw,
  Cloud,
  FileText,
  AlertTriangle
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { GymSettings } from '../types';

export const Settings: React.FC = () => {
  const { admin, refreshAdmin } = useAuth();

  // Settings State
  const [gymName, setGymName] = useState('');
  const [tagline, setTagline] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [taxId, setTaxId] = useState('');
  const [receiptPrefix, setReceiptPrefix] = useState('FMP-');
  const [receiptFooter, setReceiptFooter] = useState('');
  const [waTemplate, setWaTemplate] = useState('');
  const [emailTemplate, setEmailTemplate] = useState('');

  // Payment Retention Mode
  const [retentionMode, setRetentionMode] = useState<'CURRENT_CYCLE_ONLY' | 'KEEP_FULL_HISTORY'>('CURRENT_CYCLE_ONLY');
  const [isChangingRetention, setIsChangingRetention] = useState(false);
  const [targetRetentionMode, setTargetRetentionMode] = useState<'CURRENT_CYCLE_ONLY' | 'KEEP_FULL_HISTORY'>('CURRENT_CYCLE_ONLY');
  const [retentionConfirmChecked, setRetentionConfirmChecked] = useState(false);
  const [retentionChangeReason, setRetentionChangeReason] = useState('');
  const [retentionSuccess, setRetentionSuccess] = useState<string | null>(null);

  // Admin Profile State
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Status flags
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const [settingsSuccess, setSettingsSuccess] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const fetchSettings = async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/settings');
      const s: GymSettings = res.data;
      setGymName(s.gym_name);
      setTagline(s.tagline);
      setPhone(s.contact_phone);
      setEmail(s.contact_email);
      setAddress(s.address);
      setTaxId(s.tax_id || '');
      setReceiptPrefix(s.receipt_prefix);
      setReceiptFooter(s.receipt_footer_note);
      setWaTemplate(s.whatsapp_reminder_template);
      setEmailTemplate(s.email_reminder_template || '');
      setRetentionMode(s.payment_retention_mode || 'CURRENT_CYCLE_ONLY');

      if (admin) {
        setAdminName(admin.full_name);
        setAdminEmail(admin.email);
      }
    } catch (err) {
      console.error('Failed to load settings:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, [admin]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSettings(true);
    setSettingsSuccess(null);
    try {
      await api.put('/settings', {
        gym_name: gymName.trim(),
        tagline: tagline.trim(),
        contact_phone: phone.trim(),
        contact_email: email.trim(),
        address: address.trim(),
        tax_id: taxId.trim() || null,
        receipt_prefix: receiptPrefix.trim(),
        receipt_footer_note: receiptFooter.trim(),
        whatsapp_reminder_template: waTemplate.trim(),
        email_reminder_template: emailTemplate.trim(),
      });
      setSettingsSuccess('Gym configuration updated successfully.');
      setTimeout(() => setSettingsSuccess(null), 4000);
    } catch (err: any) {
      console.error('Save settings error:', err);
      alert(err.response?.data?.detail || 'Failed to save settings.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleOpenRetentionModal = (targetMode: 'CURRENT_CYCLE_ONLY' | 'KEEP_FULL_HISTORY') => {
    setTargetRetentionMode(targetMode);
    setRetentionConfirmChecked(false);
    setRetentionChangeReason('');
    setIsChangingRetention(true);
  };

  const handleConfirmRetentionChange = async () => {
    if (!retentionConfirmChecked) {
      alert('You must acknowledge the confirmation checkbox to change retention mode.');
      return;
    }

    try {
      const res = await api.put('/settings/retention-mode', {
        mode: targetRetentionMode,
        confirm: true,
        reason: retentionChangeReason.trim() || undefined
      });
      setRetentionMode(res.data.mode);
      setIsChangingRetention(false);
      setRetentionSuccess(res.data.message);
      setTimeout(() => setRetentionSuccess(null), 6000);
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to update retention policy.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    setProfileSuccess(null);
    try {
      await api.put('/auth/profile', {
        full_name: adminName.trim(),
        email: adminEmail.trim(),
      });
      setProfileSuccess('Profile details updated successfully.');
      if (refreshAdmin) refreshAdmin();
      setTimeout(() => setProfileSuccess(null), 4000);
    } catch (err: any) {
      console.error('Update profile error:', err);
      alert(err.response?.data?.detail || 'Failed to update profile.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }

    setIsChangingPassword(true);
    try {
      await api.post('/auth/change-password', {
        current_password: currentPassword,
        new_password: newPassword,
      });
      setPasswordSuccess('Password changed successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setPasswordSuccess(null), 4000);
    } catch (err: any) {
      console.error('Change password error:', err);
      setPasswordError(err.response?.data?.detail || 'Current password verification failed.');
    } finally {
      setIsChangingPassword(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
        <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
        <p className="text-xs text-slate-500 font-medium">Loading system settings...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">System Settings & Data Policies</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Configure payment retention modes, gym branding, Cloudinary photo storage, and administrator security.
        </p>
      </div>

      {retentionSuccess && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>{retentionSuccess}</span>
        </div>
      )}

      {/* CRITICAL: Payment History Retention Mode Policy */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-6 space-y-5">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <RotateCcw className="w-5 h-5 text-emerald-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-800">Payment History Retention Mode</h3>
              <p className="text-[11px] text-slate-400">Controls whether older settled payment records are kept or replaced upon renewal.</p>
            </div>
          </div>
          <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
            retentionMode === 'CURRENT_CYCLE_ONLY'
              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
              : 'bg-blue-100 text-blue-800 border border-blue-300'
          }`}>
            Active: {retentionMode === 'CURRENT_CYCLE_ONLY' ? 'Mode A' : 'Mode B'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Mode A Card */}
          <div className={`p-4 rounded-xl border transition-all ${
            retentionMode === 'CURRENT_CYCLE_ONLY'
              ? 'bg-emerald-50/60 border-emerald-300 ring-2 ring-emerald-500/20'
              : 'bg-slate-50 border-slate-200 opacity-80'
          }`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">Mode A – Current Cycle Only</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-600 text-white">Preferred</span>
            </div>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              Retains only the <strong>current membership cycle's payment records</strong> for each member. When renewing, eligible settled previous records are cleanly deleted from live PostgreSQL. Unpaid balances are always protected.
            </p>
            <div className="mt-4">
              {retentionMode === 'CURRENT_CYCLE_ONLY' ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" /> Active Policy
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => handleOpenRetentionModal('CURRENT_CYCLE_ONLY')}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition-colors"
                >
                  Switch to Mode A
                </button>
              )}
            </div>
          </div>

          {/* Mode B Card */}
          <div className={`p-4 rounded-xl border transition-all ${
            retentionMode === 'KEEP_FULL_HISTORY'
              ? 'bg-blue-50/60 border-blue-300 ring-2 ring-blue-500/20'
              : 'bg-slate-50 border-slate-200 opacity-80'
          }`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">Mode B – Keep Full History</span>
            </div>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              Retains <strong>all historical payment transactions and renewals indefinitely</strong> in PostgreSQL without automatic deletion.
            </p>
            <div className="mt-4">
              {retentionMode === 'KEEP_FULL_HISTORY' ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700">
                  <CheckCircle2 className="w-4 h-4" /> Active Policy
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => handleOpenRetentionModal('KEEP_FULL_HISTORY')}
                  className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition-colors"
                >
                  Switch to Mode B
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Cloudinary Member Photo Storage Status */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-6 space-y-3">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
          <Cloud className="w-5 h-5 text-emerald-600" />
          <div>
            <h3 className="text-sm font-bold text-slate-800">Persistent Photo Storage (Cloudinary Free)</h3>
            <p className="text-[11px] text-slate-400">Stores member profile photos permanently in external object storage.</p>
          </div>
        </div>
        <div className="text-xs text-slate-600 space-y-1.5 leading-relaxed">
          <p>
            • Member photos are uploaded directly to <strong>Cloudinary Free Tier</strong> (or S3 fallback) and persistent secure URLs are stored in PostgreSQL.
          </p>
          <p>
            • Photos never rely on Render's ephemeral filesystem and remain available across restarts and redeployments.
          </p>
          <p className="text-slate-400">
            Configure <code className="bg-slate-100 px-1 py-0.5 rounded text-slate-700">CLOUDINARY_CLOUD_NAME</code>, <code className="bg-slate-100 px-1 py-0.5 rounded text-slate-700">CLOUDINARY_API_KEY</code>, and <code className="bg-slate-100 px-1 py-0.5 rounded text-slate-700">CLOUDINARY_API_SECRET</code> in Render / environment variables.
          </p>
        </div>
      </div>

      {/* Gym Branding & Details Form */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-6">
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="Evolution Gym" className="w-12 h-12 object-contain rounded-full shadow-md border border-slate-200 bg-slate-900" />
            <div>
              <h3 className="text-sm font-bold text-slate-800">Evolution Gym &amp; Fitness Branding</h3>
              <p className="text-[11px] text-slate-400">These details appear on printable receipts, emails, and member communications.</p>
            </div>
          </div>
        </div>

        {settingsSuccess && (
          <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{settingsSuccess}</span>
          </div>
        )}

        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Gym Name</label>
              <input
                type="text"
                required
                value={gymName}
                onChange={(e) => setGymName(e.target.value)}
                className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tagline / Motto</label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">Contact Phone</label>
                {phone && (
                  <a
                    href={`tel:${phone.replace(/[^\d+]/g, '')}`}
                    className="text-[11px] text-emerald-600 hover:text-emerald-700 font-semibold"
                    title="Click to test call"
                  >
                    Test Call 📞
                  </a>
                )}
              </div>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Gym Address</label>
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tax ID / GSTIN (Optional)</label>
              <input
                type="text"
                value={taxId}
                onChange={(e) => setTaxId(e.target.value)}
                placeholder="27AAAAA0000A1Z5"
                className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Receipt Prefix</label>
              <input
                type="text"
                required
                value={receiptPrefix}
                onChange={(e) => setReceiptPrefix(e.target.value)}
                className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 uppercase"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Receipt Footer Note</label>
              <textarea
                rows={2}
                value={receiptFooter}
                onChange={(e) => setReceiptFooter(e.target.value)}
                className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                WhatsApp Renewal Template (Placeholders: &#123;member_name&#125;, &#123;gym_name&#125;, &#123;plan_name&#125;, &#123;expiry_date&#125;, &#123;outstanding_amount&#125;)
              </label>
              <textarea
                rows={3}
                value={waTemplate}
                onChange={(e) => setWaTemplate(e.target.value)}
                className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 font-mono"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email/Gmail Renewal Template (Placeholders: &#123;member_name&#125;, &#123;gym_name&#125;, &#123;plan_name&#125;, &#123;expiry_date&#125;, &#123;outstanding_amount&#125;)
              </label>
              <textarea
                rows={3}
                value={emailTemplate}
                onChange={(e) => setEmailTemplate(e.target.value)}
                className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={isSavingSettings}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors cursor-pointer"
            >
              {isSavingSettings ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Save Configuration</span>
            </button>
          </div>
        </form>
      </div>

      {/* Admin Profile Details */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-6">
        <div className="flex items-center gap-2 pb-4 mb-4 border-b border-slate-100">
          <ShieldCheck className="w-5 h-5 text-emerald-600" />
          <div>
            <h3 className="text-sm font-bold text-slate-800">Admin Account Profile</h3>
            <p className="text-[11px] text-slate-400">Update your administrator display name and login email.</p>
          </div>
        </div>

        {profileSuccess && (
          <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{profileSuccess}</span>
          </div>
        )}

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Login Email Address</label>
              <input
                type="email"
                required
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={isSavingProfile}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors cursor-pointer"
            >
              {isSavingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Update Profile</span>
            </button>
          </div>
        </form>
      </div>

      {/* Password Change Form */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-6">
        <div className="flex items-center gap-2 pb-4 mb-4 border-b border-slate-100">
          <Lock className="w-5 h-5 text-emerald-600" />
          <div>
            <h3 className="text-sm font-bold text-slate-800">Change Password</h3>
            <p className="text-[11px] text-slate-400">Passwords are hashed securely using Argon2id.</p>
          </div>
        </div>

        {passwordSuccess && (
          <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{passwordSuccess}</span>
          </div>
        )}

        {passwordError && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{passwordError}</span>
          </div>
        )}

        <form onSubmit={handleChangePassword} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Current Password</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">New Password (min 8 chars)</label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm New Password</label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={isChangingPassword}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              {isChangingPassword ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
              <span>Update Password</span>
            </button>
          </div>
        </form>
      </div>

      {/* Database Backup & Disaster Recovery Guide */}
      <div className="bg-slate-900 text-white rounded-2xl border border-slate-800 shadow-xl p-6 space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
          <Database className="w-5 h-5 text-emerald-400" />
          <div>
            <h3 className="text-sm font-bold text-white">Neon PostgreSQL & Disaster Recovery Protocols</h3>
            <p className="text-[11px] text-slate-400">Persistent storage & automated recovery procedures.</p>
          </div>
        </div>

        <div className="text-xs text-slate-300 space-y-2 leading-relaxed">
          <p>
            • <b>Neon PostgreSQL Storage:</b> Production database runs on managed Neon PostgreSQL with persistent SSD storage, surviving server sleeps, reboots, and redeployments.
          </p>
          <p>
            • <b>Automated Backups:</b> Neon provides automatic point-in-time recovery and snapshots. For CLI backups, run <code className="bg-slate-800 px-1.5 py-0.5 rounded text-emerald-400">python backend/backup_db.py</code>.
          </p>
          <p>
            • <b>Restoration Protocol:</b> Execute <code className="bg-slate-800 px-1.5 py-0.5 rounded text-emerald-400">python backend/restore_db.py &lt;backup_file&gt;</code> to safely recover full state.
          </p>
        </div>
      </div>

      {/* Retention Mode Confirmation Modal */}
      {isChangingRetention && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center gap-2.5 text-amber-600">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-bold text-slate-900">
                Confirm Retention Policy Change to {targetRetentionMode === 'CURRENT_CYCLE_ONLY' ? 'Mode A' : 'Mode B'}
              </h3>
            </div>

            <div className="text-xs text-slate-600 space-y-2.5 leading-relaxed bg-amber-50/70 p-4 rounded-xl border border-amber-200">
              {targetRetentionMode === 'CURRENT_CYCLE_ONLY' ? (
                <>
                  <p className="font-semibold text-amber-900">
                    Important Financial Notice for Mode A (Current Cycle Only):
                  </p>
                  <p>
                    • Upon future renewals, older settled payment records will be permanently removed from the live database.
                  </p>
                  <p>
                    • Unpaid balances or partial payments will NOT be deleted.
                  </p>
                  <p>
                    • Once older settled records are removed, switching back to Mode B will not recover them.
                  </p>
                </>
              ) : (
                <>
                  <p className="font-semibold text-blue-900">
                    Policy Notice for Mode B (Keep Full History):
                  </p>
                  <p>
                    • All future renewal payments and transactions will be preserved indefinitely in PostgreSQL.
                  </p>
                  <p>
                    • Records previously purged while under Mode A cannot be retroactively restored.
                  </p>
                </>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Reason / Note for Audit Log</label>
              <input
                type="text"
                placeholder="e.g. Approved by management for active season"
                value={retentionChangeReason}
                onChange={(e) => setRetentionChangeReason(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg text-slate-800"
              />
            </div>

            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700 font-medium pt-1">
              <input
                type="checkbox"
                checked={retentionConfirmChecked}
                onChange={(e) => setRetentionConfirmChecked(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span>
                I understand the consequences of changing this retention policy and confirm this change.
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsChangingRetention(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRetentionChange}
                disabled={!retentionConfirmChecked}
                className="px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
              >
                Confirm Policy Switch
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
