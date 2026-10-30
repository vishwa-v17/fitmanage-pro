import React, { useState, useEffect } from 'react';
import { X, MessageSquare, Mail, ExternalLink, Loader2, Info } from 'lucide-react';
import api from '../api/client';
import { Member, WhatsAppReminderData, EmailReminderData } from '../types';

interface ReminderModalProps {
  member: Member | null;
  isOpen: boolean;
  onClose: () => void;
}

export const ReminderModal: React.FC<ReminderModalProps> = ({ member, isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'whatsapp' | 'email'>('whatsapp');
  const [waData, setWaData] = useState<WhatsAppReminderData | null>(null);
  const [emData, setEmData] = useState<EmailReminderData | null>(null);
  const [customWaMessage, setCustomWaMessage] = useState<string>('');
  const [customEmBody, setCustomEmBody] = useState<string>('');
  const [customEmSubject, setCustomEmSubject] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen && member) {
      const fetchReminders = async () => {
        setIsLoading(true);
        try {
          const [waRes, emRes] = await Promise.all([
            api.get(`/reminders/whatsapp/${member.id}`),
            api.get(`/reminders/email/${member.id}`),
          ]);
          setWaData(waRes.data);
          setCustomWaMessage(waRes.data.message);
          setEmData(emRes.data);
          setCustomEmBody(emRes.data.body || '');
          setCustomEmSubject(emRes.data.subject || '');
        } catch (err) {
          console.error('Failed to fetch reminder data:', err);
        } finally {
          setIsLoading(false);
        }
      };
      fetchReminders();
    } else {
      setWaData(null);
      setEmData(null);
    }
  }, [isOpen, member]);

  if (!isOpen || !member) return null;

  const handleOpenWhatsApp = () => {
    if (!waData) return;
    const phone = waData.phone;
    const encoded = encodeURIComponent(customWaMessage);
    const url = `https://wa.me/${phone}?text=${encoded}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleOpenEmail = () => {
    if (!emData || !emData.email) return;
    const encodedSubject = encodeURIComponent(customEmSubject);
    const encodedBody = encodeURIComponent(customEmBody);
    const url = `mailto:${emData.email}?subject=${encodedSubject}&body=${encodedBody}`;
    window.location.href = url;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100 bg-slate-50">
          <div>
            <h3 className="text-base font-bold text-slate-800">Send Renewal Reminder</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              To {member.full_name} ({member.member_code})
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Channel Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-100/50">
          <button
            type="button"
            onClick={() => setActiveTab('whatsapp')}
            className={`flex-1 flex items-center justify-center gap-2 py-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'whatsapp'
                ? 'border-emerald-600 text-emerald-700 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <MessageSquare className="w-4 h-4 text-emerald-600" />
            <span>WhatsApp Reminder</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('email')}
            className={`flex-1 flex items-center justify-center gap-2 py-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'email'
                ? 'border-blue-600 text-blue-700 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Mail className="w-4 h-4 text-blue-600" />
            <span>Gmail / Email Reminder</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-10 gap-3">
              <Loader2 className="w-7 h-7 text-emerald-600 animate-spin" />
              <p className="text-xs text-slate-500 font-medium">Generating personalized reminder draft...</p>
            </div>
          ) : activeTab === 'whatsapp' ? (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Recipient Mobile Number
                </label>
                <div className="px-3 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-200 rounded-lg text-slate-800">
                  {waData?.phone ? `+${waData.phone}` : member.mobile_number}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Personalized WhatsApp Message (Editable)
                  </label>
                  <span className="text-[11px] text-slate-400">Review before opening</span>
                </div>
                <textarea
                  rows={5}
                  value={customWaMessage}
                  onChange={(e) => setCustomWaMessage(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs text-slate-800 bg-emerald-50/30 border border-emerald-200 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
              </div>

              <div className="flex items-start gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200">
                <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Clicking below opens the official WhatsApp click-to-chat interface. fitmanage Pro never accesses your personal credentials. Delivery occurs via WhatsApp.
                </p>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleOpenWhatsApp}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-xs shadow-emerald-600/30 cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Open in WhatsApp</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {emData?.can_send ? (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Recipient Email
                    </label>
                    <div className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-800">
                      {emData.email}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Email Subject
                    </label>
                    <input
                      type="text"
                      value={customEmSubject}
                      onChange={(e) => setCustomEmSubject(e.target.value)}
                      className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Email Body (Editable)
                    </label>
                    <textarea
                      rows={6}
                      value={customEmBody}
                      onChange={(e) => setCustomEmBody(e.target.value)}
                      className="w-full px-3 py-2 text-xs text-slate-800 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={handleOpenEmail}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-xs cursor-pointer"
                    >
                      <Mail className="w-4 h-4" />
                      <span>Open in Gmail / Email Client</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </>
              ) : (
                <div className="py-8 text-center space-y-2">
                  <Mail className="w-10 h-10 text-slate-300 mx-auto" />
                  <p className="text-sm font-semibold text-slate-700">No Email Address Saved</p>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto">
                    This member does not have an email address recorded. You can edit the member profile to add an email or use the WhatsApp reminder instead.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

