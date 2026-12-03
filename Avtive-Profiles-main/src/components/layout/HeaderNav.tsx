'use client';

import React, { useState } from 'react';
import {
  Share2,
  Sun,
  Moon,
  Smartphone,
  Tv,
  Edit3,
  CreditCard,
  Building2,
  Users,
  ChevronDown,
  LogIn,
  LogOut,
  Save,
  Check,
  X,
  Loader2
} from 'lucide-react';
import Link from 'next/link';
import { ProfileData, ProfileType, UserRole, UserSession } from '@/types/profile';
import { ThemeConfig, getThemeConfig } from '@/components/ui/themeStyles';

interface HeaderNavProps {
  currentProfile: ProfileData;
  profileType?: ProfileType;
  onSelectProfileType?: (type: ProfileType, origin?: 'company' | 'my_card' | 'direct' | 'team') => void;
  onOpenEdit?: () => void;
  onOpenShare?: () => void;
  canEdit?: boolean;
  isEditing?: boolean;
  isSharing?: boolean;
  showEditActionsInHeader?: boolean;
  onCancelEdit?: () => void;
  onSaveEdits?: () => void;
  isSaving?: boolean;
  userRole?: UserRole;
  onChangeUserRole?: (role: UserRole) => void;
  isDark?: boolean;
  onToggleTheme?: () => void;
  viewMode?: 'desktop' | 'mobile';
  onToggleViewMode?: (mode: 'desktop' | 'mobile') => void;
  onOpenMyCard?: () => void;
  session?: UserSession | null;
  onLogout?: () => void;
  theme?: ThemeConfig;
  isMobilePreview?: boolean;
  onToggleSections?: () => void;
  onSectionsMouseEnter?: () => void;
  onSectionsMouseLeave?: () => void;
}

export function HeaderNav({
  currentProfile,
  profileType = 'individual',
  onSelectProfileType,
  onOpenEdit,
  onOpenShare,
  canEdit = false,
  isEditing = false,
  isSharing = false,
  showEditActionsInHeader = false,
  onCancelEdit,
  onSaveEdits,
  isSaving = false,
  isDark = false,
  onToggleTheme,
  viewMode = 'desktop',
  onToggleViewMode,
  onOpenMyCard,
  session,
  onLogout,
  theme = getThemeConfig(currentProfile.theme || 'editorial'),
  isMobilePreview = false,
  onToggleSections,
  onSectionsMouseEnter,
  onSectionsMouseLeave
}: HeaderNavProps) {
  const hasTeamOrCompany = Boolean(
    currentProfile.companyId ||
    currentProfile.companyInfo ||
    (currentProfile.teamMembers && currentProfile.teamMembers.length > 0) ||
    profileType === 'team'
  );

  return (
    <header className={`sticky top-0 z-40 w-full @container overflow-x-clip pt-[max(0rem,env(safe-area-inset-top))] backdrop-blur-md ${theme.headerBg} border-b ${theme.divider} transition-colors shadow-2xs`}>
      <div className="max-w-6xl mx-auto px-2.5 sm:px-4 lg:px-6 py-2 flex items-center justify-between gap-1.5 sm:gap-2.5 min-w-0">
        {/* Left: Avtive Brand */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">

          <Link
            href="/"
            className="flex items-center gap-1.5 sm:gap-2 group cursor-pointer shrink-0 min-h-[40px] sm:min-h-[44px]"
            title="Avtive Digital Identity"
          >
            <div className="h-8 flex items-center">
              <img
                src="/images/avtive-symbol.png"
                alt="Avtive Logo"
                className="h-6 sm:h-7 w-auto object-contain"
              />
            </div>
            <div className={`text-left ${isMobilePreview ? 'hidden @[355px]:block' : 'hidden sm:block'}`}>
              <div className="flex items-center gap-1.5">
                <span className={`font-bold text-xs sm:text-sm ${theme.accentText} tracking-tight`}>
                  Avtive
                </span>
                {!isMobilePreview && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-md ${theme.badgeBg} ${theme.badgeText} font-bold font-mono leading-none`}>
                    Official
                  </span>
                )}
              </div>
              {!isMobilePreview && (
                <p className={`text-[10px] ${theme.textMuted} font-medium leading-tight hidden md:block`}>
                  Digital Identity Platform
                </p>
              )}
            </div>
          </Link>
        </div>

        {/* Center: Navigation Options (Only shown in Preview mode when profile has both Individual and Team profiles) */}
        {hasTeamOrCompany && onSelectProfileType && !isEditing && !isSharing && (
          <div className={`${isMobilePreview ? 'flex' : 'hidden sm:flex'} items-center p-0.5 sm:p-1 rounded-xl sm:rounded-2xl ${theme.cardBg} border ${theme.cardBorder} text-[11px] sm:text-xs shrink-0`}>
            {/* 1. Individual */}
            <button
              type="button"
              onClick={onOpenMyCard}
              className={`flex items-center gap-1 ${isMobilePreview ? 'px-2 py-1 min-h-[32px]' : 'px-2.5 sm:px-3 py-1.5 min-h-[36px]'} rounded-lg sm:rounded-xl font-bold transition-all cursor-pointer ${profileType === 'individual'
                ? `${theme.btnPrimary} shadow-xs`
                : `${theme.textMuted} hover:${theme.textPrimary}`
                }`}
            >
              <CreditCard className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span>Individual</span>
            </button>

            {/* 2. Team */}
            <button
              type="button"
              onClick={() => onSelectProfileType('team', 'team')}
              className={`flex items-center gap-1 ${isMobilePreview ? 'px-2 py-1 min-h-[32px]' : 'px-2.5 sm:px-3 py-1.5 min-h-[36px]'} rounded-lg sm:rounded-xl font-bold transition-all cursor-pointer ${profileType === 'team'
                ? `${theme.btnPrimary} shadow-xs`
                : `${theme.textMuted} hover:${theme.textPrimary}`
                }`}
            >
              <Users className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span>Team</span>
            </button>
          </div>
        )}

        {/* Right Controls: Viewport Switcher, Edit/Share (Preview), Theme Toggle, and Logout */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0 min-w-0">
          {/* Desktop / Mobile View Switcher (Persistent across Preview, Edit, and Share) */}
          {onToggleViewMode && (
            <div
              role="group"
              aria-label="Profile preview viewport"
              className={`inline-flex items-center p-0.5 rounded-xl border ${theme.cardBorder} ${theme.cardBg} shadow-2xs shrink-0`}
            >
              <button
                type="button"
                onClick={() => onToggleViewMode('desktop')}
                aria-label="Desktop View"
                aria-pressed={viewMode === 'desktop'}
                title="Desktop View"
                data-testid="desktop-view-toggle"
                className={`h-8 sm:h-9 min-h-[34px] sm:min-h-[36px] px-2 sm:px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-semibold transition-all cursor-pointer shrink-0 ${viewMode === 'desktop'
                  ? `${theme.btnPrimary} shadow-xs`
                  : `${theme.textSecondary} hover:opacity-90`
                  }`}
              >
                <Tv className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline whitespace-nowrap">Desktop</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleViewMode('mobile')}
                aria-label="Mobile View"
                aria-pressed={viewMode === 'mobile'}
                title="Mobile View"
                data-testid="mobile-view-toggle"
                className={`h-8 sm:h-9 min-h-[34px] sm:min-h-[36px] px-2 sm:px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-semibold transition-all cursor-pointer shrink-0 ${viewMode === 'mobile'
                  ? `${theme.btnPrimary} shadow-xs`
                  : `${theme.textSecondary} hover:opacity-90`
                  }`}
              >
                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline whitespace-nowrap">Mobile</span>
              </button>
            </div>
          )}

          {/* Edit Button (Visible only to authenticated profile owner in Preview mode) */}
          {canEdit && !isEditing && !isSharing && onOpenEdit && (
            <button
              type="button"
              onClick={onOpenEdit}
              className={`min-h-[36px] sm:min-h-[44px] min-w-[36px] sm:min-w-[44px] px-2 sm:px-3 rounded-xl ${theme.cardBg} hover:opacity-90 ${theme.textPrimary} border ${theme.cardBorder} transition-colors shadow-2xs shrink-0 cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 text-xs font-semibold`}
              title="Edit Profile"
              aria-label="Edit Profile"
            >
              <Edit3 className={`w-4 h-4 ${theme.accentText}`} />
              <span className="hidden lg:inline">Edit</span>
            </button>
          )}

          {/* Optional Edit Mode Header Actions (omitted when in-page editor owns sticky P3 header) */}
          {isEditing && showEditActionsInHeader && (
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {onCancelEdit && (
                <button
                  type="button"
                  onClick={onCancelEdit}
                  disabled={isSaving}
                  className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl ${theme.cardBg} hover:opacity-90 ${theme.textSecondary} border ${theme.cardBorder} transition-colors shadow-2xs shrink-0 cursor-pointer flex items-center justify-center active:scale-95 disabled:opacity-50`}
                  title="Cancel and discard changes"
                  aria-label="Cancel Changes"
                >
                  <X className="w-4 h-4 text-zinc-900 dark:text-white" />
                </button>
              )}
              {onSaveEdits && (
                <button
                  type="button"
                  onClick={onSaveEdits}
                  disabled={isSaving}
                  className={`min-h-[44px] px-3.5 rounded-xl ${theme.btnPrimary} text-xs font-bold shadow-xs transition-all shrink-0 cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-50`}
                  title="Finish editing and view profile"
                  aria-label="Done Editing"
                >
                  {isSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  <span>{isSaving ? 'Saving...' : 'Done'}</span>
                </button>
              )}
            </div>
          )}

          {/* Theme Toggle Button */}
          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              className={`w-9 h-9 sm:w-11 sm:h-11 min-w-[36px] sm:min-w-[44px] min-h-[36px] sm:min-h-[44px] rounded-xl ${theme.cardBg} hover:opacity-90 ${theme.textPrimary} border ${theme.cardBorder} transition-colors shadow-2xs shrink-0 cursor-pointer flex items-center justify-center active:scale-95`}
              title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
              aria-label="Toggle Theme"
            >
              {isDark ? (
                <Sun className="w-4 h-4 text-white" />
              ) : (
                <Moon className={`w-4 h-4 ${theme.accentText}`} />
              )}
            </button>
          )}

          {/* Share Button (When in Preview mode) */}
          {onOpenShare && !isEditing && !isSharing && (
            <button
              type="button"
              onClick={onOpenShare}
              className={`h-9 sm:h-11 min-w-[36px] sm:min-w-[44px] ${isMobilePreview ? 'w-9 px-0' : 'px-2.5 lg:px-3.5'} rounded-xl ${theme.btnPrimary} font-bold text-xs shadow-xs transition-all active:scale-95 shrink-0 cursor-pointer flex items-center justify-center gap-1.5`}
              title="Share Profile"
              aria-label="Share Profile"
            >
              <Share2 className="w-4 h-4 shrink-0" />
              {!isMobilePreview && <span className="hidden lg:inline">Share</span>}
            </button>
          )}

          {/* Logout Button */}
          {session && onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className={`w-9 h-9 sm:w-11 sm:h-11 min-w-[36px] sm:min-w-[44px] min-h-[36px] sm:min-h-[44px] rounded-xl border ${theme.cardBorder} ${theme.cardBg} hover:opacity-85 ${theme.textPrimary} font-bold text-xs shadow-2xs transition-all active:scale-95 shrink-0 cursor-pointer flex items-center justify-center`}
              title="Sign Out"
              aria-label="Logout"
            >
              <LogOut className="w-4 h-4 shrink-0" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
