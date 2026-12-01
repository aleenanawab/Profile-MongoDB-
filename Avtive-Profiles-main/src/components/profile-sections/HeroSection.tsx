'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Pencil, Camera, Globe, Mail, Phone, UserPlus, Share2, MessageSquare, Building2, Users, SlidersHorizontal, Loader2, Trash2, Contact, QrCode, Check, Sparkles } from 'lucide-react';
import { ProfileData, normalizeProfileType, SocialLink, CompanyInfo, ProfileTheme } from '@/types/profile';
import { ThemeConfig, getThemeConfig, PROFILE_THEMES } from '@/components/ui/themeStyles';
import { GithubIcon, LinkedInIcon, TwitterXIcon, WhatsAppIcon } from '@/components/ui/BrandIcons';
import { StatsRow } from '@/components/profiles/StatsRow';
import { ProfileSwitcher } from '@/components/profiles/ProfileSwitcher';
import { DEFAULT_AVATAR, DEFAULT_COVER } from '@/lib/defaultImages';
import { FormLabel, FormInput, FormTextarea, SectionSaveBar } from '@/components/ui/formControls';
import { SearchableCombobox } from '@/components/forms/SearchableCombobox';
import { COUNTRIES } from '@/data/countriesDataset';
import { compressImageFile, uploadImageToStorage } from '@/lib/imageCompression';
import { getTitle, getShortBio } from '@/lib/profileGetters';
import { ProfileIntroductionMediaSection } from '@/components/profile-sections/ProfileIntroductionMedia';
import { ProfileVisibilityCard } from '@/components/editor/ProfileVisibilityCard';
import { AudiencePermissionsCard } from '@/components/editor/AudiencePermissionsCard';

interface HeroSectionProps {
  profile: ProfileData;
  userProfiles?: ProfileData[];
  canEdit?: boolean;
  theme?: ThemeConfig;
  navigationOrigin?: any;
  isEditing?: boolean;
  isConnected?: boolean;
  isMobilePreview?: boolean;
  onUpdateField?: (field: keyof ProfileData, value: any) => void;
  onSavePartial?: (partialData: Partial<ProfileData>, clearFields?: string[]) => Promise<ProfileData>;
  onOpenEdit?: () => void;
  onOpenBackgroundSelector?: () => void;
  onOpenShare?: () => void;
  onOpenConnect?: () => void;
  onSaveContact?: () => void;
  onOpenQRModal?: () => void;
  onNavigateToCompany?: (companyId?: string) => void;
  onNavigateBack?: () => void;
  onOpenVirtualCard?: () => void;
  onSelectSection?: (sectionKey: string, fieldKey?: string) => void;
  onToggleSections?: () => void;
  onSectionsMouseEnter?: () => void;
  onSectionsMouseLeave?: () => void;
  isSidebarOpen?: boolean;
  onToggleSectionsDrawer?: () => void;
  isSectionsDrawerOpen?: boolean;
  onToggleMobileSections?: () => void;
  isMobileSectionsOpen?: boolean;
  onToggleDesktopSections?: () => void;
  isDesktopSectionsOpen?: boolean;
}

export function HeroSection({
  profile,
  userProfiles,
  canEdit = false,
  isEditing = false,
  isConnected = false,
  isMobilePreview = false,
  theme = getThemeConfig(profile.theme || 'editorial'),
  onUpdateField,
  onSavePartial,
  onOpenEdit,
  onOpenBackgroundSelector,
  onOpenShare,
  onOpenConnect,
  onSaveContact,
  onOpenQRModal,
  onSelectSection,
  onToggleSections,
  onSectionsMouseEnter,
  onSectionsMouseLeave,
  isSidebarOpen = false,
  onToggleSectionsDrawer,
  isSectionsDrawerOpen = false,
  onToggleMobileSections,
  isMobileSectionsOpen = false,
  onToggleDesktopSections,
  isDesktopSectionsOpen = false
}: HeroSectionProps) {
  const router = useRouter();
  const coverInputRef = React.useRef<HTMLInputElement>(null);
  const avatarInputRef = React.useRef<HTMLInputElement>(null);

  const [isUploadingAvatar, setIsUploadingAvatar] = React.useState(false);
  const [isUploadingCover, setIsUploadingCover] = React.useState(false);

  const [heroDraft, setHeroDraft] = React.useState({
    name: profile.name || '',
    username: profile.username || profile.slug || '',
    slug: profile.slug || profile.username || '',
    designation: getTitle(profile),
    profession: getTitle(profile),
    professionalTitle: getTitle(profile),
    headline: profile.headline || '',
    industry: profile.industry || (profile.companyInfo?.industry || ''),
    openToWork: profile.openToWork || { enabled: false, roles: [] },
    customCta: profile.customCta || { label: '', url: '' },
    pronouns: profile.pronouns || '',
    statusBadge: profile.statusBadge || '',
    department: profile.department || '',
    tagline: profile.tagline || '',
    location: profile.location || '',
    country: profile.country || '',
    shortBio: getShortBio(profile),
    avatar: profile.avatar || '',
    coverImage: profile.coverImage || '',
    companyInfo: (profile.companyInfo || {}) as Partial<CompanyInfo>,
  });
  const [snapshot, setSnapshot] = React.useState(heroDraft);
  const [saveStatus, setSaveStatus] = React.useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = React.useState<string | undefined>();

  const sharing = profile.sharingSettings || {};
  const allowCoverDisplay = (sharing as any).coverImage !== false || isEditing || canEdit;
  const allowPhotoDisplay = sharing.photo !== false || isEditing || canEdit;
  const rawCoverUrl = isEditing
    ? (heroDraft.coverImage?.trim() || profile.coverImage?.trim() || (profile as any).coverUrl?.trim() || '')
    : (profile.coverImage?.trim() || (profile as any).coverUrl?.trim() || '');
  const rawAvatarUrl = isEditing
    ? (heroDraft.avatar?.trim() || profile.avatar?.trim() || (profile as any).logoUrl?.trim() || '')
    : (profile.avatar?.trim() || (profile as any).logoUrl?.trim() || '');
  const coverUrl = allowCoverDisplay ? (rawCoverUrl || DEFAULT_COVER) : '';
  const avatarUrl = allowPhotoDisplay ? (rawAvatarUrl || DEFAULT_AVATAR) : '';

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const previousCover = heroDraft.coverImage || profile.coverImage || '';
    setIsUploadingCover(true);
    setErrorMessage(undefined);
    try {
      const { dataUrl, file: compressedFile } = await compressImageFile(file);
      // Immediate visual preview in local draft
      setHeroDraft((prev) => ({ ...prev, coverImage: dataUrl }));

      // Upload to storage and obtain usable URL
      const cdnUrl = await uploadImageToStorage(compressedFile, 'profiles');
      if (!cdnUrl || (!cdnUrl.startsWith('https://') && !cdnUrl.startsWith('http://') && !cdnUrl.startsWith('data:image/'))) {
        throw new Error('Upload succeeded but did not return a valid image URL.');
      }

      setHeroDraft((prev) => ({ ...prev, coverImage: cdnUrl }));
      setSnapshot((prev) => ({ ...prev, coverImage: cdnUrl }));
      onUpdateField?.('coverImage', cdnUrl);
      if (onSavePartial) {
        await onSavePartial({ coverImage: cdnUrl });
      }
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 2500);
    } catch (err: any) {
      console.error('Cover upload and save failed:', err);
      // Revert preview on failure
      setHeroDraft((prev) => ({ ...prev, coverImage: previousCover }));
      setSaveStatus('error');
      setErrorMessage(err?.message || 'Failed to upload cover banner. Please select a valid photo under 5MB.');
    } finally {
      setIsUploadingCover(false);
      if (coverInputRef.current) coverInputRef.current.value = '';
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const previousAvatar = heroDraft.avatar || profile.avatar || '';
    setIsUploadingAvatar(true);
    setErrorMessage(undefined);
    try {
      const { dataUrl, file: compressedFile } = await compressImageFile(file);
      // Immediate visual preview in local draft
      setHeroDraft((prev) => ({ ...prev, avatar: dataUrl }));

      // Upload to storage and obtain usable URL
      const cdnUrl = await uploadImageToStorage(compressedFile, 'avatars');
      if (!cdnUrl || (!cdnUrl.startsWith('https://') && !cdnUrl.startsWith('http://') && !cdnUrl.startsWith('data:image/'))) {
        throw new Error('Upload succeeded but did not return a valid image URL.');
      }

      setHeroDraft((prev) => ({ ...prev, avatar: cdnUrl }));
      setSnapshot((prev) => ({ ...prev, avatar: cdnUrl }));
      onUpdateField?.('avatar', cdnUrl);
      if (onSavePartial) {
        await onSavePartial({ avatar: cdnUrl });
      }
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 2500);
    } catch (err: any) {
      console.error('Avatar upload and save failed:', err);
      // Revert preview on failure
      setHeroDraft((prev) => ({ ...prev, avatar: previousAvatar }));
      setSaveStatus('error');
      setErrorMessage(err?.message || 'Failed to upload profile photo. Please try a valid image under 5MB.');
    } finally {
      setIsUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };

  const handleRemoveCover = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setHeroDraft((prev) => ({ ...prev, coverImage: '' }));
    setSnapshot((prev) => ({ ...prev, coverImage: '' }));
    onUpdateField?.('coverImage', '');
    if (onSavePartial) {
      try {
        await onSavePartial({ coverImage: '' }, ['coverImage']);
      } catch (err: any) {
        setErrorMessage(err?.message || 'Failed to remove cover banner.');
      }
    }
  };

  const handleRemoveAvatar = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setHeroDraft((prev) => ({ ...prev, avatar: '' }));
    setSnapshot((prev) => ({ ...prev, avatar: '' }));
    onUpdateField?.('avatar', '');
    if (onSavePartial) {
      try {
        await onSavePartial({ avatar: '' }, ['avatar']);
      } catch (err: any) {
        setErrorMessage(err?.message || 'Failed to remove profile photo.');
      }
    }
  };

  const normalizedType = normalizeProfileType(profile.type);
  const isCompany = normalizedType === 'team';
  const typeBadgeLabel = isCompany ? 'Company · Organization' : 'Individual';
  const activeMemberCount = profile.teamMembers?.filter((m) => m.status !== 'REMOVED')?.length || 0;

  const isDirty = (
    heroDraft.name !== snapshot.name ||
    heroDraft.username !== snapshot.username ||
    heroDraft.designation !== snapshot.designation ||
    heroDraft.headline !== snapshot.headline ||
    heroDraft.industry !== snapshot.industry ||
    JSON.stringify(heroDraft.openToWork) !== JSON.stringify(snapshot.openToWork) ||
    JSON.stringify(heroDraft.customCta) !== JSON.stringify(snapshot.customCta) ||
    heroDraft.pronouns !== snapshot.pronouns ||
    heroDraft.statusBadge !== snapshot.statusBadge ||
    heroDraft.department !== snapshot.department ||
    heroDraft.tagline !== snapshot.tagline ||
    heroDraft.location !== snapshot.location ||
    heroDraft.country !== snapshot.country ||
    heroDraft.shortBio !== snapshot.shortBio ||
    (heroDraft.avatar && heroDraft.avatar !== snapshot.avatar) ||
    (heroDraft.coverImage && heroDraft.coverImage !== snapshot.coverImage) ||
    JSON.stringify(heroDraft.companyInfo) !== JSON.stringify(snapshot.companyInfo)
  );

  const lastProfileIdRef = React.useRef(profile.id);
  const wasEditingRef = React.useRef(isEditing);
  React.useEffect(() => {
    const buildDraft = () => ({
      name: profile.name || '',
      username: profile.username || profile.slug || '',
      slug: profile.slug || profile.username || '',
      designation: getTitle(profile),
      profession: getTitle(profile),
      professionalTitle: getTitle(profile),
      headline: profile.headline || '',
      industry: profile.industry || (profile.companyInfo?.industry || ''),
      openToWork: profile.openToWork || { enabled: false, roles: [] },
      customCta: profile.customCta || { label: '', url: '' },
      pronouns: profile.pronouns || '',
      statusBadge: profile.statusBadge || '',
      department: profile.department || '',
      tagline: profile.tagline || '',
      location: profile.location || '',
      country: profile.country || '',
      shortBio: getShortBio(profile),
      avatar: profile.avatar || '',
      coverImage: profile.coverImage || '',
      companyInfo: (profile.companyInfo || {}) as Partial<CompanyInfo>,
    });

    const isProfileSwitch = profile.id !== lastProfileIdRef.current;
    const exitedEdit = wasEditingRef.current && !isEditing;
    wasEditingRef.current = isEditing;

    if (isProfileSwitch || exitedEdit || !isEditing) {
      lastProfileIdRef.current = profile.id;
      const nextDraft = buildDraft();
      if (isProfileSwitch || exitedEdit || JSON.stringify(nextDraft) !== JSON.stringify(snapshot)) {
        setHeroDraft(nextDraft);
        setSnapshot(nextDraft);
      }
      if (isProfileSwitch || exitedEdit) {
        setSaveStatus('idle');
        setErrorMessage(undefined);
      }
      return;
    }

    if (!isDirty) {
      const nextDraft = buildDraft();
      if (JSON.stringify(nextDraft) !== JSON.stringify(snapshot)) {
        setHeroDraft(nextDraft);
        setSnapshot(nextDraft);
      }
    }
  }, [
    isEditing,
    profile.id,
    profile.name,
    profile.username,
    profile.slug,
    profile.designation,
    profile.profession,
    profile.professionalTitle,
    profile.headline,
    profile.industry,
    profile.openToWork,
    profile.customCta,
    profile.pronouns,
    profile.statusBadge,
    profile.department,
    profile.tagline,
    profile.location,
    profile.country,
    profile.shortBio,
    profile.avatar,
    profile.coverImage,
    profile.companyInfo,
    isDirty,
    snapshot
  ]);

  const syncHeroField = (
    draftPatch: Partial<typeof heroDraft>,
    fieldUpdates?: Array<[keyof ProfileData, any]>
  ) => {
    setHeroDraft((prev) => ({ ...prev, ...draftPatch }));
    if (fieldUpdates) {
      for (const [field, value] of fieldUpdates) {
        onUpdateField?.(field, value);
      }
    }
  };

  const handleSaveHero = async () => {
    setSaveStatus('saving');
    setErrorMessage(undefined);
    try {
      const payload: Partial<ProfileData> = {
        name: heroDraft.name,
        username: heroDraft.username,
        slug: heroDraft.slug,
        designation: heroDraft.designation,
        profession: heroDraft.designation,
        professionalTitle: heroDraft.designation,
        headline: heroDraft.headline,
        industry: heroDraft.industry,
        openToWork: heroDraft.openToWork,
        customCta: heroDraft.customCta,
        pronouns: heroDraft.pronouns,
        statusBadge: heroDraft.statusBadge,
        department: heroDraft.department,
        tagline: heroDraft.tagline,
        location: heroDraft.location,
        country: heroDraft.country,
        shortBio: heroDraft.shortBio,
        ...(heroDraft.avatar ? { avatar: heroDraft.avatar } : profile.avatar ? { avatar: profile.avatar } : {}),
        ...(heroDraft.coverImage ? { coverImage: heroDraft.coverImage } : profile.coverImage ? { coverImage: profile.coverImage } : {}),
        ...(isCompany && heroDraft.companyInfo ? { companyInfo: heroDraft.companyInfo as CompanyInfo } : {}),
      };
      if (onSavePartial) {
        await onSavePartial(payload);
      }
      Object.entries(payload).forEach(([k, v]) => onUpdateField?.(k as any, v));
      setSnapshot(heroDraft);
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 2500);
    } catch (err: any) {
      setSaveStatus('error');
      setErrorMessage(err?.message || 'Failed to save profile header');
    }
  };

  const handleCancelHero = () => {
    setHeroDraft(snapshot);
    onUpdateField?.('name', snapshot.name);
    onUpdateField?.('username', snapshot.username);
    onUpdateField?.('slug', snapshot.slug);
    onUpdateField?.('professionalTitle', snapshot.designation);
    onUpdateField?.('headline', snapshot.headline);
    onUpdateField?.('industry', snapshot.industry);
    onUpdateField?.('openToWork', snapshot.openToWork);
    onUpdateField?.('customCta', snapshot.customCta);
    onUpdateField?.('pronouns', snapshot.pronouns);
    onUpdateField?.('statusBadge', snapshot.statusBadge);
    onUpdateField?.('department', snapshot.department);
    onUpdateField?.('tagline', snapshot.tagline);
    onUpdateField?.('location', snapshot.location);
    onUpdateField?.('country', snapshot.country);
    onUpdateField?.('shortBio', snapshot.shortBio);
    setSaveStatus('idle');
    setErrorMessage(undefined);
  };

  const defaultStats = normalizedType === 'team'
    ? [
      { value: profile.highlights?.[0]?.value || '15+', label: profile.highlights?.[0]?.label || 'Team' },
      { value: profile.highlights?.[1]?.value || '25+', label: profile.highlights?.[1]?.label || 'Projects' },
      { value: profile.highlights?.[2]?.value || '4+', label: profile.highlights?.[2]?.label || 'Years' }
    ]
    : [
      { value: profile.highlights?.[0]?.value || '5', label: profile.highlights?.[0]?.label || 'Projects' },
      { value: profile.highlights?.[1]?.value || '3', label: profile.highlights?.[1]?.label || 'Credentials' },
      { value: profile.highlights?.[2]?.value || '2+', label: profile.highlights?.[2]?.label || 'Years' }
    ];

  // Dynamic Social Links strictly preserving user dragged & saved order
  const rawSocials = (Array.isArray(profile.socials) && profile.socials.length > 0)
    ? profile.socials
    : (Array.isArray(profile.socialLinks) && profile.socialLinks.length > 0)
      ? profile.socialLinks
      : (profile.socials && typeof profile.socials === 'object')
        ? Object.entries(profile.socials).map(([platform, url]) => ({ platform: platform as any, url: String(url) }))
        : [];

  const socials: SocialLink[] = rawSocials.filter((s: any) => s && s.url && typeof s.url === 'string' && s.url.trim() !== '');

  const renderSocialIcon = (platform: string) => {
    switch (platform.toLowerCase()) {
      case 'github':
        return <GithubIcon className="w-4 h-4 text-zinc-900 dark:text-white" />;
      case 'linkedin':
        return <LinkedInIcon className="w-4 h-4 text-zinc-900 dark:text-white" />;
      case 'twitter':
      case 'x':
        return <TwitterXIcon className="w-4 h-4 text-zinc-900 dark:text-white" />;
      case 'whatsapp':
        return <WhatsAppIcon className="w-4 h-4 text-emerald-500" />;
      case 'email':
      case 'mail':
        return <Mail className="w-4 h-4 text-rose-500" />;
      case 'phone':
        return <Phone className="w-4 h-4 text-emerald-500" />;
      case 'website':
      default:
        return <Globe className="w-4 h-4 text-amber-500" />;
    }
  };

  return (
    <div className="relative w-full text-left font-sans">
      {/* Hidden File Inputs for Cover and Avatar */}
      <input
        ref={coverInputRef}
        type="file"
        accept="image/*"
        onChange={handleCoverUpload}
        className="hidden"
        aria-hidden="true"
      />
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/*"
        onChange={handleAvatarUpload}
        className="hidden"
        aria-hidden="true"
      />

      {/* 1. Cover Image Banner */}
      <div
        onClick={() => {
          if (isEditing) {
            coverInputRef.current?.click();
          } else if (canEdit) {
            onOpenEdit?.();
          }
        }}
        className={`relative ${(sharing as any).coverImage === false && !isEditing && !canEdit ? `${isMobilePreview ? 'h-20' : 'h-20 @md:h-24'} ${theme.coverFallback}` : `${isMobilePreview ? 'h-36' : 'h-36 @md:h-48 @lg:h-60 @2xl:h-72'} bg-slate-900`} w-full overflow-hidden ${canEdit || isEditing ? 'cursor-pointer group/cover hover:brightness-105 transition-all' : ''
          }`}
        title={isEditing ? 'Click to change cover image' : canEdit ? 'Click to edit profile' : undefined}
      >
        {allowCoverDisplay && coverUrl && (
          <>
            <img
              src={coverUrl}
              alt={`${profile.name} Cover`}
              onError={(e) => {
                if (!e.currentTarget.dataset.fallbackApplied) {
                  e.currentTarget.dataset.fallbackApplied = '1';
                  e.currentTarget.src = DEFAULT_COVER;
                }
              }}
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/20" />
          </>
        )}

        {/* Cover Edit Action Bar (single flex row prevents left/right overlap at 375px) */}
        {isEditing && (
          <div className="absolute top-2.5 inset-x-2.5 @md:top-4 @md:inset-x-4 z-30 flex items-start justify-between gap-2 pointer-events-none">
            <div className="flex items-center shrink-0 pointer-events-auto">
              {/* If dedicated mobile view (e.g. mobile phone chassis): mobile button is ALWAYS visible */}
              {onToggleMobileSections && !onToggleDesktopSections && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleMobileSections();
                  }}
                  aria-label="Toggle mobile profile sections slider"
                  aria-expanded={isMobileSectionsOpen}
                  className="flex min-h-[34px] @md:min-h-[38px] px-2.5 @md:px-3 py-1.5 rounded-full bg-black/80 hover:bg-black/95 text-white border border-white/20 shadow-lg items-center gap-1.5 transition-all cursor-pointer text-[11px] @md:text-xs font-semibold select-none group whitespace-nowrap"
                  title="Open Sections navigation slider"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-300 group-hover:rotate-90 transition-transform duration-200" />
                  <span>Sections</span>
                </button>
              )}

              {/* If dedicated desktop view: desktop button is ALWAYS visible */}
              {onToggleDesktopSections && !onToggleMobileSections && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleDesktopSections();
                  }}
                  aria-label="Toggle desktop profile sections slider"
                  aria-expanded={isDesktopSectionsOpen}
                  className="flex min-h-[34px] @md:min-h-[38px] px-2.5 @md:px-3 py-1.5 rounded-full bg-black/80 hover:bg-black/95 text-white border border-white/20 shadow-lg items-center gap-1.5 transition-all cursor-pointer text-[11px] @md:text-xs font-semibold select-none group whitespace-nowrap"
                  title="Open Sections navigation slider"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-300 group-hover:rotate-90 transition-transform duration-200" />
                  <span>Sections</span>
                </button>
              )}

              {/* If both provided (responsive desktop view): mobile button on < lg, desktop button on >= lg */}
              {onToggleMobileSections && onToggleDesktopSections && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleMobileSections();
                    }}
                    aria-label="Toggle mobile profile sections slider"
                    aria-expanded={isMobileSectionsOpen}
                    className="flex lg:hidden min-h-[34px] @md:min-h-[38px] px-2.5 @md:px-3 py-1.5 rounded-full bg-black/80 hover:bg-black/95 text-white border border-white/20 shadow-lg items-center gap-1.5 transition-all cursor-pointer text-[11px] @md:text-xs font-semibold select-none group whitespace-nowrap"
                    title="Open Sections navigation slider"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-300 group-hover:rotate-90 transition-transform duration-200" />
                    <span>Sections</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleDesktopSections();
                    }}
                    aria-label="Toggle desktop profile sections slider"
                    aria-expanded={isDesktopSectionsOpen}
                    className="hidden lg:flex min-h-[34px] @md:min-h-[38px] px-2.5 @md:px-3 py-1.5 rounded-full bg-black/80 hover:bg-black/95 text-white border border-white/20 shadow-lg items-center gap-1.5 transition-all cursor-pointer text-[11px] @md:text-xs font-semibold select-none group whitespace-nowrap"
                    title="Open Sections navigation slider"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-300 group-hover:rotate-90 transition-transform duration-200" />
                    <span>Sections</span>
                  </button>
                </>
              )}

              {/* Fallback if legacy toggle handlers provided without mobile/desktop split */}
              {!onToggleMobileSections && !onToggleDesktopSections && (onToggleSectionsDrawer || onToggleSections) && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    (onToggleSectionsDrawer || onToggleSections)?.();
                  }}
                  aria-label="Toggle profile sections slider"
                  aria-expanded={isSectionsDrawerOpen || isSidebarOpen}
                  className="flex min-h-[34px] @md:min-h-[38px] px-2.5 @md:px-3 py-1.5 rounded-full bg-black/80 hover:bg-black/95 text-white border border-white/20 shadow-lg items-center gap-1.5 transition-all cursor-pointer text-[11px] @md:text-xs font-semibold select-none group whitespace-nowrap"
                  title="Open Sections navigation slider"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-300 group-hover:rotate-90 transition-transform duration-200" />
                  <span>Sections</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-1.5 @md:gap-2 min-w-0 pointer-events-auto transition-opacity opacity-95 hover:opacity-100">
              {onOpenBackgroundSelector && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenBackgroundSelector();
                  }}
                  className={`${isMobilePreview ? 'min-h-[30px] px-2 py-1 text-[11px]' : 'min-h-[34px] @md:min-h-[38px] px-2 @md:px-3 py-1.5 text-[11px] @md:text-xs'} rounded-full bg-black/80 backdrop-blur-md text-white font-semibold flex items-center justify-center gap-1.5 shadow-xl border border-white/20 transition-transform hover:scale-105 cursor-pointer select-none whitespace-nowrap`}
                  title="Change background wallpaper"
                >
                  <Sparkles className="w-3.5 h-3.5 text-white shrink-0" />
                  <span>Background</span>
                </button>
              )}
              <button
                type="button"
                disabled={isUploadingCover}
                onClick={(e) => {
                  e.stopPropagation();
                  coverInputRef.current?.click();
                }}
                className={`${isMobilePreview ? 'min-h-[30px] px-2 py-1 text-[11px]' : 'min-h-[34px] @md:min-h-[38px] px-2 @md:px-3 py-1.5 text-[11px] @md:text-xs'} rounded-full bg-black/80 backdrop-blur-md text-white font-semibold flex items-center justify-center gap-1.5 shadow-xl border border-white/20 transition-transform hover:scale-105 cursor-pointer disabled:opacity-75 disabled:pointer-events-none select-none whitespace-nowrap`}
              >
                {isUploadingCover ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 text-white animate-spin shrink-0" />
                    <span>Uploading...</span>
                  </>
                ) : (
                  <>
                    <Camera className="w-3.5 h-3.5 text-white shrink-0" />
                    <span>Change Cover</span>
                  </>
                )}
              </button>
              {(heroDraft.coverImage || profile.coverImage) && (
                <button
                  type="button"
                  onClick={handleRemoveCover}
                  className={`${isMobilePreview ? 'min-h-[30px] px-2 py-1 text-[11px]' : 'min-h-[34px] @md:min-h-[38px] px-2 @md:px-3 py-1.5 text-[11px] @md:text-xs'} rounded-full bg-rose-600/80 hover:bg-rose-600 backdrop-blur-md text-white font-semibold flex items-center justify-center gap-1.5 shadow-xl border border-rose-400/30 transition-transform hover:scale-105 cursor-pointer select-none whitespace-nowrap`}
                  title="Remove cover banner"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Remove</span>
                </button>
              )}
            </div>
          </div>
        )}



        {/* Cover Header Controls: Multi-Role Persona Switcher & Edit Icon (Owner Only in Public/Preview View) */}
        {canEdit && !isEditing && (
          <div className={`absolute ${isMobilePreview ? 'top-3 right-3' : 'top-3 right-3 @md:top-4 @md:right-5'} flex items-center gap-2 z-20`}>
            <ProfileSwitcher
              currentProfileIdOrSlug={profile.slug || profile.id}
              initialProfiles={userProfiles}
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenEdit?.();
              }}
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-black/60 hover:bg-black/80 text-white backdrop-blur-md border border-white/20 shadow-xs flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer"
              title="Edit Profile"
              aria-label="Edit Profile"
            >
              <Pencil className="w-4 h-4 text-white" />
            </button>
          </div>
        )}
      </div>

      {/* 2. Identity Header */}
      <div className={`${isMobilePreview ? 'px-4' : 'px-4 @md:px-6 @2xl:px-8'} pb-6 ${allowPhotoDisplay ? (isMobilePreview ? '-mt-10' : '-mt-10 @md:-mt-14 @2xl:-mt-18') : (isMobilePreview ? 'pt-5' : 'pt-5 @md:pt-6')} relative z-10 space-y-4`}>
        {/* Profile Photo / Company Logo */}
        {allowPhotoDisplay && avatarUrl && (
          isCompany ? (
            /* Corporate Logo Frame */
            <div
              onClick={() => {
                if (isEditing) {
                  avatarInputRef.current?.click();
                } else if (canEdit) {
                  onOpenEdit?.();
                }
              }}
              className={`relative ${isMobilePreview ? 'w-20 h-20 rounded-2xl p-1.5' : 'w-20 h-20 @md:w-28 @md:h-28 @2xl:w-36 @2xl:h-36 rounded-2xl @md:rounded-3xl p-1.5 @md:p-2.5'} overflow-hidden border-4 border-white dark:border-[#18181B] shadow-xl bg-white dark:bg-zinc-900 shrink-0 flex items-center justify-center ${canEdit || isEditing ? 'cursor-pointer group/avatar hover:ring-4 hover:ring-zinc-900/20 dark:hover:ring-white/25 transition-all' : ''
                }`}
              title={isEditing ? 'Click to change logo' : canEdit ? 'Click to edit profile' : undefined}
            >
              <img
                src={avatarUrl}
                alt={profile.name}
                onError={(e) => {
                  if (!e.currentTarget.dataset.fallbackApplied) {
                    e.currentTarget.dataset.fallbackApplied = '1';
                    e.currentTarget.src = DEFAULT_AVATAR;
                  }
                }}
                className="w-full h-full object-contain rounded-xl @md:rounded-2xl"
              />
              {(canEdit || isEditing) && (
                <div className={`absolute inset-0 bg-black/50 flex flex-col items-center justify-center text-white rounded-2xl @md:rounded-3xl transition-opacity ${isEditing ? 'opacity-85 hover:opacity-100' : 'opacity-0 group-hover/avatar:opacity-100'
                  }`}>
                  {isUploadingAvatar ? (
                    <>
                      <Loader2 className="w-4 h-4 @md:w-5 @md:h-5 drop-shadow-md text-white animate-spin" />
                      <span className="text-[9px] @md:text-[10px] font-bold mt-0.5">Uploading...</span>
                    </>
                  ) : (
                    <>
                      <Camera className="w-4 h-4 @md:w-5 @md:h-5 drop-shadow-md text-white" />
                      <span className="text-[9px] @md:text-[10px] font-bold mt-0.5">{isEditing ? 'Change Logo' : 'Edit Logo'}</span>
                    </>
                  )}
                </div>
              )}
            </div>
          ) : (
            /* Individual Circular Headshot */
            <div
              onClick={() => {
                if (isEditing) {
                  avatarInputRef.current?.click();
                } else if (canEdit) {
                  onOpenEdit?.();
                }
              }}
              className={`relative ${isMobilePreview ? 'w-20 h-20' : 'w-20 h-20 @md:w-28 @md:h-28 @2xl:w-36 @2xl:h-36'} rounded-full overflow-hidden border-4 border-white dark:border-[#18181B] shadow-md bg-zinc-100 dark:bg-zinc-800 shrink-0 ${canEdit || isEditing ? 'cursor-pointer group/avatar hover:ring-4 hover:ring-zinc-900/20 dark:hover:ring-white/25 transition-all' : ''
                }`}
              title={isEditing ? 'Click to change photo' : canEdit ? 'Click to edit profile' : undefined}
            >
              <img
                src={avatarUrl}
                alt={profile.name}
                onError={(e) => {
                  if (!e.currentTarget.dataset.fallbackApplied) {
                    e.currentTarget.dataset.fallbackApplied = '1';
                    e.currentTarget.src = DEFAULT_AVATAR;
                  }
                }}
                className="w-full h-full object-cover"
              />
              {(canEdit || isEditing) && (
                <div className={`absolute inset-0 bg-black/50 flex flex-col items-center justify-center text-white transition-opacity ${isEditing ? 'opacity-85 hover:opacity-100' : 'opacity-0 group-hover/avatar:opacity-100'
                  }`}>
                  {isUploadingAvatar ? (
                    <>
                      <Loader2 className="w-4 h-4 @md:w-5 @md:h-5 drop-shadow-md text-white animate-spin" />
                      <span className="text-[9px] @md:text-[10px] font-bold mt-0.5">Uploading...</span>
                    </>
                  ) : (
                    <>
                      <Camera className="w-4 h-4 @md:w-5 @md:h-5 drop-shadow-md text-white" />
                      <span className="text-[9px] @md:text-[10px] font-bold mt-0.5">{isEditing ? 'Change Photo' : 'Edit Photo'}</span>
                    </>
                  )}
                </div>
              )}
            </div>
          )
        )}
        {isEditing && (heroDraft.avatar || profile.avatar) && (
          <div className="pt-2 pb-1">
            <button
              type="button"
              onClick={handleRemoveAvatar}
              className="inline-flex min-h-[44px] items-center gap-1.5 px-3.5 py-2 rounded-full bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-xs font-semibold transition-all cursor-pointer select-none"
              title="Remove profile photo"
            >
              <Trash2 className="w-4 h-4" />
              <span>Remove Photo</span>
            </button>
          </div>
        )}

        {/* Profile Role Badge & Name */}
        {sharing.nameAndTitle !== false && (
          <div className="space-y-2 pt-1">
            <div className="flex items-center gap-2">
              {isCompany ? (
                <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 border border-zinc-200 dark:border-zinc-800">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Company · Organization</span>
                </div>
              ) : (
                <div className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-black/5 dark:bg-white/10 text-slate-700 dark:text-zinc-300 border border-black/5 dark:border-white/10">
                  {typeBadgeLabel}
                </div>
              )}
            </div>

            {/* In-Place Name and Username/Slug Input or Heading */}
            {isEditing ? (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <FormLabel required>Full Name / Display Name</FormLabel>
                    <FormInput
                      value={heroDraft.name}
                      onChange={(val) => syncHeroField({ name: val }, [['name', val]])}
                      placeholder="Your Full Name"
                    />
                  </div>
                  <div>
                    <FormLabel>Username / Slug</FormLabel>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-xs text-slate-400 font-mono">@</span>
                      <FormInput
                        value={heroDraft.username}
                        onChange={(val) => {
                          const cleanSlug = val.toLowerCase().replace(/[^a-z0-9_-]/g, '');
                          syncHeroField(
                            { username: cleanSlug, slug: cleanSlug },
                            [['username', cleanSlug], ['slug', cleanSlug]]
                          );
                        }}
                        placeholder="username"
                        className="pl-7 font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <FormLabel>Professional Title / Role</FormLabel>
                  <FormInput
                    value={heroDraft.designation}
                    onChange={(val) =>
                      syncHeroField(
                        { designation: val, profession: val, professionalTitle: val },
                        [['professionalTitle', val]]
                      )
                    }
                    placeholder="e.g. Senior Software Engineer"
                  />
                </div>

                <div>
                  <FormLabel>Headline</FormLabel>
                  <FormInput
                    value={heroDraft.headline}
                    onChange={(val) => syncHeroField({ headline: val }, [['headline', val]])}
                    placeholder="e.g. Building next-gen software at Acme | Ex-Google"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <FormLabel>Pronouns</FormLabel>
                    <FormInput
                      value={heroDraft.pronouns}
                      onChange={(val) => syncHeroField({ pronouns: val }, [['pronouns', val]])}
                      placeholder="e.g. they/them, she/her, he/him"
                    />
                  </div>
                  <div>
                    <FormLabel>Status Badge</FormLabel>
                    <FormInput
                      value={heroDraft.statusBadge}
                      onChange={(val) => syncHeroField({ statusBadge: val }, [['statusBadge', val]])}
                      placeholder="e.g. Available, Open for Mentorship"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <FormLabel>Department</FormLabel>
                    <FormInput
                      value={heroDraft.department}
                      onChange={(val) => syncHeroField({ department: val }, [['department', val]])}
                      placeholder="e.g. Engineering / Product"
                    />
                  </div>
                  <div>
                    <FormLabel>Industry</FormLabel>
                    <FormInput
                      value={heroDraft.industry}
                      onChange={(val) => syncHeroField({ industry: val }, [['industry', val]])}
                      placeholder="e.g. Software Development, Financial Services"
                    />
                  </div>
                </div>

                {/* Open to Work Configuration */}
                <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="hero-open-to-work"
                      checked={Boolean(heroDraft.openToWork?.enabled)}
                      onChange={(e) => {
                        const nextOpen = {
                          ...(heroDraft.openToWork || { roles: [] }),
                          enabled: e.target.checked,
                        };
                        syncHeroField({ openToWork: nextOpen }, [['openToWork', nextOpen]]);
                      }}
                      className="rounded border-emerald-400 text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                    />
                    <label htmlFor="hero-open-to-work" className="text-xs font-bold text-emerald-700 dark:text-emerald-400 cursor-pointer">
                      Show &ldquo;Open to work&rdquo; badge
                    </label>
                  </div>
                  {heroDraft.openToWork?.enabled && (
                    <div>
                      <FormLabel>Target Job Titles / Roles (comma-separated)</FormLabel>
                      <FormInput
                        value={Array.isArray(heroDraft.openToWork.roles) ? heroDraft.openToWork.roles.join(', ') : ''}
                        onChange={(val) => {
                          const parsedRoles = val.split(',').map((r) => r.trim()).filter(Boolean);
                          const nextOpen = { ...(heroDraft.openToWork || {}), enabled: true, roles: parsedRoles };
                          syncHeroField({ openToWork: nextOpen }, [['openToWork', nextOpen]]);
                        }}
                        placeholder="e.g. Software Engineer, Tech Lead, Engineering Manager"
                      />
                    </div>
                  )}
                </div>

                {/* Custom CTA Button Configuration */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <FormLabel>Custom CTA Button Label</FormLabel>
                    <FormInput
                      value={heroDraft.customCta?.label || ''}
                      onChange={(val) => {
                        const nextCta = { ...(heroDraft.customCta || {}), label: val };
                        syncHeroField({ customCta: nextCta }, [['customCta', nextCta]]);
                      }}
                      placeholder="e.g. Visit my Portfolio, Book a Call"
                    />
                  </div>
                  <div>
                    <FormLabel>Custom CTA Button URL</FormLabel>
                    <FormInput
                      value={heroDraft.customCta?.url || ''}
                      onChange={(val) => {
                        const nextCta = { ...(heroDraft.customCta || {}), url: val };
                        syncHeroField({ customCta: nextCta }, [['customCta', nextCta]]);
                      }}
                      placeholder="https://cal.com/... or https://..."
                    />
                  </div>
                </div>

                {isCompany && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <FormLabel>Team Size</FormLabel>
                      <FormInput
                        value={heroDraft.companyInfo?.employeeCount || ''}
                        onChange={(val) => {
                          const nextCompany = { ...(heroDraft.companyInfo || {}), employeeCount: val };
                          syncHeroField({ companyInfo: nextCompany }, [['companyInfo', nextCompany]]);
                        }}
                        placeholder="e.g. 20-50 Employees"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <FormLabel>Tagline / Motto</FormLabel>
                  <FormInput
                    value={heroDraft.tagline}
                    onChange={(val) => syncHeroField({ tagline: val }, [['tagline', val]])}
                    placeholder="Tagline or motto (e.g. Building next-generation digital identities)"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <FormLabel>City / State</FormLabel>
                    <FormInput
                      value={heroDraft.location}
                      onChange={(val) => syncHeroField({ location: val }, [['location', val]])}
                      placeholder="e.g. San Francisco, CA"
                    />
                  </div>
                  <div>
                    <FormLabel>Country</FormLabel>
                    <SearchableCombobox
                      options={COUNTRIES}
                      value={heroDraft.country}
                      onChange={(val) => syncHeroField({ country: val as string }, [['country', val as string]])}
                      placeholder="Select Country..."
                    />
                  </div>
                </div>

                <div>
                  <FormLabel>Quick Bio</FormLabel>
                  <FormTextarea
                    rows={2}
                    value={heroDraft.shortBio}
                    onChange={(val) => syncHeroField({ shortBio: val }, [['shortBio', val]])}
                    placeholder="A concise overview of your background or focus..."
                  />
                </div>

                {/* Profile Appearance Style Selector (keeps card styling editable in place) */}
                <div className={`p-3 rounded-2xl border ${theme.cardBorder} ${theme.subCardBg} space-y-2`}>
                  <span className={`text-xs font-semibold ${theme.textPrimary} block`}>
                    Profile Card Surface Style
                  </span>
                  <div className="grid grid-cols-2 @md:grid-cols-4 gap-2">
                    {(['editorial', 'dark', 'cyber', 'luxe'] as ProfileTheme[]).map((themeId) => {
                      const cfg = PROFILE_THEMES[themeId];
                      const currentThemeKey = profile.theme || 'editorial';
                      const isSel =
                        currentThemeKey === themeId ||
                        (themeId === 'editorial' && currentThemeKey === 'default');
                      return (
                        <button
                          key={themeId}
                          type="button"
                          onClick={() => onUpdateField?.('theme', themeId)}
                          className={`min-h-[36px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold text-left truncate transition-all cursor-pointer ${isSel
                            ? `${theme.btnPrimary}`
                            : `${theme.cardBg} ${theme.cardBorder} ${theme.textSecondary}`
                            }`}
                        >
                          {cfg?.name || themeId}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Inline Profile Visibility & Connection Permissions */}
                <ProfileVisibilityCard
                  value={profile.profileVisibility === 'private' ? 'private' : 'public'}
                  onChange={(val) => onUpdateField?.('profileVisibility', val)}
                  theme={theme}
                />
                <AudiencePermissionsCard
                  profile={profile}
                  theme={theme}
                  onUpdateField={(field, val) => onUpdateField?.(field, val)}
                />

                {/* Profile Introduction Media inside Edit Form */}
                <ProfileIntroductionMediaSection
                  profile={profile}
                  isEditing={isEditing}
                  canEdit={canEdit}
                  theme={theme}
                  onUpdateField={onUpdateField}
                  onSavePartial={onSavePartial}
                  onOpenEdit={onOpenEdit}
                />

                <SectionSaveBar
                  onSave={handleSaveHero}
                  onCancel={handleCancelHero}
                  isSaving={saveStatus === 'saving' || isUploadingAvatar || isUploadingCover}
                  isSaved={saveStatus === 'saved'}
                  isDirty={isDirty}
                  errorMessage={errorMessage}
                  saveLabel={isUploadingAvatar || isUploadingCover ? "Uploading image..." : "Save Profile Info"}
                  cancelLabel="Cancel"
                  className="pt-1"
                />
              </div>
            ) : (
              <>
                <div
                  onClick={() => canEdit && onOpenEdit?.()}
                  className={`space-y-0.5 ${canEdit ? 'cursor-pointer group/name hover:opacity-85 transition-opacity' : ''}`}
                  title={canEdit ? 'Click to edit name' : undefined}
                >
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <h1 className={`${isMobilePreview ? 'text-2xl' : 'text-2xl @md:text-3xl @2xl:text-4xl'} font-bold tracking-tight ${theme.textPrimary} flex items-center gap-2 break-words min-w-0 max-w-full`}>
                      <span>{profile.name}</span>
                    </h1>
                    {profile.pronouns && (canEdit || profile.sharingSettings?.pronouns === true) && (
                      <span className={`text-xs font-normal ${theme.textMuted} opacity-80`}>
                        ({profile.pronouns})
                      </span>
                    )}
                    {profile.statusBadge && (
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${theme.badgeBg} ${theme.badgeText}`}>
                        {profile.statusBadge}
                      </span>
                    )}
                  </div>
                  {(profile.username || profile.slug) && (
                    <p className={`text-xs font-mono ${theme.textMuted} font-medium break-all`}>
                      @{profile.username || profile.slug}
                    </p>
                  )}
                </div>

                {/* Open to Work Badge */}
                {profile.openToWork?.enabled && (
                  <div className="pt-1">
                    <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border ${theme.cardBorder} ${theme.subCardBg} ${theme.textPrimary} text-xs font-medium`}>
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span>Open to work</span>
                      {Array.isArray(profile.openToWork.roles) && profile.openToWork.roles.length > 0 && (
                        <span className={`text-[11px] font-normal ${theme.textSecondary}`}>
                          • {profile.openToWork.roles.join(', ')}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* Headline (distinct from title & bio) */}
                {profile.headline && (
                  <p
                    onClick={() => canEdit && onOpenEdit?.()}
                    className={`${isMobilePreview ? 'text-sm' : 'text-sm @md:text-base'} font-semibold ${theme.textPrimary} break-words ${canEdit ? 'cursor-pointer hover:opacity-85 transition-opacity' : ''}`}
                    title={canEdit ? 'Click to edit headline' : undefined}
                  >
                    {profile.headline}
                  </p>
                )}

                {(sharing as any).title !== false && (
                  <p
                    onClick={() => canEdit && onOpenEdit?.()}
                    className={`${isMobilePreview ? 'text-sm' : 'text-sm @md:text-base'} font-medium ${theme.textSecondary} break-words ${canEdit ? 'cursor-pointer hover:opacity-85 transition-opacity' : ''}`}
                    title={canEdit ? 'Click to edit title' : undefined}
                  >
                    {[
                      getTitle(profile) || profile.profileName || (isCompany ? 'Organization' : 'Professional'),
                      !isCompany && profile.department,
                      profile.industry
                    ].filter(Boolean).join(' • ')}
                  </p>
                )}

                {/* Custom CTA Button */}
                {profile.customCta?.active !== false && profile.customCta?.url && profile.customCta?.label && (
                  <div className="pt-1">
                    <a
                      href={profile.customCta.url.startsWith('http') ? profile.customCta.url : `https://${profile.customCta.url}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold shadow-xs hover:opacity-90 transition-all ${theme.btnPrimary}`}
                    >
                      <span>{profile.customCta.label}</span>
                    </a>
                  </div>
                )}

                {/* Corporate Metadata Strip */}
                {isCompany && (
                  <div className="flex items-center gap-2 pt-1 flex-wrap text-xs">
                    {profile.companyInfo?.industry && (
                      <span
                        onClick={() => canEdit && onOpenEdit?.()}
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 font-medium ${canEdit ? 'cursor-pointer hover:opacity-85 transition-opacity' : ''}`}
                        title={canEdit ? 'Click to edit company details' : undefined}
                      >
                        {profile.companyInfo.industry}
                      </span>
                    )}
                    {profile.companyInfo?.employeeCount && (
                      <span
                        onClick={() => canEdit && onOpenEdit?.()}
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 font-medium ${canEdit ? 'cursor-pointer hover:opacity-85 transition-opacity' : ''}`}
                        title={canEdit ? 'Click to edit company details' : undefined}
                      >
                        {profile.companyInfo.employeeCount}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectSection ? onSelectSection('teamMembers') : null;
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 font-bold border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                      title="View organization team"
                    >
                      <Users className="w-3.5 h-3.5 text-zinc-800 dark:text-zinc-200" />
                      <span>{activeMemberCount} {activeMemberCount === 1 ? 'Team Member' : 'Team Members'}</span>
                    </button>
                  </div>
                )}

                {/* Tagline */}
                {profile.tagline && (
                  <p
                    onClick={() => canEdit && onOpenEdit?.()}
                    className={`${isMobilePreview ? 'text-xs' : 'text-xs @md:text-sm'} font-medium ${theme.textSecondary} italic pt-0.5 break-words ${canEdit ? 'cursor-pointer hover:opacity-85 transition-opacity' : ''}`}
                    title={canEdit ? 'Click to edit tagline' : undefined}
                  >
                    &ldquo;{profile.tagline}&rdquo;
                  </p>
                )}

                {/* Location & Country */}
                {(profile.location || profile.country) && (
                  <p
                    onClick={() => canEdit && onOpenEdit?.()}
                    className={`${isMobilePreview ? 'text-xs' : 'text-xs @md:text-sm'} ${theme.textMuted} break-words ${canEdit ? 'cursor-pointer hover:opacity-85 transition-opacity' : ''}`}
                    title={canEdit ? 'Click to edit location' : undefined}
                  >
                    {[profile.location, profile.country].filter(Boolean).join(', ')}
                  </p>
                )}

                {/* Short Bio */}
                {sharing.bio !== false && getShortBio(profile) && (
                  <div
                    onClick={() => canEdit && onOpenEdit?.()}
                    className={`${canEdit ? 'cursor-pointer group/bio rounded-2xl p-2 -ml-2 hover:bg-zinc-100/70 dark:hover:bg-white/[0.04] transition-all' : ''
                      }`}
                  >
                    <p className={`${isMobilePreview ? 'text-xs' : 'text-xs @md:text-sm @lg:text-base'} ${theme.textSecondary} leading-relaxed max-w-2xl break-words`}>
                      {getShortBio(profile)}
                    </p>
                  </div>
                )}

                {/* Profile Introduction Media (Voice, Video, or External Link) */}
                <ProfileIntroductionMediaSection
                  profile={profile}
                  isEditing={isEditing}
                  canEdit={canEdit}
                  theme={theme}
                  onUpdateField={onUpdateField}
                  onSavePartial={onSavePartial}
                  onOpenEdit={onOpenEdit}
                />

                {/* Direct Social Icon Bar above primary actions so Section Nav sits directly under Action Buttons */}
                {!isEditing && sharing.socialLinks !== false && (
                  <div
                    onClick={(e) => {
                      if (canEdit && onSelectSection && (e.target === e.currentTarget || (e.target as HTMLElement).classList.contains('edit-socials-trigger'))) {
                        onSelectSection('socials');
                      }
                    }}
                    className={`flex items-center gap-2 pt-1.5 text-zinc-700 dark:text-zinc-300 flex-wrap relative ${canEdit ? 'group/socials rounded-xl py-1 transition-all' : ''}`}
                    title={canEdit ? 'Click to edit Socials & Links' : undefined}
                  >
                    {profile.whatsapp && sharing.phone !== false && !socials.some((s) => s.platform === 'whatsapp') && (
                      <a
                        href={`https://wa.me/${profile.whatsapp.replace(/[^0-9]/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center transition-colors"
                        title="WhatsApp"
                        aria-label="WhatsApp"
                      >
                        <WhatsAppIcon className="w-4 h-4 text-zinc-800 dark:text-zinc-200" />
                      </a>
                    )}

                    {profile.email && sharing.email !== false && !socials.some((s) => s.platform === 'email') && (
                      <a
                        href={`mailto:${profile.email}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center transition-colors"
                        title="Email"
                        aria-label="Email"
                      >
                        <Mail className="w-4 h-4 text-zinc-800 dark:text-zinc-200" />
                      </a>
                    )}

                    {socials.map((s, idx) => {
                      const url = s.url?.trim() || '';
                      if (!url) return null;
                      const formattedUrl = url.startsWith('http://') || url.startsWith('https://') || url.startsWith('mailto:') || url.startsWith('tel:')
                        ? url
                        : `https://${url}`;

                      return (
                        <a
                          key={`${s.platform}-${idx}-${url}`}
                          href={formattedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center transition-colors"
                          title={s.label || s.platform}
                          aria-label={s.label || s.platform}
                        >
                          {renderSocialIcon(s.platform)}
                        </a>
                      );
                    })}

                    {canEdit && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectSection?.('socials');
                        }}
                        className="edit-socials-trigger opacity-0 group-hover/socials:opacity-100 transition-opacity px-2.5 py-1 rounded-lg text-[10px] font-mono font-semibold bg-zinc-100 dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-800 flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="w-2.5 h-2.5" />
                        <span>Edit Links</span>
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Action Buttons Below Avatar */}
        <div className={`flex items-center gap-2 pt-2 max-w-md w-full min-w-0 flex-wrap ${isMobilePreview ? '' : '@md:flex-nowrap'}`}>
                  {canEdit ? (
                    isEditing ? null : isCompany ? (
                      /* Company Owner / Editor Actions */
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenEdit?.();
                          }}
                          className={`flex-1 min-w-0 min-h-[44px] py-2.5 ${isMobilePreview ? 'px-3 text-xs gap-1.5' : 'px-3 @md:px-4 text-xs @md:text-sm gap-1.5 @md:gap-2'} rounded-xl ${theme.btnPrimary} font-bold shadow-xs hover:opacity-90 transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center select-none`}
                          title="Edit Company Details"
                        >
                          <Pencil className={`${isMobilePreview ? 'w-3.5 h-3.5' : 'w-3.5 h-3.5 @md:w-4 @md:h-4'} shrink-0`} />
                          <span className="truncate">Edit Company</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onSelectSection) onSelectSection('teamMembers');
                            else onOpenEdit?.();
                          }}
                          className={`flex-1 min-w-0 min-h-[44px] py-2.5 ${isMobilePreview ? 'px-3 text-xs gap-1.5' : 'px-3 @md:px-4 text-xs @md:text-sm gap-1.5 @md:gap-2'} rounded-xl ${theme.btnSecondary} font-bold shadow-xs hover:opacity-90 transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center select-none`}
                          title="Manage Team Members"
                        >
                          <Users className={`${isMobilePreview ? 'w-3.5 h-3.5' : 'w-3.5 h-3.5 @md:w-4 @md:h-4'} shrink-0`} />
                          <span className="truncate">Manage Team</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenShare?.();
                          }}
                          className={`min-h-[44px] min-w-[44px] py-2.5 ${isMobilePreview ? 'px-3 text-xs' : 'px-3 @md:px-3.5 text-xs @md:text-sm'} rounded-xl ${theme.btnSecondary} font-bold shadow-xs hover:opacity-90 transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-1.5 shrink-0 select-none`}
                          title="Share Company Profile"
                          aria-label="Share"
                        >
                          <Share2 className="w-4 h-4 shrink-0" />
                          <span>Share</span>
                        </button>

                        {onOpenQRModal && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenQRModal();
                            }}
                            className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl ${theme.btnSecondary} font-bold shadow-xs hover:opacity-90 transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center shrink-0 select-none`}
                            title="Open QR Code"
                            aria-label="QR Code"
                          >
                            <QrCode className="w-4 h-4 shrink-0" />
                          </button>
                        )}
                      </>
                    ) : (
                      /* Individual Owner Actions */
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenEdit?.();
                          }}
                          className={`flex-1 min-w-0 min-h-[44px] py-2.5 ${isMobilePreview ? 'px-3.5 text-xs gap-1.5' : 'px-3.5 @md:px-5 text-xs @md:text-sm gap-1.5 @md:gap-2'} rounded-full ${theme.btnPrimary} font-bold shadow-xs hover:opacity-90 transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center select-none`}
                          title="Edit Profile"
                        >
                          <Pencil className={`${isMobilePreview ? 'w-3.5 h-3.5' : 'w-3.5 h-3.5 @md:w-4 @md:h-4'} shrink-0`} />
                          <span className="truncate">Edit Profile</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenShare?.();
                          }}
                          className={`flex-1 min-w-0 min-h-[44px] py-2.5 ${isMobilePreview ? 'px-3.5 text-xs gap-1.5' : 'px-3.5 @md:px-5 text-xs @md:text-sm gap-1.5 @md:gap-2'} rounded-full ${theme.btnSecondary} font-bold shadow-xs hover:opacity-90 transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center select-none`}
                        >
                          <Share2 className={`${isMobilePreview ? 'w-3.5 h-3.5' : 'w-3.5 h-3.5 @md:w-4 @md:h-4'} shrink-0`} />
                          <span className="truncate">Share Profile</span>
                        </button>

                        {onOpenQRModal && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenQRModal();
                            }}
                            className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-full ${theme.btnSecondary} font-bold shadow-xs hover:opacity-90 transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center shrink-0 select-none`}
                            title="Open QR Code"
                            aria-label="QR Code"
                          >
                            <QrCode className="w-4 h-4 shrink-0" />
                          </button>
                        )}
                      </>
                    )
                  ) : (
                    (() => {
                      const canSaveVisitorContact = Boolean(
                        onSaveContact &&
                        profile.profileVisibility !== 'private' &&
                        sharing.contactInfo !== false &&
                        (profile.email ||
                          profile.phone ||
                          profile.whatsapp ||
                          profile.website ||
                          profile.officeAddress)
                      );

                      return isCompany ? (
                        /* Public / Connection Company Visitor Actions */
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenConnect?.();
                            }}
                            className={`flex-1 min-w-[104px] min-h-[44px] py-2.5 ${isMobilePreview ? 'px-3 text-xs gap-1.5' : 'px-3 @md:px-4 text-xs @md:text-sm gap-1.5 @md:gap-2'} rounded-xl ${theme.btnPrimary} font-bold shadow-xs hover:opacity-90 transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center select-none`}
                          >
                            {isConnected ? (
                              <>
                                <Check className={`${isMobilePreview ? 'w-3.5 h-3.5' : 'w-3.5 h-3.5 @md:w-4 @md:h-4'} shrink-0 text-emerald-500`} />
                                <span className="truncate">Connected</span>
                              </>
                            ) : (
                              <>
                                <Building2 className={`${isMobilePreview ? 'w-3.5 h-3.5' : 'w-3.5 h-3.5 @md:w-4 @md:h-4'} shrink-0`} />
                                <span className="truncate">Connect</span>
                              </>
                            )}
                          </button>

                          {canSaveVisitorContact && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSaveContact?.();
                              }}
                              className={`flex-1 min-w-[116px] min-h-[44px] py-2.5 ${isMobilePreview ? 'px-3 text-xs gap-1.5' : 'px-3 @md:px-4 text-xs @md:text-sm gap-1.5 @md:gap-2'} rounded-xl ${theme.btnSecondary} font-bold shadow-xs hover:opacity-90 transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center select-none`}
                            >
                              <Contact className={`${isMobilePreview ? 'w-3.5 h-3.5' : 'w-3.5 h-3.5 @md:w-4 @md:h-4'} shrink-0`} />
                              <span className="truncate">Save Contact</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onSelectSection) onSelectSection('teamMembers');
                            }}
                            className={`min-h-[44px] py-2.5 ${isMobilePreview ? 'px-3 text-xs gap-1.5' : 'px-3 @md:px-4 text-xs @md:text-sm gap-1.5 @md:gap-2'} rounded-xl ${theme.btnSecondary} font-bold shadow-xs hover:opacity-90 transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center select-none shrink-0`}
                          >
                            <Users className={`${isMobilePreview ? 'w-3.5 h-3.5' : 'w-3.5 h-3.5 @md:w-4 @md:h-4'} shrink-0`} />
                            <span className="truncate">Team ({activeMemberCount})</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenShare?.();
                            }}
                            className={`min-h-[44px] min-w-[44px] py-2.5 ${isMobilePreview ? 'px-3 text-xs' : 'px-3 @md:px-3.5 text-xs @md:text-sm'} rounded-xl ${theme.btnSecondary} font-bold shadow-xs hover:opacity-90 transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-1.5 shrink-0 select-none`}
                            title="Share Details"
                            aria-label="Share Details"
                          >
                            <Share2 className="w-4 h-4 shrink-0" />
                            <span>Share Details</span>
                          </button>

                          {onOpenQRModal && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenQRModal();
                              }}
                              className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl ${theme.btnSecondary} font-bold shadow-xs hover:opacity-90 transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center shrink-0 select-none`}
                              title="Open QR Code"
                              aria-label="QR Code"
                            >
                              <QrCode className="w-4 h-4 shrink-0" />
                            </button>
                          )}
                        </>
                      ) : (
                        /* Individual Public / Connection Visitor Actions */
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenConnect?.();
                            }}
                            className={`flex-1 min-w-[104px] min-h-[44px] py-2.5 ${isMobilePreview ? 'px-3.5 text-xs gap-1.5' : 'px-3.5 @md:px-5 text-xs @md:text-sm gap-1.5 @md:gap-2'} rounded-xl ${theme.btnPrimary} font-bold shadow-xs hover:opacity-90 transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center select-none`}
                          >
                            {isConnected ? (
                              <>
                                <Check className={`${isMobilePreview ? 'w-3.5 h-3.5' : 'w-3.5 h-3.5 @md:w-4 @md:h-4'} shrink-0 text-emerald-500`} />
                                <span className="truncate">Connected</span>
                              </>
                            ) : (
                              <>
                                <UserPlus className={`${isMobilePreview ? 'w-3.5 h-3.5' : 'w-3.5 h-3.5 @md:w-4 @md:h-4'} shrink-0`} />
                                <span className="truncate">Connect</span>
                              </>
                            )}
                          </button>

                          {canSaveVisitorContact && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSaveContact?.();
                              }}
                              className={`flex-1 min-w-[116px] min-h-[44px] py-2.5 ${isMobilePreview ? 'px-3 text-xs gap-1.5' : 'px-3.5 @md:px-4 text-xs @md:text-sm gap-1.5 @md:gap-2'} rounded-xl ${theme.btnSecondary} font-bold shadow-xs hover:opacity-90 transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center select-none`}
                            >
                              <Contact className={`${isMobilePreview ? 'w-3.5 h-3.5' : 'w-3.5 h-3.5 @md:w-4 @md:h-4'} shrink-0`} />
                              <span className="truncate">Save Contact</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenShare?.();
                            }}
                            className={`flex-1 min-w-[110px] min-h-[44px] py-2.5 ${isMobilePreview ? 'px-3 text-xs gap-1.5' : 'px-3.5 @md:px-4 text-xs @md:text-sm gap-1.5 @md:gap-2'} rounded-xl ${theme.btnSecondary} font-bold shadow-xs hover:opacity-90 transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center select-none`}
                            title="Share Details"
                            aria-label="Share Details"
                          >
                            <Share2 className={`${isMobilePreview ? 'w-3.5 h-3.5' : 'w-3.5 h-3.5 @md:w-4 @md:h-4'} shrink-0`} />
                            <span className="truncate">Share Details</span>
                          </button>

                          {onOpenQRModal && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenQRModal();
                              }}
                              className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl ${theme.btnSecondary} font-bold shadow-xs hover:opacity-90 transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center shrink-0 select-none`}
                              title="Open QR Code"
                              aria-label="QR Code"
                            >
                              <QrCode className="w-4 h-4 shrink-0" />
                            </button>
                          )}
                        </>
                      );
                    })()
                  )}
        </div>
      </div>
    </div>
  );
}
