'use client';

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { X, Download, QrCode } from 'lucide-react';
import { ProfileData } from '@/types/profile';
import { getThemeConfig } from '@/components/ui/themeStyles';
import { DEFAULT_AVATAR } from '@/lib/defaultImages';
import { trackOwnerShareEvent } from '@/lib/sharing/trackShareEvent';

interface QRFullscreenModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: ProfileData;
  customUrl?: string;
  isOwner?: boolean;
}

export function QRFullscreenModal({
  isOpen,
  onClose,
  profile,
  customUrl,
  isOwner = false,
}: QRFullscreenModalProps) {
  const [qrUrl, setQrUrl] = useState('');
  const trackedRef = React.useRef<string>('');
  const theme = getThemeConfig(profile.theme || 'editorial');
  const identifier = profile.slug || profile.id;
  const avatarSrc =
    (typeof profile.avatar === 'string' && profile.avatar.trim()) ||
    (typeof (profile as any).logoUrl === 'string' && (profile as any).logoUrl.trim()) ||
    DEFAULT_AVATAR;
  const canonicalPublicUrl =
    customUrl ||
    (typeof window !== 'undefined'
      ? `${window.location.origin}/profile/${identifier}`
      : `https://www.avtive.app/profile/${identifier}`);

  useEffect(() => {
    if (isOpen) {
      QRCode.toDataURL(canonicalPublicUrl, {
        width: 320,
        margin: 2,
        color: { dark: '#000000', light: '#FFFFFF' }
      })
        .then((url) => {
          setQrUrl(url);
          if (isOwner && trackedRef.current !== canonicalPublicUrl) {
            trackedRef.current = canonicalPublicUrl;
            void trackOwnerShareEvent({
              profileId: profile.id,
              eventType: 'qr_generated',
              channel: 'qr',
              targetType: 'public_profile',
              dedupToken: `public-qr:${profile.id}:${Math.floor(Date.now() / 60000)}`
            });
          }
        })
        .catch((err) => console.error(err));
    }
  }, [isOpen, canonicalPublicUrl, isOwner, profile.id]);

  if (!isOpen) return null;

  const handleDownload = () => {
    if (!qrUrl) return;
    const link = document.createElement('a');
    link.href = qrUrl;
    link.download = `${profile.slug}-qr-code.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 text-left overflow-y-auto">
      <div className={`relative w-full max-w-sm max-h-[85dvh] overflow-y-auto rounded-[32px] ${theme.cardBg} border ${theme.cardBorder} shadow-2xl p-4 sm:p-6 text-center space-y-4 sm:space-y-5 transition-colors`}>
        <button
          onClick={onClose}
          className={`absolute top-4 right-4 w-11 h-11 min-w-[44px] min-h-[44px] rounded-full ${theme.textMuted} hover:${theme.textPrimary} ${theme.subCardBg} transition-colors flex items-center justify-center cursor-pointer`}
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Profile Identity */}
        <div className="flex flex-col items-center space-y-2 pt-2">
          <img
            src={avatarSrc}
            alt={profile.name || 'Profile Photo'}
            onError={(e) => {
              if (!e.currentTarget.dataset.fallbackApplied) {
                e.currentTarget.dataset.fallbackApplied = '1';
                e.currentTarget.src = DEFAULT_AVATAR;
              }
            }}
            className="w-16 h-16 rounded-full object-cover border-2 border-white/20 shadow-md"
          />
          <div>
            <h3 className={`text-base font-bold ${theme.textPrimary}`}>
              {profile.name}
            </h3>
            <p className={`text-xs ${theme.accentText} font-semibold`}>
              {profile.designation}
            </p>
          </div>
        </div>

        {/* QR Code Box */}
        <div className={`p-3 sm:p-4 rounded-2xl ${theme.subCardBg} border ${theme.subCardBorder} inline-block shadow-inner`}>
          {qrUrl ? (
            <img src={qrUrl} alt="QR Code" className="w-44 h-44 sm:w-52 sm:h-52 mx-auto rounded-xl max-w-full" />
          ) : (
            <div className="w-44 h-44 sm:w-52 sm:h-52 mx-auto flex items-center justify-center text-xs text-[#94A3B8]">
              <QrCode className="w-10 h-10 animate-pulse text-[#94A3B8]" />
            </div>
          )}
        </div>

        <div className="space-y-3">
          <p className={`text-xs ${theme.textSecondary}`}>
            Scan with any camera to immediately view or save this card.
          </p>

          <button
            onClick={handleDownload}
            className={`w-full min-h-[44px] flex items-center justify-center gap-2 py-3 px-4 rounded-xl ${theme.btnPrimary} font-bold text-xs shadow-xs transition-all active:scale-95 cursor-pointer`}
          >
            <Download className="w-4 h-4" />
            <span>Download High-Resolution QR (.PNG)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
