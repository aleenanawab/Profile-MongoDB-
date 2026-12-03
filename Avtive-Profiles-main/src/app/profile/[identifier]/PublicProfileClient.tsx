'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  ProfileData,
  ProfileTheme,
  UserSession,
  ProjectItem,
  ProfileType,
  normalizeProfileType
} from '@/types/profile';
import { HeaderNav } from '@/components/layout/HeaderNav';
import { DualScreenWorkspace } from '@/components/layout/DualScreenWorkspace';
import { OwnerBottomNav } from '@/components/layout/OwnerBottomNav';
import { AvtiveDigitalCard } from '@/components/card/AvtiveDigitalCard';
import { getThemeConfig } from '@/components/ui/themeStyles';
import { UnifiedShareWorkspace } from '@/components/sharing/UnifiedShareWorkspace';
import { VisitorPublicShareView } from '@/components/sharing/VisitorPublicShareView';
import { sanitizeProfileForShare } from '@/lib/sharing/sanitize';
import { getPresetFieldsForProfile } from '@/lib/sharing/presets';
import { ExchangeContactModal } from '@/components/modals/ExchangeContactModal';
import { QRFullscreenModal } from '@/components/modals/QRFullscreenModal';
import { ResumeViewerModal } from '@/components/modals/ResumeViewerModal';
import { ProjectDetailModal } from '@/components/modals/ProjectDetailModal';
import { ProfileEditorProvider, useProfileEditor } from '@/context/ProfileEditorContext';
import { downloadVCard } from '@/lib/vcard';
import { motion, AnimatePresence } from 'framer-motion';
import { DesktopProfileSidebar } from '@/components/profiles/DesktopProfileSidebar';
import { usePortfolioTheme } from '@/context/ThemeContext';
import { uploadImageToStorage } from '@/lib/imageCompression';
import { isProfileDirty, diffProfile } from '@/lib/profileDiff';
import { BackgroundTheme } from '@/data/backgroundThemes';
import { Loader2, Check, Smartphone } from 'lucide-react';
import { ProfileBackgroundLayer, resolveBackgroundMode } from '@/components/editor/BackgroundRenderer';
import {
  ProfileScreenMode,
  resolveScreenModeFromSearch,
  buildProfileUrlForMode,
} from '@/lib/profileScreenMode';
import { SharePresetKey } from '@/types/sharing';
import { safeParseJsonResponse } from '@/lib/utils';
import { sanitizeProfileForAudience, ProfileAudience } from '@/lib/privacy/audience';

export interface PublicProfileClientProps {
  initialProfile: ProfileData;
  session: UserSession | null;
  isOwner: boolean;
  isConnected?: boolean;
  initialIsEditing?: boolean;
  initialIsSharing?: boolean;
  userProfiles?: ProfileData[];
}

export function PublicProfileClient({
  initialProfile,
  session,
  isOwner,
  isConnected = false,
  initialIsEditing = false,
  initialIsSharing = false,
  userProfiles = []
}: PublicProfileClientProps) {
  return (
    <ProfileEditorProvider initialProfile={initialProfile} userProfiles={userProfiles}>
      <PublicProfileClientInner
        initialProfile={initialProfile}
        session={session}
        isOwner={isOwner}
        isConnected={isConnected}
        initialIsEditing={initialIsEditing}
        initialIsSharing={initialIsSharing}
        userProfiles={userProfiles}
      />
    </ProfileEditorProvider>
  );
}

function PublicProfileClientInner({
  initialProfile,
  session,
  isOwner,
  isConnected = false,
  initialIsEditing = false,
  initialIsSharing = false,
  userProfiles = []
}: PublicProfileClientProps) {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileData>(initialProfile);
  const [profileType, setProfileType] = useState<ProfileType>(initialProfile.type || 'individual');
  const [activeTheme, setActiveTheme] = useState<ProfileTheme>(
    initialProfile.theme && initialProfile.theme !== 'default' ? initialProfile.theme : 'editorial'
  );
  const { isDark, toggleDarkMode } = usePortfolioTheme();
  const [screenMode, setScreenMode] = useState<ProfileScreenMode>(() => {
    if (initialIsEditing && isOwner) return 'edit';
    if (initialIsSharing) return 'share';
    return 'preview';
  });
  const screenModeRef = useRef<ProfileScreenMode>(screenMode);
  useEffect(() => {
    screenModeRef.current = screenMode;
  }, [screenMode]);

  const currentOwnerKey = isOwner ? `${session?.id || ''}:${initialProfile.id}` : null;
  const [invalidatedOwnerKey, setInvalidatedOwnerKey] = useState<string | null>(null);
  const effectiveIsOwner = Boolean(isOwner && invalidatedOwnerKey !== currentOwnerKey);

  const isEditing = screenMode === 'edit' && effectiveIsOwner;
  const isSharing = screenMode === 'share';
  const [phoneScreenMode, setPhoneScreenMode] = useState<'preview' | 'edit' | 'share'>('preview');
  const [phoneSectionsOpen, setPhoneSectionsOpen] = useState(false);
  const isPhoneEditing = phoneScreenMode === 'edit' && effectiveIsOwner;
  const isPhoneSharing = phoneScreenMode === 'share';
  const isAnyEditing = isEditing || isPhoneEditing;
  const [previewViewMode, setPreviewViewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [audiencePreview, setAudiencePreview] = useState<ProfileAudience>('owner');
  const [visitorIsConnected, setVisitorIsConnected] = useState(Boolean(isConnected));
  const [updatedProfilesById, setUpdatedProfilesById] = useState<Record<string, ProfileData>>({});
  // Two independent sliders for Preview Sections Navigation:
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopOpen, setDesktopOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarPinned, setIsSidebarPinned] = useState(false);
  const closeTimerRef = React.useRef<NodeJS.Timeout | null>(null);
  const toastTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTouchRef = React.useRef(false);
  const [shareTargetProfileId, setShareTargetProfileId] = useState<string>(initialProfile.id);
  const [shareDraftSelections, setShareDraftSelections] = useState<Record<string, string[]>>({});
  const [shareDraftPresets, setShareDraftPresets] = useState<Record<string, SharePresetKey | 'custom'>>({});
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);
  const [isQRModalOpen, setIsQRModalOpen] = useState(false);
  const [isResumeModalOpen, setIsResumeModalOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserSession | null>(session);
  const [previewBackgroundTheme, setPreviewBackgroundTheme] = useState<BackgroundTheme | null>(null);

  const {
    liveProfile,
    activeTheme: editorActiveTheme,
    savedBaseline,
    activeSection,
    setActiveSection,
    isDirty,
    autosaveStatus,
    isSaving,
    saveProfile,
    handleSwitchToProfile,
    handleProfileSectionSaveSuccess,
    flushAutosave,
    discardUnsavedChanges,
    isUploadingAvatar,
    isUploadingCover,
    updateProfilePartial,
    setAutosavePaused
  } = useProfileEditor();

  const [confirmDiscard, setConfirmDiscard] = useState(false);
  useEffect(() => {
    setAutosavePaused(confirmDiscard);
  }, [confirmDiscard, setAutosavePaused]);
  useEffect(() => {
    return () => setAutosavePaused(false);
  }, [setAutosavePaused]);
  const [justSavedFeedback, setJustSavedFeedback] = useState(false);
  const [editPhonePeek, setEditPhonePeek] = useState<'editor' | 'preview' | null>(null);
  const [sharePhonePeek, setSharePhonePeek] = useState<'editor' | 'preview' | null>(null);

  const [currentDraft, setCurrentDraft] = useState<ProfileData>(profile);

  // Sync profile state when savedBaseline updates after autosave or manual save
  useEffect(() => {
    if (savedBaseline && (savedBaseline.id === profile.id || savedBaseline.slug === profile.slug)) {
      setProfile(savedBaseline);
    }
  }, [savedBaseline, profile.id, profile.slug]);

  useEffect(() => {
    setCurrentDraft(profile);
  }, [profile]);

  const resolvedActiveTheme: ProfileTheme = isAnyEditing
    ? (editorActiveTheme && editorActiveTheme !== 'default'
      ? editorActiveTheme
      : liveProfile.theme && liveProfile.theme !== 'default'
        ? liveProfile.theme
        : activeTheme)
    : activeTheme;
  const activeThemeConfig = getThemeConfig(resolvedActiveTheme);

  const clearCloseTimer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const startCloseTimer = () => {
    if (isSidebarPinned) return;
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setIsSidebarOpen(false);
    }, 280);
  };

  const handleTriggerMouseEnter = () => {
    if (isTouchRef.current) return;
    clearCloseTimer();
    setIsSidebarOpen(true);
  };

  const handleTriggerMouseLeave = () => {
    if (isTouchRef.current) return;
    startCloseTimer();
  };

  const handlePanelMouseEnter = () => {
    if (isTouchRef.current) return;
    clearCloseTimer();
    setIsSidebarOpen(true);
  };

  const handlePanelMouseLeave = () => {
    if (isTouchRef.current) return;
    startCloseTimer();
  };

  const handleTriggerClick = () => {
    clearCloseTimer();
    if (isSidebarOpen && isSidebarPinned) {
      setIsSidebarOpen(false);
      setIsSidebarPinned(false);
    } else {
      setIsSidebarOpen(true);
      setIsSidebarPinned(true);
    }
  };

  const handleCloseSidebar = () => {
    clearCloseTimer();
    setIsSidebarOpen(false);
    setIsSidebarPinned(false);
  };

  const [activeTabSection, setActiveTabSection] = useState<string>('profile');

  // Track scroll position in the profile page or panel to update active tab highlight
  useEffect(() => {
    const sectionIds = [
      'section-hero',
      'section-profile',
      'section-company',
      'section-companyInfo',
      'section-teamMembers',
      'section-about',
      'section-personalDetails',
      'section-skills',
      'section-services',
      'section-projects',
      'section-experience',
      'section-education',
      'section-certifications',
      'section-languages',
      'section-contact',
      'section-contactInfo',
      'section-socialLinks',
      'section-custom-fields',
      'section-customFields',
      'section-virtual-card',
      'virtual-card-section'
    ];

    const updateActiveFromRoot = (root: HTMLElement | Document, topOffset: number) => {
      let currentSection = 'profile';

      for (const id of sectionIds) {
        const el = root.querySelector<HTMLElement>(`#${id}`);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top - topOffset <= 160) {
            const rawKey = id.replace('section-', '');
            if (rawKey === 'hero') currentSection = 'profile';
            else if (rawKey === 'about') currentSection = 'personalDetails';
            else if (rawKey === 'contact') currentSection = 'contactInfo';
            else if (rawKey === 'socials') currentSection = 'socialLinks';
            else if (rawKey === 'custom-fields') currentSection = 'customFields';
            else if (rawKey === 'virtual-card' || id === 'virtual-card-section') currentSection = 'virtualCard';
            else if (rawKey === 'team') currentSection = 'teamMembers';
            else if (rawKey === 'company') currentSection = 'companyInfo';
            else currentSection = rawKey;
          }
        }
      }
      setActiveTabSection(currentSection);
    };

    const profilePanel = document.getElementById('profile-scroll-panel');
    const mobilePanel = document.getElementById('mobile-profile-scroll-panel');
    const handleWindowScroll = () => updateActiveFromRoot(profilePanel || document, 0);
    const handlePanelScroll = () => {
      if (!profilePanel) return;
      updateActiveFromRoot(profilePanel, profilePanel.getBoundingClientRect().top);
    };
    const handleMobilePanelScroll = () => {
      if (!mobilePanel) return;
      updateActiveFromRoot(mobilePanel, mobilePanel.getBoundingClientRect().top);
    };

    if (screenMode !== 'share' && !isPhoneSharing) {
      window.addEventListener('scroll', handleWindowScroll, { passive: true });
      profilePanel?.addEventListener('scroll', handlePanelScroll, { passive: true });
    }
    mobilePanel?.addEventListener('scroll', handleMobilePanelScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleWindowScroll);
      profilePanel?.removeEventListener('scroll', handlePanelScroll);
      mobilePanel?.removeEventListener('scroll', handleMobilePanelScroll);
    };
  }, [screenMode, isPhoneSharing]);

  const prevWidthRef = useRef<number | null>(null);

  // Independent Mobile Sections Slider Handlers
  const handleToggleMobile = () => {
    setMobileOpen(prev => !prev);
  };

  const handleCloseMobile = () => {
    setMobileOpen(false);
  };

  const handleMobileSectionSelect = (sectionKey: string) => {
    handleSectionSelect(sectionKey, true);
    setMobileOpen(false);
  };

  // Independent Desktop Sections Slider Handlers
  const handleToggleDesktop = () => {
    setDesktopOpen(prev => !prev);
  };

  const handleCloseDesktop = () => {
    setDesktopOpen(false);
  };

  const handleDesktopSectionSelect = (sectionKey: string) => {
    handleSectionSelect(sectionKey, false);
    setDesktopOpen(false);
  };

  // Resizing the window: only close the inactive drawer when crossing the 1024px boundary
  useEffect(() => {
    if (typeof window !== 'undefined') {
      prevWidthRef.current = window.innerWidth;
    }
    const handleResize = () => {
      if (typeof window === 'undefined') return;
      const currentWidth = window.innerWidth;
      const prevWidth = prevWidthRef.current;
      prevWidthRef.current = currentWidth;

      if (prevWidth !== null) {
        // Crossing from mobile (< 1024) to desktop (>= 1024): close mobile drawer
        if (prevWidth < 1024 && currentWidth >= 1024) {
          setMobileOpen(false);
        }
        // Crossing from desktop (>= 1024) to mobile (< 1024): close desktop drawer
        else if (prevWidth >= 1024 && currentWidth < 1024) {
          setDesktopOpen(false);
        }
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleSectionSelect = (sectionKey: string, isFromMobileOrFieldKey?: string | boolean) => {
    setActiveTabSection(sectionKey);

    const isFromMobile = isFromMobileOrFieldKey === true;
    const isFromDesktop = isFromMobileOrFieldKey === false;

    // Resolve target IDs / aliases
    const targetIdMap: Record<string, string[]> = {
      profile: ['section-hero', 'section-profile'],
      hero: ['section-hero', 'section-profile'],
      about: ['section-about', 'section-personalDetails'],
      personalDetails: ['section-about', 'section-personalDetails'],
      skills: ['section-skills'],
      services: ['section-services'],
      projects: ['section-projects', 'section-portfolio'],
      portfolio: ['section-projects', 'section-portfolio'],
      experience: ['section-experience'],
      education: ['section-education'],
      certifications: ['section-certifications', 'section-certificates'],
      languages: ['section-languages'],
      contact: ['section-contact', 'section-contactInfo'],
      contactInfo: ['section-contact', 'section-contactInfo'],
      socials: ['section-socialLinks', 'section-socials'],
      socialLinks: ['section-socialLinks', 'section-socials'],
      customFields: ['section-custom-fields', 'section-customFields'],
      'custom-fields': ['section-custom-fields', 'section-customFields'],
      teamMembers: ['section-teamMembers', 'section-team'],
      team: ['section-teamMembers', 'section-team'],
      company: ['section-company', 'section-companyInfo'],
      companyInfo: ['section-company', 'section-companyInfo'],
      virtualCard: ['virtual-card-section', 'section-virtual-card', 'section-virtualCard'],
      'virtual-card': ['virtual-card-section', 'section-virtual-card', 'section-virtualCard']
    };

    const candidateIds = targetIdMap[sectionKey] || [`section-${sectionKey}`, sectionKey];
    const selectors = candidateIds.map(id => `#${id}`).concat(`[data-section="${sectionKey}"]`).join(', ');

    const isElementVisible = (el: HTMLElement | null) => {
      if (!el) return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };

    const scrollPanelIfContainer = (panel: HTMLElement | null) => {
      if (!panel || !isElementVisible(panel)) return false;

      const overflowY = typeof window !== 'undefined' ? window.getComputedStyle(panel).overflowY : '';
      const isScrollableContainer =
        (overflowY === 'auto' || overflowY === 'scroll') &&
        panel.scrollHeight > panel.clientHeight + 2;

      if (!isScrollableContainer) return false;

      if (sectionKey === 'profile' || sectionKey === 'hero') {
        panel.scrollTo({ top: 0, behavior: 'smooth' });
        return true;
      }

      const targetEl = panel.querySelector<HTMLElement>(selectors);
      if (!targetEl) return false;

      const panelRect = panel.getBoundingClientRect();
      const elRect = targetEl.getBoundingClientRect();
      const offsetTop = elRect.top - panelRect.top + panel.scrollTop - 16;
      panel.scrollTo({ top: Math.max(0, offsetTop), behavior: 'smooth' });

      if (isAnyEditing) {
        const inputEl = targetEl.querySelector('input, textarea, select') as HTMLElement | null;
        if (inputEl) {
          setTimeout(() => inputEl.focus(), 250);
        }
      }
      return true;
    };

    const targetPanel = isFromMobile
      ? document.getElementById('mobile-profile-scroll-panel') ||
      document.getElementById('profile-scroll-panel')
      : document.getElementById('profile-scroll-panel') ||
      document.getElementById('mobile-profile-scroll-panel');

    if (!scrollPanelIfContainer(targetPanel)) {
      if (sectionKey === 'profile' || sectionKey === 'hero') {
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      } else {
        const searchRoot = targetPanel || document;
        const targetEl =
          searchRoot.querySelector<HTMLElement>(selectors) ||
          document.querySelector<HTMLElement>(selectors);

        if (targetEl) {
          if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
            const headerOffset = 76;
            const targetTop = Math.max(
              0,
              targetEl.getBoundingClientRect().top + window.scrollY - headerOffset
            );
            window.scrollTo({ top: targetTop, behavior: 'smooth' });
          } else if (typeof targetEl.scrollIntoView === 'function') {
            targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }

          if (isAnyEditing) {
            const inputEl = targetEl.querySelector('input, textarea, select') as HTMLElement | null;
            if (inputEl) {
              setTimeout(() => inputEl.focus(), 250);
            }
          }
        }
      }
    }

    const isMobileScreen = typeof window !== 'undefined' && window.innerWidth < 768;
    if (isFromMobile || isMobileScreen) {
      handleCloseSidebar();
    }
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, []);

  const showToast = (msg: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3000);
  };

  const navigateScreenMode = useCallback(
    (nextMode: ProfileScreenMode, slugOverride?: string) => {
      const safeMode: ProfileScreenMode =
        nextMode === 'edit' && !effectiveIsOwner ? 'preview' : nextMode;
      const slug =
        slugOverride ||
        profile.slug ||
        profile.id ||
        initialProfile.slug ||
        initialProfile.id;

      if (slug && typeof window !== 'undefined') {
        const nextUrl = buildProfileUrlForMode(slug, safeMode);
        if (window.location.pathname + window.location.search !== nextUrl) {
          window.history.pushState({ screenMode: safeMode }, '', nextUrl);
        }
      }

      if (safeMode !== 'edit') {
        setPreviewBackgroundTheme(null);
        setConfirmDiscard(false);
        setEditPhonePeek(null);
      } else {
        setAudiencePreview('owner');
        setConfirmDiscard(false);
        setJustSavedFeedback(false);
        setEditPhonePeek('editor');
        setPhoneScreenMode('preview');
        setPhoneSectionsOpen(false);
      }
      if (safeMode !== 'share') {
        setSharePhonePeek(null);
      } else {
        setSharePhonePeek('editor');
        setPhoneScreenMode('preview');
        setPhoneSectionsOpen(false);
      }
      setScreenMode(safeMode);
    },
    [effectiveIsOwner, profile.slug, profile.id, initialProfile.slug, initialProfile.id]
  );

  // Synchronize mutually exclusive screen mode with browser URL & history (Back / Forward)
  const discardUnsavedChangesRef = useRef(discardUnsavedChanges);
  useEffect(() => {
    discardUnsavedChangesRef.current = discardUnsavedChanges;
  }, [discardUnsavedChanges]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const slug = profile.slug || profile.id || initialProfile.slug || initialProfile.id;

    const syncFromUrl = () => {
      const resolved = resolveScreenModeFromSearch(window.location.search, effectiveIsOwner);
      if (resolved.needsUrlNormalization && slug) {
        window.history.replaceState(
          null,
          '',
          buildProfileUrlForMode(slug, resolved.mode)
        );
      }
      if (screenModeRef.current === 'edit' && resolved.mode !== 'edit') {
        discardUnsavedChangesRef.current();
        setPreviewBackgroundTheme(null);
        setConfirmDiscard(false);
        setEditPhonePeek(null);
      }
      if (resolved.mode === 'edit') {
        setEditPhonePeek((prev) => prev ?? 'editor');
      } else {
        setEditPhonePeek(null);
      }
      if (resolved.mode === 'share') {
        setSharePhonePeek((prev) => prev ?? 'editor');
      } else {
        setSharePhonePeek(null);
      }
      setScreenMode(resolved.mode);
    };

    const handleOpenEditEvent = () => {
      if (effectiveIsOwner) {
        navigateScreenMode('edit', slug);
      }
    };

    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    window.addEventListener('avtive_open_edit_mode', handleOpenEditEvent);
    return () => {
      window.removeEventListener('popstate', syncFromUrl);
      window.removeEventListener('avtive_open_edit_mode', handleOpenEditEvent);
    };
  }, [effectiveIsOwner, profile.slug, profile.id, initialProfile.slug, initialProfile.id, initialIsEditing, initialIsSharing, navigateScreenMode]);

  // Hydrate updated profile from localStorage ONLY for owner when cache is strictly newer than server
  useEffect(() => {
    if (effectiveIsOwner) {
      try {
        const cached =
          localStorage.getItem(`avtive_profile_${initialProfile.slug}`) ||
          localStorage.getItem(`avtive_profile_${initialProfile.id}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (
            parsed &&
            (parsed.id === initialProfile.id || parsed.slug === initialProfile.slug) &&
            parsed.updatedAt &&
            initialProfile.updatedAt &&
            new Date(parsed.updatedAt).getTime() > new Date(initialProfile.updatedAt).getTime()
          ) {
            setProfile(parsed);
            if (parsed.theme) setActiveTheme(parsed.theme);
          }
        }
      } catch { }
    }

    const handleProfileUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<ProfileData>;
      if (customEvent.detail) {
        const updated = customEvent.detail;
        if (updated.id === initialProfile.id || updated.slug === initialProfile.slug) {
          setProfile(updated);
          if (updated.theme) setActiveTheme(updated.theme);
        }
      }
    };

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key && e.key.startsWith('avtive_profile_') && e.newValue) {
        try {
          const updated = JSON.parse(e.newValue);
          if (updated && (updated.id === initialProfile.id || updated.slug === initialProfile.slug)) {
            setProfile(updated);
            if (updated.theme) setActiveTheme(updated.theme);
          }
        } catch { }
      }
    };

    window.addEventListener('avtive_profile_updated', handleProfileUpdate);
    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener('avtive_profile_updated', handleProfileUpdate);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [initialProfile.id, initialProfile.slug, initialProfile.updatedAt, effectiveIsOwner]);

  // Verify live session dynamically (catches expired sessions, multi-tab logout, and bfcache restore)
  useEffect(() => {
    let active = true;
    const checkSession = async () => {
      try {
        const res = await fetch('/api/auth/me', { cache: 'no-store' });
        if (!active) return;
        if (res.status === 401) {
          if (currentOwnerKey) setInvalidatedOwnerKey(currentOwnerKey);
          setCurrentUser(null);
          return;
        }
        const { data } = await safeParseJsonResponse(res);
        if (!active || !data) return;
        if (data.user) {
          setCurrentUser(data.user);
          if (isOwner && currentOwnerKey) {
            const ownerUserId = initialProfile.userId || profile.userId;
            const ownerEmail = initialProfile.email;
            const matchesOwner = Boolean(
              (ownerUserId && data.user.id === ownerUserId) ||
              (ownerEmail &&
                data.user.email &&
                ownerEmail.toLowerCase().trim() === data.user.email.toLowerCase().trim())
            );
            if (!matchesOwner) {
              setInvalidatedOwnerKey(currentOwnerKey);
            } else {
              setInvalidatedOwnerKey(null);
            }
          }
        } else if ('user' in data && data.user === null) {
          setCurrentUser(null);
          if (currentOwnerKey) setInvalidatedOwnerKey(currentOwnerKey);
        }
      } catch { }
    };

    checkSession();

    const handlePageShow = (e: PageTransitionEvent) => {
      if (e.persisted) checkSession();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && isOwner) {
        checkSession();
      }
    };
    window.addEventListener('pageshow', handlePageShow);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      active = false;
      window.removeEventListener('pageshow', handlePageShow);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isOwner, currentOwnerKey, initialProfile.userId, initialProfile.email, profile.userId]);

  // Check whether an authenticated non-owner visitor is already connected to this profile
  useEffect(() => {
    if (effectiveIsOwner || !currentUser?.id || !profile.id) {
      setVisitorIsConnected(Boolean(isConnected));
      return;
    }
    let active = true;
    fetch(`/api/profile/connect?profileId=${encodeURIComponent(profile.id)}`, { cache: 'no-store' })
      .then((res) =>
        res.ok ? safeParseJsonResponse<{ connected?: boolean }>(res).then((r) => r.data) : null
      )
      .then((data) => {
        if (active && data && typeof data.connected === 'boolean') {
          setVisitorIsConnected(data.connected);
        }
      })
      .catch(() => { });
    return () => {
      active = false;
    };
  }, [effectiveIsOwner, currentUser?.id, profile.id, isConnected]);

  const handleToggleTheme = () => {
    toggleDarkMode();
  };

  const handleLogout = async () => {
    try {
      const emailToRemember = currentUser?.email || profile?.email;
      if (emailToRemember) {
        localStorage.setItem('avtive_remembered_identifier', emailToRemember);
      }
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      try {
        sessionStorage.removeItem('avtive_active_session');
      } catch { }
      setCurrentUser(null);
      window.location.replace('/login');
    }
  };

  const handleSaveEdits = async (updatedData: ProfileData) => {
    try {
      // Sanitize custom fields: filter out entries that have neither a label nor a value
      const sanitizedCustomFields = Array.isArray(updatedData.customFields)
        ? updatedData.customFields.filter(f => (f.label && f.label.trim()) || (f.value && f.value.trim()))
        : updatedData.customFields;

      // Sanitize certifications: filter out entries that have neither a name nor an issuer
      const sanitizedCertifications = Array.isArray(updatedData.certifications)
        ? updatedData.certifications.filter(c => (c.name && c.name.trim()) || (c.issuer && c.issuer.trim()))
        : updatedData.certifications;

      const payload = {
        ...updatedData,
        customFields: sanitizedCustomFields,
        certifications: sanitizedCertifications
      };

      // Pre-upload raw base64 images to Cloudinary to avoid 413 Payload Too Large on /api/profile/update
      if (payload.avatar && typeof payload.avatar === 'string' && payload.avatar.startsWith('data:')) {
        try {
          payload.avatar = await uploadImageToStorage(payload.avatar, 'avatars', {
            profileId: profile.id || profile.slug,
            field: 'avatar'
          });
        } catch (uploadErr) {
          console.warn('Avatar pre-upload warning:', uploadErr);
        }
      }
      if (payload.coverImage && typeof payload.coverImage === 'string' && payload.coverImage.startsWith('data:')) {
        try {
          payload.coverImage = await uploadImageToStorage(payload.coverImage, 'profiles', {
            profileId: profile.id || profile.slug,
            field: 'coverImage'
          });
        } catch (uploadErr) {
          console.warn('Cover pre-upload warning:', uploadErr);
        }
      }

      // Never overwrite existing saved images with an empty value
      if (!payload.avatar) {
        if (currentDraft?.avatar) {
          payload.avatar = currentDraft.avatar;
        } else if (profile.avatar) {
          payload.avatar = profile.avatar;
        }
      }
      if (!payload.coverImage) {
        if (currentDraft?.coverImage) {
          payload.coverImage = currentDraft.coverImage;
        } else if (profile.coverImage) {
          payload.coverImage = profile.coverImage;
        }
      }

      // If no dirty changes exist compared to baseline profile, no-op without sending request
      if (!isProfileDirty(payload, profile)) {
        setPhoneScreenMode('preview');
        setPhoneSectionsOpen(false);
        navigateScreenMode('preview', profile.slug || profile.id);
        return;
      }

      const result = await saveProfile(payload);
      if (!result.ok) {
        throw new Error(result.error || 'Failed to save changes.');
      }

      const savedProfile = result.profile || payload;
      setProfile(savedProfile);
      setCurrentDraft(savedProfile);
      setPhoneScreenMode('preview');
      setPhoneSectionsOpen(false);
      navigateScreenMode('preview', savedProfile.slug || savedProfile.id || profile.slug || profile.id);
      try {
        localStorage.setItem(`avtive_profile_${savedProfile.slug || savedProfile.id}`, JSON.stringify(savedProfile));
        localStorage.setItem(`avtive_profile_${savedProfile.id}`, JSON.stringify(savedProfile));
        localStorage.setItem('avtive_last_saved_profile', JSON.stringify(savedProfile));
        window.dispatchEvent(new CustomEvent('avtive_profile_updated', { detail: savedProfile }));
      } catch { }
      showToast('Profile saved successfully!');
    } catch (err: any) {
      console.error('Update profile error:', err);
      showToast(err.message || 'Failed to save profile changes.');
      throw err;
    }
  };

  const handleSavePartial = async (partialData: Partial<ProfileData>, explicitClearFields?: string[]): Promise<ProfileData> => {
    try {
      const sanitizedPartial = { ...partialData };
      if (sanitizedPartial.avatar && typeof sanitizedPartial.avatar === 'string' && sanitizedPartial.avatar.startsWith('data:')) {
        try {
          sanitizedPartial.avatar = await uploadImageToStorage(sanitizedPartial.avatar, 'avatars', {
            profileId: profile.id || profile.slug,
            field: 'avatar'
          });
        } catch (uploadErr) {
          console.warn('Avatar upload warning in handleSavePartial:', uploadErr);
        }
      }
      if (sanitizedPartial.coverImage && typeof sanitizedPartial.coverImage === 'string' && sanitizedPartial.coverImage.startsWith('data:')) {
        try {
          sanitizedPartial.coverImage = await uploadImageToStorage(sanitizedPartial.coverImage, 'profiles', {
            profileId: profile.id || profile.slug,
            field: 'coverImage'
          });
        } catch (uploadErr) {
          console.warn('Cover upload warning in handleSavePartial:', uploadErr);
        }
      }

      // Compute clearFields for any empty array or empty string (including intentional Remove Photo/Cover)
      const autoClearFields: string[] = Array.isArray(explicitClearFields) ? [...explicitClearFields] : [];
      if ('avatar' in partialData && !sanitizedPartial.avatar) {
        sanitizedPartial.avatar = '';
        if (!autoClearFields.includes('avatar')) autoClearFields.push('avatar');
      }
      if ('coverImage' in partialData && !sanitizedPartial.coverImage) {
        sanitizedPartial.coverImage = '';
        if (!autoClearFields.includes('coverImage')) autoClearFields.push('coverImage');
      }
      for (const [key, val] of Object.entries(sanitizedPartial)) {
        if (val === null) {
          if (!autoClearFields.includes(key)) autoClearFields.push(key);
        } else if (Array.isArray(val) && val.length === 0) {
          if (!autoClearFields.includes(key)) autoClearFields.push(key);
        } else if (typeof val === 'string' && val.trim() === '') {
          if (!autoClearFields.includes(key)) autoClearFields.push(key);
        }
      }

      const res = await fetch('/api/profile/update', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileId: profile.id,
          updatedData: sanitizedPartial,
          clearFields: autoClearFields
        })
      });

      const { data } = await safeParseJsonResponse(res);

      if (!res.ok) {
        if (res.status === 413) {
          throw new Error('Section update payload is too large.');
        }
        throw new Error(data?.error || `Failed to save changes (${res.status}).`);
      }

      // Check appliedKeys, skippedKeys, and rejectedKeys
      if (data?.rejectedKeys && data.rejectedKeys.length > 0) {
        throw new Error(`Failed to save: rejected keys [${data.rejectedKeys.join(', ')}]`);
      }
      if (data?.skippedKeys && data.skippedKeys.length > 0) {
        throw new Error(`Failed to save: skipped keys [${data.skippedKeys.join(', ')}]`);
      }

      const updated = data?.profile || { ...profile, ...sanitizedPartial };
      setProfile(updated);
      setCurrentDraft(updated);
      handleProfileSectionSaveSuccess(updated);
      try {
        localStorage.setItem(`avtive_profile_${updated.slug || updated.id}`, JSON.stringify(updated));
        localStorage.setItem(`avtive_profile_${updated.id}`, JSON.stringify(updated));
        localStorage.setItem('avtive_last_saved_profile', JSON.stringify(updated));
        window.dispatchEvent(new CustomEvent('avtive_profile_updated', { detail: updated }));
      } catch { }
      showToast('Changes saved successfully!');
      return updated;
    } catch (err: any) {
      console.error('Update section error:', err);
      showToast(err.message || 'Failed to save changes.');
      throw err;
    }
  };

  const handleSaveContact = (targetProfile?: ProfileData) => {
    const contactProfile = targetProfile || profile;
    try {
      downloadVCard(contactProfile);
      showToast('Contact card downloaded!');
    } catch {
      showToast('Contact information saved!');
    }
  };

  const handleDraftChange = (draft: ProfileData) => {
    setCurrentDraft(draft);
    updateProfilePartial(draft);
  };

  const handleOpenEditMode = () => {
    if (!effectiveIsOwner) return;
    setDesktopOpen(false);
    setMobileOpen(false);
    handleCloseSidebar();
    setAudiencePreview('owner');
    setEditPhonePeek('editor');
    navigateScreenMode('edit');
  };

  const handlePhoneEditAction = () => {
    if (!effectiveIsOwner) return;
    setDesktopOpen(false);
    setMobileOpen(false);
    setPhoneSectionsOpen(false);
    handleCloseSidebar();
    setAudiencePreview('owner');
    setConfirmDiscard(false);
    setJustSavedFeedback(false);
    setPhoneScreenMode('edit');
  };

  const handleOpenShareFromPhone = () => {
    if (isAnyEditing && hasUnsavedWork) {
      showToast('Click Done to finish editing before sharing.');
      return;
    }
    setDesktopOpen(false);
    setMobileOpen(false);
    setPhoneSectionsOpen(false);
    handleCloseSidebar();
    setShareTargetProfileId(profile.id);
    setPhoneScreenMode('share');
  };

  const handleSelectTeamMember = (member: any) => {
    const slug =
      member?.profileId === 'individual'
        ? 'syedmesumraza'
        : member?.profileId === 'team-member'
          ? 'hamza-malik'
          : member?.profileSlug || member?.profileId || member?.id;
    if (slug) {
      router.push(`/profile/${encodeURIComponent(slug)}`);
    }
  };

  const handleViewCompany = (companyId?: string, isFromMobile = previewViewMode === 'mobile') => {
    const targetCompany = companyId || profile.companyId;
    if (targetCompany && targetCompany !== profile.slug && targetCompany !== profile.id) {
      router.push(`/profile/${encodeURIComponent(targetCompany)}`);
    } else if (isPreviewMode || isEditing) {
      handleSectionSelect('companyInfo', isFromMobile);
    }
  };

  const handleCancelEdit = () => {
    setAutosavePaused(false);
    discardUnsavedChanges();
    setPreviewBackgroundTheme(null);
    setConfirmDiscard(false);
    setEditPhonePeek(null);
    setPhoneScreenMode('preview');
    setPhoneSectionsOpen(false);
    const baseline = savedBaseline || profile;
    const baselineTheme =
      baseline.theme && baseline.theme !== 'default' ? baseline.theme : 'editorial';
    setProfile(baseline);
    setCurrentDraft(baseline);
    setActiveTheme(baselineTheme);
    navigateScreenMode('preview', baseline.slug || baseline.id || initialProfile.slug || initialProfile.id);
  };

  const hasUnsavedWork = isDirty || autosaveStatus === 'saving' || autosaveStatus === 'error';

  const handleToolbarCancelClick = () => {
    if (hasUnsavedWork && !confirmDiscard) {
      setAutosavePaused(true);
      setConfirmDiscard(true);
      return;
    }
    handleCancelEdit();
  };

  const handleConfirmDiscard = () => {
    handleCancelEdit();
  };

  const handleOpenShareMode = () => {
    setDesktopOpen(false);
    setMobileOpen(false);
    setPhoneSectionsOpen(false);
    setPhoneScreenMode('preview');
    handleCloseSidebar();
    setShareTargetProfileId(profile.id);
    setSharePhonePeek('editor');
    navigateScreenMode('share');
  };

  const handleCloseShareMode = () => {
    setSharePhonePeek(null);
    navigateScreenMode('preview');
  };

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isAnyEditing) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isAnyEditing]);

  // Mobile best-effort flush on page hidden or mobile app backgrounding
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && isAnyEditing) {
        flushAutosave(undefined, { keepalive: true }).catch(() => { });
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handleVisibilityChange);
    };
  }, [isAnyEditing, flushAutosave]);

  const handlePhoneSaveOnly = async () => {
    try {
      if (isUploadingAvatar || isUploadingCover) {
        showToast('Please wait for image upload to complete before saving.');
        return;
      }
      const result = await flushAutosave();
      if (!result.ok) {
        showToast(result.error || 'Failed to save changes. Please try again.');
        return;
      }
      const freshProfile = result.profile || liveProfile;
      const savedTheme =
        freshProfile.theme && freshProfile.theme !== 'default'
          ? freshProfile.theme
          : resolvedActiveTheme;
      setJustSavedFeedback(true);
      setConfirmDiscard(false);
      setProfile(freshProfile);
      setCurrentDraft(freshProfile);
      setActiveTheme(savedTheme);
      showToast('Changes saved successfully!');
    } catch (err: any) {
      console.error('Update profile error:', err);
      showToast(err?.message || 'Failed to save changes.');
    }
  };

  const handleSaveAndExit = async () => {
    try {
      if (isUploadingAvatar || isUploadingCover) {
        showToast('Please wait for image upload to complete before saving.');
        return;
      }

      // Flush autosave with NO override object
      const result = await flushAutosave();
      if (!result.ok) {
        showToast(result.error || 'Failed to save changes. Please try again.');
        return; // Stay in edit mode, keep all unsaved changes
      }

      const freshProfile = result.profile || liveProfile;
      const savedTheme =
        freshProfile.theme && freshProfile.theme !== 'default'
          ? freshProfile.theme
          : resolvedActiveTheme;
      setJustSavedFeedback(true);
      setPreviewBackgroundTheme(null);
      setConfirmDiscard(false);
      setEditPhonePeek(null);
      setPhoneScreenMode('preview');
      setPhoneSectionsOpen(false);
      setProfile(freshProfile);
      setCurrentDraft(freshProfile);
      setActiveTheme(savedTheme);
      navigateScreenMode('preview', freshProfile.slug || freshProfile.id || initialProfile.slug || initialProfile.id);
      showToast('Profile saved successfully!');
    } catch (err: any) {
      console.error('Update profile error:', err);
      showToast(err?.message || 'Failed to save changes.');
    }
  };

  const handleReturnToView = (updatedProfile?: ProfileData) => {
    const fresh = updatedProfile || profile;
    setProfile(fresh);
    if (fresh.theme && fresh.theme !== 'default') setActiveTheme(fresh.theme);
    setEditPhonePeek(null);
    setPhoneScreenMode('preview');
    setPhoneSectionsOpen(false);
    navigateScreenMode('preview', fresh.slug || fresh.id || profile.slug || profile.id);
    router.refresh();
  };

  const cardProfile = useMemo(() => {
    const base = isAnyEditing ? liveProfile : profile;
    return {
      ...base,
      sectionVisibility: isAnyEditing
        ? liveProfile.sectionVisibility || base.sectionVisibility
        : base.sectionVisibility,
      sharingSettings: isAnyEditing
        ? liveProfile.sharingSettings || base.sharingSettings
        : base.sharingSettings,
      connectionSettings: isAnyEditing
        ? liveProfile.connectionSettings ?? base.connectionSettings
        : base.connectionSettings,
      fieldPrivacy: isAnyEditing
        ? liveProfile.fieldPrivacy ?? base.fieldPrivacy
        : base.fieldPrivacy,
      sectionOrder: isAnyEditing
        ? liveProfile.sectionOrder || base.sectionOrder
        : base.sectionOrder,
      savedBackgroundThemeIds: isAnyEditing
        ? liveProfile.savedBackgroundThemeIds ?? base.savedBackgroundThemeIds
        : base.savedBackgroundThemeIds,
      backgroundType: previewBackgroundTheme
        ? 'occasion'
        : isAnyEditing
          ? liveProfile.backgroundType
          : base.backgroundType,
      activeBackgroundThemeId: previewBackgroundTheme
        ? previewBackgroundTheme.id
        : isAnyEditing
          ? liveProfile.activeBackgroundThemeId
          : base.activeBackgroundThemeId,
      introductionMedia:
        isAnyEditing && liveProfile.introductionMedia !== undefined
          ? liveProfile.introductionMedia
          : base.introductionMedia,
      type: profileType,
      theme: resolvedActiveTheme
    };
  }, [profile, isAnyEditing, liveProfile, profileType, resolvedActiveTheme, previewBackgroundTheme]);

  const ownerProfiles = React.useMemo(() => {
    if (!effectiveIsOwner) return [];
    const baseList = userProfiles && userProfiles.length > 0 ? userProfiles : [profile];
    const seen = new Set<string>();
    const list = baseList.map((p) => {
      seen.add(p.id);
      if (p.id === profile.id) return profile;
      return updatedProfilesById[p.id] || p;
    });
    if (!seen.has(profile.id)) list.unshift(profile);
    return list;
  }, [effectiveIsOwner, userProfiles, profile, updatedProfilesById]);

  const selectedShareBaseProfile = useMemo(() => {
    if (!effectiveIsOwner) return profile;
    return (
      ownerProfiles.find(
        (p) => p.id === shareTargetProfileId || p.slug === shareTargetProfileId
      ) || profile
    );
  }, [effectiveIsOwner, ownerProfiles, shareTargetProfileId, profile]);

  const activeShareFields = useMemo(() => {
    const pid = selectedShareBaseProfile.id;
    const draft = shareDraftSelections[pid];
    if (Array.isArray(draft)) return draft;
    const preset = shareDraftPresets[pid];
    const presetKey: SharePresetKey = preset && preset !== 'custom' ? preset : 'general';
    return getPresetFieldsForProfile(selectedShareBaseProfile, presetKey);
  }, [selectedShareBaseProfile, shareDraftSelections, shareDraftPresets]);

  const sharePhoneProfile = useMemo<ProfileData>(() => {
    if (!effectiveIsOwner) return cardProfile;
    const sanitized = sanitizeProfileForShare(selectedShareBaseProfile, {
      selectedFields: activeShareFields
    });
    return {
      ...sanitized,
      profileVisibility: 'public'
    };
  }, [effectiveIsOwner, cardProfile, selectedShareBaseProfile, activeShareFields]);

  const isPreviewMode = screenMode === 'preview';
  const effectiveAudience: ProfileAudience = effectiveIsOwner ? audiencePreview : 'public';
  const previewProfile = useMemo<ProfileData>(() => {
    return sanitizeProfileForAudience(cardProfile, effectiveAudience);
  }, [cardProfile, effectiveAudience]);
  const previewCanEdit = isPreviewMode && effectiveAudience === 'owner' && effectiveIsOwner;
  const previewIsConnected =
    isPreviewMode && (effectiveIsOwner ? effectiveAudience === 'connection' : visitorIsConnected);

  const phoneProfile =
    isPhoneSharing || (isSharing && !isPhoneEditing)
      ? sharePhoneProfile
      : isPhoneEditing || isEditing
        ? cardProfile
        : previewProfile;
  const phoneCanEdit =
    isPhoneEditing || (isEditing && !isPhoneSharing)
      ? effectiveIsOwner
      : isPhoneSharing || isSharing
        ? false
        : previewCanEdit;
  const phoneIsConnected = isAnyEditing || isSharing || isPhoneSharing ? false : previewIsConnected;
  const phoneThemeKey: ProfileTheme =
    phoneProfile.theme && phoneProfile.theme !== 'default'
      ? phoneProfile.theme
      : resolvedActiveTheme;
  const phoneThemeConfig = getThemeConfig(phoneThemeKey);
  const phoneProfileType = normalizeProfileType(phoneProfile.type || profileType);

  const activeModalProfile =
    isPhoneSharing || isSharing
      ? sharePhoneProfile
      : isAnyEditing
        ? cardProfile
        : previewProfile;

  const desktopBgSource =
    isSharing && effectiveIsOwner
      ? selectedShareBaseProfile
      : isPreviewMode && !isPhoneEditing
        ? previewProfile
        : cardProfile;
  const hasCustomBackgroundMode =
    resolveBackgroundMode({
      ...desktopBgSource,
      ...(isAnyEditing && previewBackgroundTheme
        ? { backgroundType: 'occasion', activeBackgroundThemeId: previewBackgroundTheme.id }
        : {}),
    }) !== 'default';
  const phoneHasCustomBackground =
    !isPhoneSharing &&
    resolveBackgroundMode({
      ...phoneProfile,
      ...(isAnyEditing && previewBackgroundTheme
        ? { backgroundType: 'occasion', activeBackgroundThemeId: previewBackgroundTheme.id }
        : {}),
    }) !== 'default';
  const isProfileSurface = !isSharing;
  const hasCustomBackground = isProfileSurface && hasCustomBackgroundMode;
  const showWallpaperLayer = hasCustomBackgroundMode;

  const handleSelectProfileTypeNav = (type: ProfileType) => {
    const target = ownerProfiles.find(
      (p) => normalizeProfileType(p.type) === type && p.id !== profile.id
    );
    if (target) {
      router.push(`/profile/${encodeURIComponent(target.slug || target.id)}`);
      return;
    }
    setProfileType(type);
  };

  const persistentMobilePreview = (
    <div className="w-full h-full flex-1 flex flex-col min-h-0 relative overflow-hidden">
      {isPhoneSharing ? (
        <div
          id="mobile-share-scroll-panel"
          data-testid="mobile-share-panel"
          className="relative z-10 flex-1 w-full min-h-0 overflow-y-auto overscroll-contain bg-zinc-50 dark:bg-black"
        >
          {effectiveIsOwner ? (
            <UnifiedShareWorkspace
              isOpen={true}
              onClose={() => setPhoneScreenMode('preview')}
              viewMode="mobile"
              profile={profile}
              userProfiles={ownerProfiles}
              selectedProfileId={shareTargetProfileId}
              onSelectProfileId={setShareTargetProfileId}
              draftSelectionsByProfile={shareDraftSelections}
              onUpdateDraftSelection={(pid, fields) =>
                setShareDraftSelections((prev) => ({ ...prev, [pid]: fields }))
              }
              draftPresetByProfile={shareDraftPresets}
              onUpdateDraftPreset={(pid, preset) =>
                setShareDraftPresets((prev) => ({ ...prev, [pid]: preset }))
              }
              isDark={isDark}
              onAuthRequired={() => setCurrentUser(null)}
              onSwitchToPublicShare={() => {
                if (currentOwnerKey) setInvalidatedOwnerKey(currentOwnerKey);
                setCurrentUser(null);
              }}
              onCopySuccess={() => showToast('Secure link copied!')}
              onUpdateProfile={(updated) => {
                setUpdatedProfilesById((prev) => ({ ...prev, [updated.id]: updated }));
                if (updated.id === profile.id) {
                  setProfile(updated);
                  setCurrentDraft(updated);
                  updateProfilePartial(updated);
                }
              }}
            />
          ) : (
            <VisitorPublicShareView
              profile={profile}
              onClose={() => setPhoneScreenMode('preview')}
              viewMode="mobile"
              onCopySuccess={() => showToast('Public profile link copied!')}
            />
          )}
        </div>
      ) : (
        <>
          {/* Original Mobile Site Header inside Phone Frame */}
          <div className="shrink-0 z-40 w-full">
            <HeaderNav
              currentProfile={phoneProfile}
              profileType={phoneProfileType}
              onSelectProfileType={handleSelectProfileTypeNav}
              onOpenMyCard={() => handleSelectProfileTypeNav('individual')}
              canEdit={phoneCanEdit}
              isEditing={isPhoneEditing}
              isSharing={false}
              showEditActionsInHeader={false}
              onOpenEdit={phoneCanEdit ? handlePhoneEditAction : undefined}
              onOpenShare={handleOpenShareFromPhone}
              isDark={isDark}
              onToggleTheme={handleToggleTheme}
              theme={phoneThemeConfig}
              isMobilePreview={true}
              session={phoneCanEdit ? currentUser : null}
              onLogout={phoneCanEdit ? handleLogout : undefined}
              onToggleSections={() => setPhoneSectionsOpen((v) => !v)}
            />
          </div>

          {/* In-Phone Compact Editing Toolbar */}
          {isPhoneEditing && (
            <div
              data-testid="mobile-inline-edit-toolbar"
              aria-label="Mobile Edit Profile Controls"
              className={`w-full border-b ${phoneThemeConfig.divider} ${phoneThemeConfig.headerBg} backdrop-blur-md shrink-0 z-30`}
            >
              <div className="px-2.5 py-1.5 space-y-1.5">
                <div className="flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    onClick={handleToolbarCancelClick}
                    disabled={isSaving}
                    className={`min-h-[30px] px-2 rounded-lg text-[11px] font-semibold ${phoneThemeConfig.textSecondary} hover:opacity-90 border ${phoneThemeConfig.cardBorder} ${phoneThemeConfig.cardBg} transition-colors cursor-pointer disabled:opacity-50 shrink-0`}
                  >
                    Cancel
                  </button>

                  <div className="min-w-0 flex items-center gap-1 text-[10px]">
                    <span className="font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-zinc-950 text-white dark:bg-white dark:text-black shrink-0">
                      Edit
                    </span>
                    {autosaveStatus === 'saving' ? (
                      <span className="font-medium text-amber-600 dark:text-amber-400 truncate">Saving...</span>
                    ) : autosaveStatus === 'error' ? (
                      <span className="font-medium text-rose-600 dark:text-rose-400 truncate">Retry</span>
                    ) : isDirty ? (
                      <span className={`font-medium ${phoneThemeConfig.textMuted} truncate`}>Unsaved</span>
                    ) : (
                      <span className="font-medium text-emerald-600 dark:text-emerald-400 truncate">Saved</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={handlePhoneSaveOnly}
                      disabled={isSaving}
                      className={`min-h-[30px] px-2 rounded-lg border ${phoneThemeConfig.cardBorder} ${phoneThemeConfig.cardBg} ${phoneThemeConfig.textPrimary} text-[11px] font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50`}
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveAndExit}
                      disabled={isSaving}
                      className={`min-h-[30px] px-2.5 rounded-lg ${phoneThemeConfig.btnPrimary} text-[11px] font-bold hover:opacity-90 cursor-pointer disabled:opacity-50 flex items-center gap-1`}
                    >
                      {isSaving ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : justSavedFeedback ? (
                        <Check className="w-3 h-3" />
                      ) : null}
                      <span>Done</span>
                    </button>
                  </div>
                </div>

                {confirmDiscard && (
                  <div
                    data-testid="mobile-confirm-discard-bar"
                    className={`px-2.5 py-1.5 rounded-lg border ${phoneThemeConfig.cardBorder} ${phoneThemeConfig.subCardBg} flex items-center justify-between gap-2 text-[11px]`}
                  >
                    <span className={`font-semibold ${phoneThemeConfig.textPrimary}`}>
                      Discard changes?
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmDiscard(false)}
                        className={`px-2 py-1 rounded-md text-[10px] font-semibold border ${phoneThemeConfig.cardBorder} ${phoneThemeConfig.cardBg} ${phoneThemeConfig.textPrimary} cursor-pointer`}
                      >
                        Keep editing
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmDiscard}
                        className="px-2 py-1 rounded-md text-[10px] font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                      >
                        Discard
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* In-Phone Scoped Sections Navigation Drawer */}
          {phoneSectionsOpen && (
            <div className="absolute inset-0 z-50 overflow-hidden">
              <div
                onClick={() => setPhoneSectionsOpen(false)}
                className="absolute inset-0 bg-black/45 cursor-pointer"
              />
              <div className="absolute inset-x-0 bottom-0 max-h-[82%] rounded-t-2xl shadow-2xl overflow-hidden bg-white dark:bg-zinc-950">
                <DesktopProfileSidebar
                  onClose={() => setPhoneSectionsOpen(false)}
                  onSelectSection={(sectionKey) => {
                    setPhoneSectionsOpen(false);
                    handleSectionSelect(sectionKey, true);
                  }}
                  isPublicView={!isPhoneEditing}
                />
              </div>
            </div>
          )}

          {/* Original Scrollable Smartphone Profile Viewport */}
          <div
            className={`relative flex-1 min-h-0 w-full flex flex-col overflow-hidden ${phoneHasCustomBackground ? 'bg-transparent' : phoneThemeConfig.pageBg
              }`}
          >
            {phoneHasCustomBackground && (
              <ProfileBackgroundLayer
                profile={phoneProfile}
                overrideOccasionThemeId={isAnyEditing ? previewBackgroundTheme?.id : undefined}
                contained={true}
              />
            )}
            <div
              id="mobile-profile-scroll-panel"
              onClick={() => {
                if (phoneSectionsOpen) setPhoneSectionsOpen(false);
              }}
              className={`relative z-10 flex-1 w-full min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain transition-all duration-300 smooth-scroll-container ${phoneHasCustomBackground ? 'p-2.5' : ''
                }`}
            >
              <div
                data-testid="mobile-preview-card-shell"
                data-editing={isPhoneEditing ? 'true' : 'false'}
                className={`w-full mx-auto transition-all duration-300 ${phoneHasCustomBackground
                  ? `rounded-2xl border shadow-lg ${phoneThemeConfig.cardBorder} ${phoneThemeConfig.cardBg} overflow-clip`
                  : phoneThemeConfig.cardBg
                  }`}
              >
                {effectiveIsOwner && !isSharing && phoneProfile.profileVisibility === 'private' && (
                  <div className="px-3 py-1.5 bg-zinc-100 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-center text-[10px] font-semibold text-zinc-700 dark:text-zinc-300">
                    Private profile — Visitors see your name only
                  </div>
                )}
                <AvtiveDigitalCard
                  profile={phoneProfile}
                  userProfiles={ownerProfiles}
                  canEdit={phoneCanEdit}
                  livePreviewOnly={isEditing && !isPhoneEditing}
                  isEditing={isPhoneEditing}
                  onPreviewBackgroundTheme={isAnyEditing ? setPreviewBackgroundTheme : undefined}
                  onShowToast={showToast}
                  isConnected={phoneIsConnected}
                  onDraftChange={handleDraftChange}
                  onOpenEdit={phoneCanEdit ? handlePhoneEditAction : undefined}
                  onCancelEdit={handleCancelEdit}
                  onSaveEdits={phoneCanEdit ? handleSaveEdits : undefined}
                  onSavePartial={phoneCanEdit ? handleSavePartial : undefined}
                  onSaveContact={() => handleSaveContact(phoneProfile)}
                  onOpenShare={handleOpenShareFromPhone}
                  onOpenConnect={() => setIsConnectModalOpen(true)}
                  onOpenQRModal={() => setIsQRModalOpen(true)}
                  onOpenResumeModal={() => setIsResumeModalOpen(true)}
                  onSelectProject={(project) => setSelectedProject(project)}
                  onSelectTeamMember={handleSelectTeamMember}
                  onViewCompany={(cid) => handleViewCompany(cid, true)}
                  isDark={isDark}
                  viewMode="mobile"
                  activeSection={activeTabSection}
                  onSelectSection={(sec) => handleSectionSelect(sec, true)}
                  onToggleSections={() => setPhoneSectionsOpen((v) => !v)}
                  onToggleSectionsDrawer={() => setPhoneSectionsOpen((v) => !v)}
                  onToggleMobileSections={() => setPhoneSectionsOpen((v) => !v)}
                  isSectionsDrawerOpen={phoneSectionsOpen}
                  isMobileSectionsOpen={phoneSectionsOpen}
                />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );

  const previewDesktopContent = (
    <div className="relative flex-1 min-h-0 w-full flex flex-col overflow-hidden">
      {/* Section Navigation Drawer on Desktop (>= lg) */}
      <AnimatePresence>
        {desktopOpen && (
          <div className="hidden lg:block">
            <motion.div
              key="desktop-sidebar-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={handleCloseDesktop}
              className="fixed inset-0 bg-black/40 z-50 cursor-pointer"
            />
            <motion.div
              key="desktop-sidebar-drawer"
              initial={{ y: '100%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              transition={{ type: 'spring', damping: 28, stiffness: 260 }}
              onMouseEnter={handlePanelMouseEnter}
              onMouseLeave={handlePanelMouseLeave}
              className="fixed inset-x-0 bottom-0 z-50 w-full max-w-md mx-auto max-h-[82dvh] rounded-t-3xl shadow-2xl overflow-hidden"
            >
              <DesktopProfileSidebar
                onClose={handleCloseDesktop}
                onSelectSection={handleDesktopSectionSelect}
                isPublicView={true}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Section Navigation Drawer on Mobile (< lg) */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="lg:hidden">
            <motion.div
              key="mobile-viewport-sidebar-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={handleCloseMobile}
              className="fixed inset-0 bg-black/40 z-50 cursor-pointer"
            />
            <motion.div
              key="mobile-viewport-sidebar-drawer"
              initial={{ y: '100%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              transition={{ type: 'spring', damping: 28, stiffness: 260 }}
              className="fixed inset-x-0 bottom-0 z-50 w-full max-w-md mx-auto max-h-[82dvh] rounded-t-3xl shadow-2xl overflow-hidden"
            >
              <DesktopProfileSidebar
                onClose={handleCloseMobile}
                onSelectSection={handleMobileSectionSelect}
                isPublicView={true}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Scrollable Desktop / Main Preview Content */}
      <main
        id="profile-scroll-panel"
        onClick={() => {
          if (desktopOpen) handleCloseDesktop();
          if (mobileOpen) handleCloseMobile();
          if (isSidebarOpen) handleCloseSidebar();
        }}
        className={`w-full flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y transition-all duration-300 ${previewViewMode === 'mobile'
          ? 'px-3 sm:px-6 py-4 sm:py-8'
          : hasCustomBackground
            ? 'px-2.5 sm:px-6 lg:px-8 py-3 sm:py-6'
            : 'px-0 sm:px-6 lg:px-8 py-0 sm:py-6'
          }`}
      >
        <div
          data-testid="profile-card-shell"
          data-view-mode={previewViewMode}
          data-editing={isEditing ? 'true' : 'false'}
          className={`@container w-full mx-auto transition-all duration-300 ${previewViewMode === 'mobile'
            ? 'max-w-[390px] rounded-2xl border shadow-xl'
            : `max-w-3xl ${hasCustomBackground
              ? 'rounded-2xl sm:rounded-3xl border shadow-xl'
              : 'rounded-none sm:rounded-3xl border-0 sm:border shadow-none sm:shadow-xl'
            }`
            } ${activeThemeConfig.cardBorder} ${activeThemeConfig.cardBg} overflow-clip relative`}
        >
          {effectiveIsOwner && (isEditing ? cardProfile : previewProfile).profileVisibility === 'private' && (
            <div className="px-4 py-2 bg-zinc-100 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-center text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
              Private profile — Visitors see your name only
            </div>
          )}
          <AvtiveDigitalCard
            profile={isEditing ? cardProfile : previewProfile}
            userProfiles={ownerProfiles}
            canEdit={isEditing ? effectiveIsOwner : previewCanEdit}
            isEditing={isEditing}
            onPreviewBackgroundTheme={(isEditing || previewCanEdit) ? setPreviewBackgroundTheme : undefined}
            onShowToast={showToast}
            isConnected={isEditing ? false : previewIsConnected}
            onDraftChange={handleDraftChange}
            onOpenEdit={(isEditing || previewCanEdit) ? handleOpenEditMode : undefined}
            onCancelEdit={handleCancelEdit}
            onSaveEdits={effectiveIsOwner ? handleSaveEdits : undefined}
            onSavePartial={effectiveIsOwner ? handleSavePartial : undefined}
            onSaveContact={() => handleSaveContact(isEditing ? cardProfile : previewProfile)}
            onOpenShare={handleOpenShareMode}
            onOpenConnect={() => setIsConnectModalOpen(true)}
            onOpenQRModal={() => setIsQRModalOpen(true)}
            onOpenResumeModal={() => setIsResumeModalOpen(true)}
            onSelectProject={(project) => setSelectedProject(project)}
            onSelectTeamMember={handleSelectTeamMember}
            onViewCompany={(cid) => handleViewCompany(cid, previewViewMode === 'mobile')}
            isDark={isDark}
            viewMode={previewViewMode === 'mobile' ? 'mobile' : 'standard'}
            activeSection={activeTabSection}
            onSelectSection={(sec) => handleSectionSelect(sec, false)}
            onToggleSections={handleTriggerClick}
            onSectionsMouseEnter={handleTriggerMouseEnter}
            onSectionsMouseLeave={handleTriggerMouseLeave}
            isSidebarOpen={isSidebarOpen}
            onToggleMobileSections={handleToggleMobile}
            isMobileSectionsOpen={mobileOpen}
            onToggleDesktopSections={handleToggleDesktop}
            isDesktopSectionsOpen={desktopOpen}
          />
        </div>
      </main>
    </div>
  );

  const shareDesktopContent = (
    <div
      id="share-scroll-panel"
      className={`w-full flex-1 min-h-0 flex flex-col transition-all duration-300 ${previewViewMode === 'mobile'
        ? 'overflow-y-auto overscroll-contain touch-pan-y px-3 sm:px-6 py-4 sm:py-8'
        : 'overflow-hidden'
        }`}
    >
      <div
        data-testid="share-card-shell"
        data-view-mode={previewViewMode}
        className={`@container w-full mx-auto transition-all duration-300 ${previewViewMode === 'mobile'
          ? `max-w-[390px] rounded-2xl border shadow-xl ${activeThemeConfig.cardBorder} bg-zinc-50 dark:bg-black overflow-clip relative`
          : 'flex-1 min-h-0 flex flex-col overflow-hidden'
          }`}
      >
        {effectiveIsOwner ? (
          <UnifiedShareWorkspace
            isOpen={true}
            onClose={handleCloseShareMode}
            viewMode={previewViewMode}
            profile={profile}
            userProfiles={ownerProfiles}
            selectedProfileId={shareTargetProfileId}
            onSelectProfileId={setShareTargetProfileId}
            draftSelectionsByProfile={shareDraftSelections}
            onUpdateDraftSelection={(pid, fields) =>
              setShareDraftSelections((prev) => ({ ...prev, [pid]: fields }))
            }
            draftPresetByProfile={shareDraftPresets}
            onUpdateDraftPreset={(pid, preset) =>
              setShareDraftPresets((prev) => ({ ...prev, [pid]: preset }))
            }
            isDark={isDark}
            onAuthRequired={() => setCurrentUser(null)}
            onSwitchToPublicShare={() => {
              if (currentOwnerKey) setInvalidatedOwnerKey(currentOwnerKey);
              setCurrentUser(null);
            }}
            onCopySuccess={() => showToast('Secure link copied!')}
            onUpdateProfile={(updated) => {
              setUpdatedProfilesById((prev) => ({ ...prev, [updated.id]: updated }));
              if (updated.id === profile.id) {
                setProfile(updated);
                setCurrentDraft(updated);
                updateProfilePartial(updated);
              }
            }}
          />
        ) : (
          <VisitorPublicShareView
            profile={profile}
            onClose={handleCloseShareMode}
            viewMode={previewViewMode}
            onCopySuccess={() => showToast('Public profile link copied!')}
          />
        )}
      </div>
    </div>
  );

  const activeDesktopContent = isSharing
    ? shareDesktopContent
    : previewDesktopContent;

  return (
    <div
      data-theme={resolvedActiveTheme}
      className={`h-[100dvh] max-h-[100dvh] w-full flex flex-col overflow-hidden ${showWallpaperLayer ? 'bg-transparent' : activeThemeConfig.pageBg
        } ${activeThemeConfig.textPrimary} transition-colors duration-300 font-sans relative`}
    >
      {/* Decorative Background Wallpaper Layer (persistent behind desktop workspace in Preview, Edit & Share) */}
      {showWallpaperLayer && (
        <ProfileBackgroundLayer
          profile={desktopBgSource}
          overrideOccasionThemeId={isAnyEditing ? previewBackgroundTheme?.id : undefined}
          contained={true}
        />
      )}

      {/* Toast Notification Banner */}
      {toastMessage && (
        <div className="fixed top-4 right-4 z-[60] pointer-events-none px-4 py-2 rounded-xl bg-black text-white dark:bg-white dark:text-black text-xs font-semibold shadow-xl border border-white/10 dark:border-black/10 animate-in fade-in slide-in-from-top-2">
          {toastMessage}
        </div>
      )}

      <div className="flex-1 flex flex-col min-h-0 overflow-hidden relative z-10 w-full">
        {/* Top Platform Header */}
        <div className="shrink-0 z-40 w-full">
          <HeaderNav
            currentProfile={{ ...desktopBgSource, theme: resolvedActiveTheme }}
            profileType={profileType}
            onSelectProfileType={handleSelectProfileTypeNav}
            onOpenMyCard={() => handleSelectProfileTypeNav('individual')}
            canEdit={effectiveIsOwner}
            isEditing={isEditing}
            isSharing={isSharing}
            showEditActionsInHeader={false}
            onCancelEdit={handleCancelEdit}
            onSaveEdits={handleSaveAndExit}
            isSaving={isSaving}
            onOpenEdit={handleOpenEditMode}
            onOpenShare={handleOpenShareMode}
            isDark={isDark}
            onToggleTheme={handleToggleTheme}
            viewMode={previewViewMode}
            onToggleViewMode={(mode) => {
              setPreviewViewMode(mode);
              if (isEditing) setEditPhonePeek('editor');
              if (isSharing) setSharePhonePeek('editor');
            }}
            session={currentUser}
            onLogout={handleLogout}
            theme={activeThemeConfig}
            onToggleSections={handleTriggerClick}
            onSectionsMouseEnter={handleTriggerMouseEnter}
            onSectionsMouseLeave={handleTriggerMouseLeave}
          />
        </div>

        {/* Compact Inline Editing Action Bar (keeps exact profile layout & dimensions below unchanged) */}
        {effectiveIsOwner && isEditing && (
          <div
            data-testid="inline-edit-toolbar"
            aria-label="Edit Profile Controls"
            className={`w-full border-b ${activeThemeConfig.divider} ${activeThemeConfig.headerBg} backdrop-blur-md shrink-0 z-30`}
          >
            <div className="max-w-6xl mx-auto px-2 sm:px-4 lg:px-6 py-1.5 space-y-1.5">
              <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
                <button
                  type="button"
                  onClick={handleToolbarCancelClick}
                  disabled={isSaving}
                  className={`min-h-[34px] px-2.5 sm:px-3 rounded-xl text-xs font-semibold ${activeThemeConfig.textSecondary} hover:opacity-90 border ${activeThemeConfig.cardBorder} ${activeThemeConfig.cardBg} transition-colors cursor-pointer disabled:opacity-50`}
                >
                  Cancel
                </button>

                <div className="flex items-center justify-center gap-2 min-w-0">
                  <span className={`text-[10px] sm:text-[11px] font-bold tracking-[0.16em] uppercase ${activeThemeConfig.textPrimary}`}>
                    EDITING
                  </span>
                  <span className={`text-[10px] font-medium ${activeThemeConfig.textMuted} truncate`}>
                    {justSavedFeedback
                      ? 'Saved'
                      : isSaving || autosaveStatus === 'saving'
                        ? 'Saving...'
                        : hasUnsavedWork
                          ? 'Unsaved changes'
                          : 'All changes saved'}
                  </span>
                </div>

                <div className="flex items-center justify-end gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditPhonePeek((prev) => (prev === 'preview' ? 'editor' : 'preview'))}
                    aria-label={editPhonePeek === 'preview' ? 'Back to Editing' : 'View Mobile Preview'}
                    title={editPhonePeek === 'preview' ? 'Back to Editing' : 'Preview Mobile Phone'}
                    data-testid="edit-mobile-preview-toggle"
                    className={`xl:hidden min-h-[34px] px-2 sm:px-2.5 rounded-xl border ${activeThemeConfig.cardBorder} ${activeThemeConfig.cardBg} ${activeThemeConfig.textPrimary} text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 shrink-0`}
                  >
                    <Smartphone className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden sm:inline">{editPhonePeek === 'preview' ? 'Edit' : 'Preview'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveAndExit}
                    disabled={isSaving}
                    className={`min-h-[34px] px-3 sm:px-4 rounded-xl ${activeThemeConfig.btnPrimary} text-xs font-bold hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50 flex items-center gap-1.5 shrink-0`}
                  >
                    {isSaving ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : justSavedFeedback ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : null}
                    <span>{isSaving ? 'Saving...' : justSavedFeedback ? 'Saved' : 'Done'}</span>
                  </button>
                </div>
              </div>

              {confirmDiscard && (
                <div className={`px-3 py-2 rounded-xl border ${activeThemeConfig.cardBorder} ${activeThemeConfig.subCardBg} flex flex-wrap items-center justify-between gap-2 text-xs`}>
                  <span className={`font-medium ${activeThemeConfig.textPrimary}`}>
                    Discard unsaved changes? Previously saved changes stay intact.
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmDiscard(false)}
                      className={`px-2.5 py-1 rounded-lg border ${activeThemeConfig.cardBorder} ${activeThemeConfig.cardBg} ${activeThemeConfig.textPrimary} font-semibold cursor-pointer`}
                    >
                      Keep editing
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmDiscard}
                      className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer"
                    >
                      Discard
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Owner-Only Audience Preview Controls (My Profile | Public | Connection) */}
        {effectiveIsOwner && isPreviewMode && (
          <div className={`w-full border-b ${activeThemeConfig.divider} ${activeThemeConfig.headerBg} backdrop-blur-md shrink-0 z-30`}>
            <div className="max-w-6xl mx-auto px-2 sm:px-4 lg:px-6 py-1.5 flex items-center justify-between gap-2">
              <span className={`text-[11px] font-medium ${activeThemeConfig.textMuted} hidden sm:inline`}>
                Previewing audience
              </span>
              <div
                role="group"
                aria-label="Audience preview"
                data-testid="audience-preview-switcher"
                className={`inline-flex items-center p-0.5 rounded-xl border ${activeThemeConfig.cardBorder} ${activeThemeConfig.cardBg} shadow-2xs mx-auto sm:mx-0`}
              >
                {([
                  { key: 'owner', label: 'My Profile' },
                  { key: 'public', label: 'Public' },
                  { key: 'connection', label: 'Connection' },
                ] as const).map(({ key, label }) => {
                  const isActiveAudience = audiencePreview === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setAudiencePreview(key)}
                      aria-pressed={isActiveAudience}
                      data-testid={`audience-option-${key}`}
                      className={`min-h-[30px] px-2.5 sm:px-3 py-1 rounded-lg text-[11px] sm:text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${isActiveAudience
                        ? `${activeThemeConfig.btnPrimary} shadow-2xs`
                        : `${activeThemeConfig.textSecondary} hover:opacity-85`
                        }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Persistent Dual-Screen Profile Workspace across Preview | Edit | Share */}
        <DualScreenWorkspace
          fillContainer={true}
          showWindowHeader={false}
          currentUrlPath={`/profile/${desktopBgSource.slug || desktopBgSource.id}`}
          stageBackgroundStyle={hasCustomBackgroundMode ? { backgroundColor: 'transparent' } : undefined}
          desktopSurfaceTransparent={previewViewMode === 'mobile' || (isProfileSurface && hasCustomBackgroundMode)}
          backToWorkspaceLabel={
            isEditing ? 'Back to Editor' : isSharing ? 'Back to Share' : 'Back to Desktop'
          }
          mobileActiveView={
            isPhoneEditing || isPhoneSharing
              ? 'preview'
              : isEditing
                ? (editPhonePeek ?? 'editor')
                : isSharing
                  ? (sharePhonePeek ?? 'editor')
                  : previewViewMode === 'mobile'
                    ? 'preview'
                    : 'editor'
          }
          onMobileActiveViewChange={(view) => {
            if (isPhoneEditing && view === 'editor') {
              if (isEditing) setEditPhonePeek('editor');
              else setPhoneScreenMode('preview');
            } else if (isPhoneSharing && view === 'editor') {
              setPhoneScreenMode('preview');
            } else if (isEditing) {
              setEditPhonePeek(view);
            } else if (isSharing) {
              setSharePhonePeek(view);
            } else {
              setPreviewViewMode(view === 'preview' ? 'mobile' : 'desktop');
            }
          }}
          desktopContent={activeDesktopContent}
          mobileContent={persistentMobilePreview}
        />
      </div>

      {/* Connect / Exchange Contact Modal */}
      {isConnectModalOpen && (
        <ExchangeContactModal
          isOpen={isConnectModalOpen}
          onClose={() => setIsConnectModalOpen(false)}
          profile={activeModalProfile}
          session={currentUser}
          onSuccess={() => showToast('Connected successfully!')}
        />
      )}

      {/* QR Code Fullscreen Modal */}
      {isQRModalOpen && (
        <QRFullscreenModal
          isOpen={isQRModalOpen}
          onClose={() => setIsQRModalOpen(false)}
          profile={activeModalProfile}
          isOwner={effectiveIsOwner}
        />
      )}

      {/* Resume Viewer Modal */}
      {isResumeModalOpen && (
        <ResumeViewerModal
          isOpen={isResumeModalOpen}
          onClose={() => setIsResumeModalOpen(false)}
          profile={activeModalProfile}
        />
      )}

      {/* Project Detail Modal */}
      {selectedProject && (
        <ProjectDetailModal
          isOpen={Boolean(selectedProject)}
          onClose={() => setSelectedProject(null)}
          project={selectedProject}
          profile={activeModalProfile}
        />
      )}
      {!isAnyEditing && Boolean(effectiveIsOwner || currentUser) && (
        <OwnerBottomNav
          profileHref={`/profile/${profile.slug || profile.id}`}
        />
      )}
    </div>
  );
}
