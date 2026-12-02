'use client';

import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  Wifi,
  RotateCw,
  Download,
  Zap,
  ExternalLink,
  QrCode,
  Share2,
  Loader2
} from 'lucide-react';
import { ProfileData } from '@/types/profile';
import { ThemeConfig, getThemeConfig } from '@/components/ui/themeStyles';
import { generateCardPdf } from '@/lib/cardPdfGenerator';
import { DEFAULT_AVATAR } from '@/lib/defaultImages';

interface NFCCardPreviewProps {
  profile: ProfileData;
  onSimulateNFCTap?: () => void;
  onOpenQRModal?: () => void;
  onViewCompany?: (companyId?: string) => void;
  onDownloadCard?: () => void;
  onOpenShare?: () => void;
  isDark?: boolean;
  theme?: ThemeConfig;
}

export function NFCCardPreview({
  profile,
  onSimulateNFCTap,
  onOpenQRModal,
  onViewCompany,
  onDownloadCard,
  onOpenShare,
  isDark,
  theme = getThemeConfig(profile.theme || 'editorial')
}: NFCCardPreviewProps) {
  const [isFlipped, setIsFlipped] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  const companyName = profile.company || profile.companyInfo?.name || 'Avtive';
  const companyId = profile.companyId || 'avtive-company';
  const avatarSrc =
    (typeof profile.avatar === 'string' && profile.avatar.trim()) ||
    (typeof (profile as any).logoUrl === 'string' && (profile as any).logoUrl.trim()) ||
    DEFAULT_AVATAR;

  useEffect(() => {
    const profileUrl = typeof window !== 'undefined' ? window.location.href : 'https://www.avtive.app';
    QRCode.toDataURL(profileUrl, {
      width: 260,
      margin: 1,
      color: {
        dark: '#000000',
        light: '#FFFFFF'
      }
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error(err));
  }, [profile.slug]);

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onDownloadCard) {
      onDownloadCard();
    } else {
      try {
        setIsGeneratingPdf(true);
        await generateCardPdf(profile, Boolean(isDark));
      } catch (err) {
        console.error('Failed to generate card PDF:', err);
      } finally {
        setIsGeneratingPdf(false);
      }
    }
  };

  return (
    <div className="flex flex-col items-center space-y-4 text-left w-full max-w-full overflow-hidden">
      {/* 3D Flippable Digital Identity Card */}
      <div
        className="w-full max-w-[360px] aspect-[1.586/1] perspective-1000 cursor-pointer group select-none"
        onClick={() => setIsFlipped(!isFlipped)}
        title="Click to flip card"
      >
        <div
          className={`relative w-full h-full duration-700 transform-style-3d transition-transform ${isFlipped ? 'rotate-y-180' : ''
            }`}
        >
          {/* ========================================================================= */}
          {/* FRONT: Avtive Logo + Founder PFP + Identity + Company Name (No Chip)       */}
          {/* ========================================================================= */}
          <div className={`absolute inset-0 w-full h-full rounded-[20px] @md:rounded-[24px] ${theme.cardBg} ${theme.textPrimary} p-3.5 @md:p-5 flex flex-col justify-between backface-hidden shadow-xl border ${theme.cardBorder} overflow-hidden transition-colors`}>
            {/* Subtle premium accent rim */}
            <div className={`absolute top-0 left-0 right-0 h-1 ${theme.accentRim}`} />

            {/* Top Bar: Actual Avtive Logo + Contactless Wave */}
            <div className="flex items-center justify-between z-10">
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  if (onViewCompany) onViewCompany(companyId);
                }}
                className="flex items-center gap-1.5 @md:gap-2 cursor-pointer hover:opacity-85 transition-opacity"
                title={`Go to ${companyName} Profile`}
              >
                <img
                  src="/images/avtive-symbol.png"
                  alt="Avtive Logo"
                  className="h-5 @md:h-6 w-auto object-contain"
                />
                <span className={`text-[11px] @md:text-xs font-bold tracking-wider uppercase ${theme.accentText} font-mono`}>
                  AVTIVE
                </span>
              </div>

              <div className={`flex items-center gap-1 px-1.5 @md:px-2 py-0.5 rounded-full ${theme.cardBg} border ${theme.cardBorder}`}>
                <Wifi className={`w-2.5 h-2.5 @md:w-3 @md:h-3 ${theme.accentText} rotate-90`} />
                <span className={`text-[7px] @md:text-[8px] font-mono ${theme.textMuted} uppercase tracking-wider font-bold`}>SAAS PASS</span>
              </div>
            </div>

            {/* Middle: Founder PFP (Replaces the chip) + Designation */}
            <div className="flex items-center justify-between z-10 my-auto">
              <div className={`w-11 h-11 @md:w-14 @md:h-14 rounded-xl @md:rounded-2xl overflow-hidden shadow-md border-2 ${theme.cardBorder} ${theme.cardBg} shrink-0`}>
                <img
                  src={avatarSrc}
                  alt={profile.name || 'Profile Photo'}
                  onError={(e) => {
                    if (!e.currentTarget.dataset.fallbackApplied) {
                      e.currentTarget.dataset.fallbackApplied = '1';
                      e.currentTarget.src = DEFAULT_AVATAR;
                    }
                  }}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="text-right">
                <span className={`text-[8px] @md:text-[9px] font-mono ${theme.textMuted} uppercase tracking-widest block font-bold`}>SAAS IDENTITY</span>
                <span className={`text-[9px] @md:text-[11px] font-mono font-bold ${theme.accentText}`}>
                  {profile.nfcCard?.cardNumber || 'AVTIVE • SAAS VERIFIED'}
                </span>
              </div>
            </div>

            {/* Bottom: Cardholder Name, Company Name with Distinct Brand Color, Location */}
            <div className="flex items-end justify-between gap-2 z-10 min-w-0">
              <div className="min-w-0 flex-1">
                <p className={`text-xs @md:text-sm font-bold ${theme.textPrimary} tracking-tight break-words leading-tight`}>
                  {profile.name}
                </p>
                <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 mt-0.5">
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onViewCompany) onViewCompany(companyId);
                    }}
                    className={`text-[10px] @md:text-xs font-bold ${theme.accentText} hover:underline cursor-pointer break-words`}
                  >
                    {companyName}
                  </span>
                  {profile.location && (
                    <>
                      <span className={`text-[9px] @md:text-[10px] ${theme.textMuted}`}>•</span>
                      <span className={`text-[9px] @md:text-[10px] ${theme.textSecondary} break-words`}>
                        {profile.location}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className={`text-[8px] @md:text-[9px] font-mono font-bold ${theme.textMuted} shrink-0`}>
                <span>Avtive.app</span>
              </div>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* BACK: QR Code with "Scan to view profile" instruction                      */}
          {/* ========================================================================= */}
          <div className={`absolute inset-0 w-full h-full rounded-[20px] @md:rounded-[24px] ${theme.cardBg} ${theme.textPrimary} p-3.5 @md:p-5 flex flex-col items-center justify-between backface-hidden rotate-y-180 shadow-xl border ${theme.cardBorder} overflow-hidden transition-colors text-center`}>
            {/* Top brand header */}
            <div className={`w-full flex items-center justify-between gap-2 text-[9px] @md:text-[10px] ${theme.textMuted} font-mono min-w-0`}>
              <span className={`font-bold tracking-wider shrink-0 ${theme.accentText}`}>AVTIVE SAAS CARD</span>
              <span className="break-words text-right min-w-0">{companyName}</span>
            </div>

            {/* Center: Real QR Code */}
            <div className="flex flex-col items-center my-auto space-y-1 @md:space-y-2">
              <div className={`p-1.5 @md:p-2 rounded-xl @md:rounded-2xl ${theme.cardBg} shadow-md border ${theme.cardBorder} inline-block`}>
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="Profile QR Code"
                    className="w-16 h-16 @md:w-24 @md:h-24 @2xl:w-28 @2xl:h-28 rounded-lg object-contain"
                  />
                ) : (
                  <div className="w-16 h-16 @md:w-24 @md:h-24 flex items-center justify-center">
                    <QrCode className="w-6 h-6 @md:w-8 @md:h-8 text-[#94A3B8] animate-pulse" />
                  </div>
                )}
              </div>
              <p className={`text-[10px] @md:text-[11px] font-bold ${theme.textPrimary} tracking-wide`}>
                Scan to view profile
              </p>
            </div>

            {/* Bottom info */}
            <div className={`w-full flex items-center justify-between gap-2 text-[8px] @md:text-[9px] font-mono ${theme.textMuted} min-w-0`}>
              <span className="break-words text-left min-w-0">{profile.name}</span>
              <span className="shrink-0">www.avtive.app</span>
            </div>
          </div>
        </div>
      </div>

      {/* Card Action Controls: Download Virtual Card (PDF) + Share Card + Flip */}
      <div className="flex flex-col gap-2 w-full max-w-[360px]">
        <div className="grid grid-cols-1 @md:grid-cols-2 gap-2 w-full">
          {/* Download Virtual Card as PDF */}
          <button
            onClick={handleDownload}
            disabled={isGeneratingPdf}
            className={`flex items-center justify-center gap-1.5 min-h-[40px] py-2 px-3 rounded-xl ${theme.btnPrimary} text-xs font-bold shadow-xs transition-all active:scale-95 cursor-pointer disabled:opacity-60 text-center`}
            title="Download Identity Pass as PDF"
          >
            {isGeneratingPdf ? (
              <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{isGeneratingPdf ? 'Generating PDF...' : 'Download Card (PDF)'}</span>
          </button>

          {/* Share Card */}
          <button
            onClick={onOpenShare}
            className={`flex items-center justify-center gap-1.5 min-h-[40px] py-2 px-3 rounded-xl ${theme.btnSecondary} text-xs font-bold transition-all shadow-xs active:scale-95 cursor-pointer text-center`}
            title="Share Virtual Card"
          >
            <Share2 className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>Share Card</span>
          </button>
        </div>

        {/* Flip to QR & Open Fullscreen QR */}
        <div className={`grid ${onOpenQRModal ? 'grid-cols-2' : 'grid-cols-1'} gap-2 w-full`}>
          <button
            type="button"
            onClick={() => setIsFlipped(!isFlipped)}
            className={`w-full flex items-center justify-center gap-1.5 min-h-[36px] py-2 px-3 rounded-xl border border-slate-200 dark:border-white/10 ${theme.subCardBg} text-[11px] font-semibold ${theme.textSecondary} hover:${theme.textPrimary} transition-all active:scale-95 cursor-pointer text-center`}
          >
            <RotateCw className="w-3 h-3 shrink-0" />
            <span>{isFlipped ? 'Show Front' : 'Flip Card'}</span>
          </button>

          {onOpenQRModal && (
            <button
              type="button"
              onClick={onOpenQRModal}
              aria-label="Open QR Code"
              className={`w-full flex items-center justify-center gap-1.5 min-h-[36px] py-2 px-3 rounded-xl border border-slate-200 dark:border-white/10 ${theme.subCardBg} text-[11px] font-semibold ${theme.textSecondary} hover:${theme.textPrimary} transition-all active:scale-95 cursor-pointer text-center`}
            >
              <QrCode className="w-3 h-3 shrink-0" />
              <span>Open QR</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
