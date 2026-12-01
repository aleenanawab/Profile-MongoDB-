'use client';

import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import { X, Send, User, Mail, Phone, Building2, CheckCircle2 } from 'lucide-react';
import { ProfileData, UserSession } from '@/types/profile';
import { getThemeConfig } from '@/components/ui/themeStyles';
import { safeParseJsonResponse, resolveApiErrorMessage } from '@/lib/utils';

interface ExchangeContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: ProfileData;
  session?: UserSession | null;
  onSuccess?: () => void;
}

export function ExchangeContactModal({
  isOpen,
  onClose,
  profile,
  session,
  onSuccess
}: ExchangeContactModalProps) {
  const [formData, setFormData] = useState({
    name: session?.name || '',
    email: session?.email || '',
    phone: '',
    company: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const theme = getThemeConfig(profile.theme || 'editorial');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch('/api/profile/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileId: profile.id,
          contactInfo: formData
        })
      });

      const { data } = await safeParseJsonResponse(res);
      if (!res.ok) {
        throw new Error(
          resolveApiErrorMessage(res, data, 'Failed to exchange contact details.')
        );
      }

      setSubmitted(true);
      try {
        const confettiColors = profile.theme === 'elegant'
          ? ['#B88746', '#E5B869', '#FAF7F2']
          : profile.theme === 'modern'
            ? ['#10B981', '#34D399', '#071511']
            : profile.theme === 'minimal'
              ? ['#111111', '#555555', '#FFFFFF']
              : ['#B88746', '#E5B869', '#FAF7F2'];
        confetti({
          particleCount: 60,
          spread: 70,
          origin: { y: 0.6 },
          colors: confettiColors
        });
      } catch (e) { }

      if (onSuccess) onSuccess();

      setTimeout(() => {
        setSubmitted(false);
        onClose();
      }, 2500);
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err?.message || 'Failed to share details. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const rawAvatar = profile.avatar || (profile as any).logoUrl;
  const avatarUrl = typeof rawAvatar === 'string' ? rawAvatar.trim() : '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 text-left overflow-y-auto">
      <div className={`relative w-full max-w-sm max-h-[85dvh] overflow-y-auto rounded-[32px] ${theme.cardBg} border ${theme.cardBorder} shadow-2xl p-5 sm:p-6 space-y-4 transition-colors`}>
        {/* Header with Avatar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {profile.sharingSettings?.photo !== false && avatarUrl ? (
              <div className={`w-8 h-8 rounded-full overflow-hidden border ${theme.cardBorder} shrink-0`}>
                <img
                  src={avatarUrl}
                  alt={profile.name}
                  onError={(e) => {
                    if (!e.currentTarget.dataset.fallbackApplied) {
                      e.currentTarget.dataset.fallbackApplied = '1';
                      e.currentTarget.src = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=400&auto=format&fit=crop';
                    }
                  }}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className={`w-8 h-8 rounded-full border ${theme.cardBorder} ${theme.subCardBg} ${theme.textPrimary} flex items-center justify-center text-xs font-bold shrink-0`}>
                {(profile.name || 'A').trim().charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <h3 className={`text-xs font-bold ${theme.textPrimary}`}>
                Connect with {profile.name}
              </h3>
              <p className={`text-[10px] ${theme.textMuted} font-medium`}>{profile.company || 'Active'}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-full ${theme.textMuted} hover:${theme.textPrimary} ${theme.subCardBg} transition-colors flex items-center justify-center cursor-pointer`}
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submitted ? (
          <div className="py-8 text-center space-y-2">
            <div className={`w-12 h-12 rounded-full ${theme.badgeBg} ${theme.accentText} mx-auto flex items-center justify-center`}>
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h4 className={`text-sm font-bold ${theme.textPrimary}`}>
              Details Shared Successfully!
            </h4>
            <p className={`text-xs ${theme.textSecondary}`}>
              {profile.name} has received your contact details.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <p className={`text-xs ${theme.textSecondary}`}>
              Leave your details to establish a direct connection with {profile.name}.
            </p>

            {errorMessage && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-500"
              >
                {errorMessage}
              </div>
            )}

            <div className="space-y-2">
              <div className="relative">
                <User className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 ${theme.textMuted}`} />
                <input
                  type="text"
                  required
                  placeholder="Your Full Name *"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className={`w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl ${theme.subCardBg} border ${theme.subCardBorder} text-base sm:text-xs ${theme.textPrimary} placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-current`}
                />
              </div>

              <div className="relative">
                <Mail className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 ${theme.textMuted}`} />
                <input
                  type="email"
                  required
                  placeholder="Your Email Address *"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className={`w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl ${theme.subCardBg} border ${theme.subCardBorder} text-base sm:text-xs ${theme.textPrimary} placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-current`}
                />
              </div>

              <div className="relative">
                <Phone className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 ${theme.textMuted}`} />
                <input
                  type="tel"
                  placeholder="Phone Number (Optional)"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className={`w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl ${theme.subCardBg} border ${theme.subCardBorder} text-base sm:text-xs ${theme.textPrimary} placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-current`}
                />
              </div>

              <div className="relative">
                <Building2 className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 ${theme.textMuted}`} />
                <input
                  type="text"
                  placeholder="Company / Organization"
                  value={formData.company}
                  onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                  className={`w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl ${theme.subCardBg} border ${theme.subCardBorder} text-base sm:text-xs ${theme.textPrimary} placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-current`}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className={`w-full min-h-[44px] flex items-center justify-center gap-1.5 py-2.5 rounded-xl ${theme.btnPrimary} font-bold text-xs shadow-xs transition-all active:scale-95 mt-2 cursor-pointer disabled:opacity-50`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Sharing...' : 'Share Contact Details'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
