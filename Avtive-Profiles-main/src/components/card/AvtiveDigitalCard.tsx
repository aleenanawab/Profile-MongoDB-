'use client';

import React, { useState, useEffect } from 'react';
import { Reorder } from 'framer-motion';
import {
  Phone,
  MessageSquare,
  UserPlus,
  CreditCard,
  Building2,
  Save,
  X,
  Loader2,
  Check,
  AlertCircle,
  Tag,
  LayoutGrid,
  FileText,
  Lock,
  Plus,
  Layers,
  RotateCcw,
  Trash2
} from 'lucide-react';
import {
  ProfileData,
  ProjectItem,
  ServiceItem,
  TeamMemberItem,
  NavigationOrigin,
  ProfileTheme,
  DynamicSection,
  normalizeProfileType
} from '@/types/profile';
import { getCanonicalSectionOrder, normalizeSectionKey, isCanonicalSectionVisible, toggleCanonicalSectionVisibility } from '@/lib/sections';
import { VisibilityEyeButton } from '@/components/ui/VisibilityEyeButton';
import { HeroSection } from '@/components/profile-sections/HeroSection';
import { AboutSection } from '@/components/profile-sections/AboutSection';
import { SkillsSection, ServicesSection, SkillsServicesSection } from '@/components/profile-sections/SkillsServicesSection';
import { ExperienceSection } from '@/components/profile-sections/ExperienceSection';
import { PortfolioSection } from '@/components/profile-sections/PortfolioSection';
import { CertificationsSection } from '@/components/profile-sections/CertificationsSection';
import { LanguagesSection } from '@/components/profile-sections/LanguagesSection';
import { RecommendationsSection } from '@/components/profile-sections/RecommendationsSection';
import { VolunteerSection } from '@/components/profile-sections/VolunteerSection';
import { HonorsAwardsSection } from '@/components/profile-sections/HonorsAwardsSection';
import { PublicationsSection } from '@/components/profile-sections/PublicationsSection';
import { PatentsSection } from '@/components/profile-sections/PatentsSection';
import { CoursesSection } from '@/components/profile-sections/CoursesSection';
import { TestScoresSection } from '@/components/profile-sections/TestScoresSection';
import { OrganizationsSection } from '@/components/profile-sections/OrganizationsSection';
import { InterestsSection } from '@/components/profile-sections/InterestsSection';
import { FeaturedSection } from '@/components/profile-sections/FeaturedSection';
import { ProfileContactSection } from '@/components/profile-sections/ProfileContactSection';
import { ProfileSectionTabBar } from '@/components/profiles/ProfileSectionTabBar';
import { CompanyCard } from '@/components/profile-sections/CompanyCard';
import { TeamSection } from '@/components/profile-sections/TeamSection';
import { NFCCardPreview } from '@/components/card/NFCCardPreview';
import { EducationSection } from '@/components/profile-sections/EducationSection';
import { SocialLinksSection } from '@/components/profile-sections/SocialLinksSection';
import { CustomFieldsSection } from '@/components/profile-sections/CustomFieldsSection';
import { BackgroundTheme } from '@/data/backgroundThemes';
import { getThemeConfig } from '@/components/ui/themeStyles';
import { BackgroundSelectorCard } from '@/components/editor/BackgroundSelectorCard';
import { ResumeSectionCard } from '@/components/editor/ResumeSectionCard';
import { InlineEditableSectionWrapper } from '@/components/editor/InlineEditableSectionWrapper';

import { useProfileEditor } from '@/context/ProfileEditorContext';

function createDynamicItemId(prefix: string): string {
  return `${prefix}-${Date.now()}`;
}

const INLINE_SECTION_LABELS: Record<string, string> = {
  companyInfo: 'Company',
  teamMembers: 'Team',
  personalDetails: 'About',
  featured: 'Featured',
  contactInfo: 'Contact',
  skills: 'Skills',
  services: 'Services',
  projects: 'Projects',
  experience: 'Experience',
  education: 'Education',
  certifications: 'Certifications',
  volunteer: 'Volunteer',
  honorsAwards: 'Honors & Awards',
  publications: 'Publications',
  patents: 'Patents',
  courses: 'Courses',
  testScores: 'Test Scores',
  organizations: 'Organizations',
  interests: 'Interests',
  languages: 'Languages',
  recommendations: 'Recommendations',
  customFields: 'Custom Fields',
  socialLinks: 'Social Links',
  virtualCard: 'Virtual Card',
  resume: 'CV / Resume',
  backgrounds: 'Background & Themes',
};


interface AvtiveDigitalCardProps {
  profile: ProfileData;
  userProfiles?: ProfileData[];
  navigationOrigin?: NavigationOrigin;
  canEdit?: boolean;
  isEditing?: boolean;
  isConnected?: boolean;
  onOpenEdit?: () => void;
  onSaveEdits?: (updatedProfile: ProfileData) => Promise<void>;
  onSavePartial?: (partialData: Partial<ProfileData>, clearFields?: string[]) => Promise<ProfileData>;
  onCancelEdit?: () => void;
  onThemePreview?: (theme: ProfileTheme) => void;
  onPreviewBackgroundTheme?: (theme: BackgroundTheme | null) => void;
  onShowToast?: (msg: string) => void;
  onSaveContact: () => void;
  onOpenShare: () => void;
  onOpenConnect: () => void;
  onOpenQRModal: () => void;
  onOpenResumeModal: () => void;
  onSelectProject: (project: ProjectItem) => void;
  onSelectTeamMember?: (member: TeamMemberItem) => void;
  onViewCompany?: (companyId?: string) => void;
  onNavigateBack?: () => void;
  onInquireService?: (service: ServiceItem) => void;
  onSendMessage?: (data: { name: string; email: string; message: string }) => void;
  onOpenMyCard?: () => void;
  isDark: boolean;
  viewMode?: 'standard' | 'web' | 'mobile';
  activeSection?: string;
  onSelectSection?: (sectionKey: string, fieldKey?: string) => void;
  onDraftChange?: (draft: ProfileData) => void;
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
  livePreviewOnly?: boolean;
}

export function AvtiveDigitalCard({
  profile,
  userProfiles,
  navigationOrigin = 'direct',
  canEdit = false,
  isEditing = false,
  isConnected = false,
  onDraftChange: _onDraftChange,
  onSelectSection,
  onToggleSections,
  onSectionsMouseEnter,
  onSectionsMouseLeave,
  isSidebarOpen = false,
  onOpenEdit,
  onSaveEdits,
  onSavePartial,
  onCancelEdit,
  onThemePreview,
  onPreviewBackgroundTheme,
  onShowToast,
  onSaveContact,
  onOpenShare,
  onOpenConnect,
  onOpenQRModal,
  onOpenResumeModal,
  onSelectProject,
  onSelectTeamMember,
  onViewCompany,
  onNavigateBack,
  onInquireService,
  onSendMessage,
  onOpenMyCard,
  isDark,
  viewMode = 'standard',
  activeSection = 'profile',
  onToggleSectionsDrawer,
  isSectionsDrawerOpen = false,
  onToggleMobileSections,
  isMobileSectionsOpen = false,
  onToggleDesktopSections,
  isDesktopSectionsOpen = false,
  livePreviewOnly = false
}: AvtiveDigitalCardProps) {
  const effectiveSectionCanEdit = canEdit && !livePreviewOnly;
  const {
    updateField,
    updateProfilePartial,
    setSectionOrder,
    handleToggleSectionVisibility,
    setDynamicSections,
  } = useProfileEditor();
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [bgExpandTrigger, setBgExpandTrigger] = useState(0);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [sectionResetNonces, setSectionResetNonces] = useState<Record<string, number>>({});
  const [isAddingCustomSection, setIsAddingCustomSection] = useState(false);
  const [newSectionTitle, setNewSectionTitle] = useState('');

  const activeProfile = profile;
  const activeThemeKey = activeProfile.theme || 'editorial';
  const theme = getThemeConfig(activeThemeKey);
  const isMobilePreview = viewMode === 'mobile';

  const isCompany = normalizeProfileType(activeProfile.type) === 'team';
  const companyName = activeProfile.company || activeProfile.companyInfo?.name || 'Avtive';

  const handleFieldUpdate = (field: keyof ProfileData, value: any) => {
    updateField(field, value);
    if (errorMessage) setErrorMessage(null);
  };

  const handleSavePartial = async (partialData: Partial<ProfileData>, clearFields?: string[]): Promise<ProfileData> => {
    updateProfilePartial(partialData);
    if (onSavePartial) {
      return await onSavePartial(partialData, clearFields);
    }
    const next = { ...profile, ...partialData };
    if (onSaveEdits) {
      await onSaveEdits(next);
    }
    return next;
  };

  const handleThemeChange = (selectedTheme: ProfileTheme) => {
    handleFieldUpdate('theme', selectedTheme);
    if (onThemePreview) {
      onThemePreview(selectedTheme);
    }
  };

  const handleSave = async () => {
    if (!profile.name || !profile.name.trim()) {
      setErrorMessage('Full Name is required.');
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);
    try {
      if (onSaveEdits) {
        await onSaveEdits(profile);
      }
    } catch (err: any) {
      console.error('Error saving profile:', err);
      setErrorMessage(err.message || 'Failed to save changes. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setErrorMessage(null);
    if (onCancelEdit) {
      onCancelEdit();
    }
  };

  const dynamicSectionKeys = (activeProfile.dynamicSections || []).map((s) => s.key || s.id);
  const customFieldKeys = !isEditing
    ? (activeProfile.customFields || []).map((f) => `custom-field-${f.id}`)
    : [];
  const extraKeys = [
    ...dynamicSectionKeys,
    ...customFieldKeys,
    ...(activeProfile.resumeUrl || isEditing ? ['resume'] : []),
    ...(isEditing ? ['backgrounds'] : []),
  ];
  const effectiveOrder = getCanonicalSectionOrder(activeProfile.sectionOrder, activeProfile.type, extraKeys);
  const sharing = activeProfile.sharingSettings || {};
  const visibility = activeProfile.sectionVisibility || {};

  const isOwnerVisibleSetting = (rawKey: string): boolean => {
    if (rawKey.startsWith('custom-field-')) {
      const fieldId = rawKey.replace('custom-field-', '');
      const cf = (activeProfile.customFields || []).find(
        (f) => f.id === fieldId || `custom-field-${f.id}` === rawKey
      );
      return cf ? cf.visible !== false : true;
    }
    const dynSec = (activeProfile.dynamicSections || []).find(
      (s) => s.key === rawKey || s.id === rawKey
    );
    if (dynSec) return dynSec.visible !== false;
    return isCanonicalSectionVisible(visibility, sharing, rawKey);
  };

  const isSectionVisible = (rawKey: string): boolean => {
    if (isEditing || effectiveSectionCanEdit) return true;
    return isOwnerVisibleSetting(rawKey);
  };

  const handleMoveOrderedSection = (idx: number, direction: 'up' | 'down', orderedKeys: string[]) => {
    const targetIndex = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIndex < 0 || targetIndex >= orderedKeys.length) return;
    const nextOrder = [...orderedKeys];
    const [moved] = nextOrder.splice(idx, 1);
    nextOrder.splice(targetIndex, 0, moved);
    setSectionOrder(nextOrder);
    updateField('sectionOrder', nextOrder);
  };

  const handleAddDynamicSection = () => {
    const clean = newSectionTitle.trim();
    if (!clean) return;
    const id = createDynamicItemId('dyn');
    const newSec: DynamicSection = {
      id,
      key: id,
      title: clean,
      type: 'customFields',
      visible: true,
      order: effectiveOrder.length,
      data: '',
      customFields: [],
    };
    const nextDynamic = [...(activeProfile.dynamicSections || []), newSec];
    setDynamicSections(nextDynamic);
    handleFieldUpdate('dynamicSections', nextDynamic);
    const nextOrder = [...effectiveOrder, id];
    setSectionOrder(nextOrder);
    handleFieldUpdate('sectionOrder', nextOrder);
    setNewSectionTitle('');
    setIsAddingCustomSection(false);
  };

  const handleDeleteDynamicSection = (sectionKeyOrId: string) => {
    const nextDynamic = (activeProfile.dynamicSections || []).filter(
      (s) => s.id !== sectionKeyOrId && s.key !== sectionKeyOrId
    );
    setDynamicSections(nextDynamic);
    handleFieldUpdate('dynamicSections', nextDynamic);
    const nextOrder = effectiveOrder.filter((k) => k !== sectionKeyOrId);
    setSectionOrder(nextOrder);
    handleFieldUpdate('sectionOrder', nextOrder);
  };

  const handleConfirmSectionDelete = (rawKey: string) => {
    const canon = normalizeSectionKey(rawKey);
    const dynSec = (activeProfile.dynamicSections || []).find(
      (s) => s.id === rawKey || s.key === rawKey || s.key === canon
    );
    if (dynSec) {
      handleDeleteDynamicSection(dynSec.key || dynSec.id);
      onShowToast?.(`Removed "${dynSec.title}"`);
      return;
    }

    if (canon === 'personalDetails') {
      handleFieldUpdate('about', '');
      handleFieldUpdate('fullBio', '');
      handleFieldUpdate('tagline', '');
    } else if (canon === 'contactInfo') {
      handleFieldUpdate('email', '');
      handleFieldUpdate('phone', '');
      handleFieldUpdate('whatsapp', '');
      handleFieldUpdate('website', '');
      handleFieldUpdate('officeAddress', '');
    } else if (canon === 'resume') {
      handleFieldUpdate('resumeUrl', '');
      handleFieldUpdate('resumeFileName', '');
    } else if (canon === 'skills') {
      handleFieldUpdate('skills', []);
    } else if (canon === 'services') {
      handleFieldUpdate('services', []);
    } else if (canon === 'projects') {
      handleFieldUpdate('projects', []);
    } else if (canon === 'experience') {
      handleFieldUpdate('experiences', []);
    } else if (canon === 'education') {
      handleFieldUpdate('education', []);
    } else if (canon === 'certifications') {
      handleFieldUpdate('certifications', []);
    } else if (canon === 'languages') {
      handleFieldUpdate('languages', []);
    } else if (canon === 'socialLinks') {
      handleFieldUpdate('socials', []);
    } else if (canon === 'customFields') {
      handleFieldUpdate('customFields', []);
    } else if (canon === 'recommendations') {
      handleFieldUpdate('recommendations', []);
    }

    setSectionResetNonces((prev) => ({
      ...prev,
      [canon]: (prev[canon] || 0) + 1
    }));

    if (isOwnerVisibleSetting(rawKey)) {
      handleToggleSectionVisibility(rawKey);
    }
    onShowToast?.(`${INLINE_SECTION_LABELS[canon] || canon} cleared & hidden`);
  };

  const handleRestoreAllHidden = () => {
    const nextVis = { ...(activeProfile.sectionVisibility || {}) };
    const nextSharing: Record<string, any> = { ...(activeProfile.sharingSettings || {}) };
    effectiveOrder.forEach((key) => {
      const canon = normalizeSectionKey(key);
      nextVis[key] = true;
      nextVis[canon] = true;
    });
    Object.keys(nextSharing).forEach((k) => {
      if (k !== 'birthday' && k !== 'pronouns') {
        nextSharing[k] = true;
      }
    });
    handleFieldUpdate('sectionVisibility', nextVis);
    handleFieldUpdate('sharingSettings', nextSharing);
    const nextDynamic = (activeProfile.dynamicSections || []).map((s) => ({
      ...s,
      visible: true,
    }));
    if (nextDynamic.length > 0) {
      setDynamicSections(nextDynamic);
      handleFieldUpdate('dynamicSections', nextDynamic);
    }
    onShowToast?.('All profile sections are now visible');
  };

  if (!canEdit && activeProfile.profileVisibility === 'private') {
    return (
      <div className="relative w-full text-center">
        <div
          data-theme={activeThemeKey}
          className={`w-full overflow-x-clip transition-colors duration-200 px-4 @md:px-6 py-16 @md:py-24 ${theme.cardBg}`}
        >
          <div className="max-w-sm mx-auto space-y-4">
            <div className="w-12 h-12 mx-auto rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 flex items-center justify-center">
              <Lock className="w-5 h-5 text-zinc-900 dark:text-white" />
            </div>
            <h1 className={`text-2xl font-bold tracking-tight ${theme.textPrimary}`}>
              {activeProfile.name || 'Private Profile'}
            </h1>
            <p className={`text-xs ${theme.textSecondary}`}>
              Private profile — Only this person&apos;s name is visible publicly.
            </p>
          </div>
          <div className="mt-12 pt-5 border-t border-zinc-200/70 dark:border-zinc-800/70">
            <div className={`flex items-center justify-center gap-1 text-xs ${theme.textSecondary}`}>
              <span>Powered by</span>
              <a
                href="https://www.avtive.app"
                target="_blank"
                rel="noopener noreferrer"
                className={`font-bold ${theme.accentText} hover:underline transition-colors`}
              >
                Avtive
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full text-left @container" data-view-mode={isMobilePreview ? 'mobile' : 'desktop'}>
      {/* Main Profile Container Card with dynamic theme styling */}
      <div
        data-theme={activeThemeKey}
        className="w-full overflow-x-clip transition-colors duration-200"
      >

        {/* Error banner if save fails */}
        {isEditing && errorMessage && (
          <div className="px-4 @md:px-6 pt-3 pb-1">
            <div className="p-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* 1. HERO SECTION (Includes Direct Contact section immediately below CTA)   */}
        {/* ========================================================================= */}
        <div id="section-profile" className="scroll-mt-16">
          <div id="section-hero">
            <HeroSection
              profile={activeProfile}
              userProfiles={userProfiles}
              navigationOrigin={navigationOrigin}
              canEdit={canEdit}
              isEditing={isEditing}
              isConnected={isConnected}
              isMobilePreview={isMobilePreview}
              onUpdateField={handleFieldUpdate}
              onSavePartial={handleSavePartial}
              onOpenEdit={onOpenEdit}
              onOpenBackgroundSelector={() => {
                setBgExpandTrigger((n) => n + 1);
                setCollapsedSections((prev) => ({ ...prev, backgrounds: false }));
                onSelectSection?.('backgrounds');
              }}
              onOpenShare={onOpenShare}
              onOpenConnect={onOpenConnect}
              onSaveContact={onSaveContact}
              onOpenQRModal={onOpenQRModal}
              onOpenVirtualCard={() => {
                const el = document.getElementById('virtual-card-section') || document.getElementById('section-virtual-card');
                if (el) {
                  el.scrollIntoView({ behavior: 'smooth' });
                }
              }}
              onNavigateToCompany={onViewCompany}
              onNavigateBack={onNavigateBack}
              theme={theme}
              onSelectSection={onSelectSection}
              onToggleSections={onToggleSections}
              onSectionsMouseEnter={onSectionsMouseEnter}
              onSectionsMouseLeave={onSectionsMouseLeave}
              isSidebarOpen={isSidebarOpen || isSectionsDrawerOpen}
              onToggleSectionsDrawer={onToggleSectionsDrawer || onToggleSections}
              isSectionsDrawerOpen={isSectionsDrawerOpen || isSidebarOpen}
              onToggleMobileSections={onToggleMobileSections}
              isMobileSectionsOpen={isMobileSectionsOpen}
              onToggleDesktopSections={onToggleDesktopSections}
              isDesktopSectionsOpen={isDesktopSectionsOpen}
            />
          </div>
        </div>

        {/* Section Navigation Icons directly below Hero action area (persistent across Preview and Edit) */}
        <ProfileSectionTabBar
          profile={activeProfile}
          activeSection={activeSection}
          onSelectSection={(sec) => {
            const canon = normalizeSectionKey(sec);
            setCollapsedSections((prev) => ({ ...prev, [sec]: false, [canon]: false }));
            if (canon === 'backgrounds') {
              setBgExpandTrigger((n) => n + 1);
            }
            onSelectSection?.(sec);
          }}
          theme={theme}
          isEditing={isEditing}
          canEdit={effectiveSectionCanEdit}
        />

        {/* ========================================================================= */}
        {/* DYNAMIC PROFILE SECTIONS RENDERED ACCORDING TO sectionOrder & sectionVisibility */}
        {/* ========================================================================= */}
        {(() => {
          const renderSectionContent = (rawSectionKey: string) => {
            const sectionKey = normalizeSectionKey(rawSectionKey);
            switch (sectionKey) {
              case 'companyInfo':
              case 'company':
                if (isCompany) return null;
                if (!isSectionVisible(sectionKey)) return null;
                return (
                  <CompanyCard
                    key="company"
                    companyInfo={activeProfile.companyInfo}
                    profile={activeProfile}
                    onViewCompany={onViewCompany ? () => onViewCompany(activeProfile.companyId || 'avtive-company') : undefined}
                    theme={theme}
                    canEdit={effectiveSectionCanEdit}
                    isEditing={isEditing}
                    onUpdateField={handleFieldUpdate}
                    onSavePartial={handleSavePartial}
                    onSelectSection={onSelectSection}
                  />
                );

              case 'teamMembers':
              case 'team':
                if (!isCompany) return null;
                if (!isSectionVisible('teamMembers') && !isSectionVisible('team') && !isSectionVisible('company')) return null;
                return (
                  <TeamSection
                    key="team"
                    profile={activeProfile}
                    onSelectTeamMember={onSelectTeamMember}
                    theme={theme}
                    canEdit={effectiveSectionCanEdit}
                    isEditing={isEditing}
                    onUpdateField={handleFieldUpdate}
                    onSavePartial={handleSavePartial}
                    onSelectSection={onSelectSection}
                  />
                );

              case 'personalDetails':
              case 'about':
                if (!isSectionVisible('personalDetails') && !isSectionVisible('about')) return null;
                return (
                  <AboutSection
                    key={`about-${sectionResetNonces.personalDetails || 0}`}
                    profile={activeProfile}
                    isEditing={isEditing}
                    canEdit={effectiveSectionCanEdit}
                    onSelectSection={onSelectSection}
                    onUpdateField={handleFieldUpdate}
                    onSavePartial={handleSavePartial}
                    theme={theme}
                  />
                );

              case 'contactInfo':
              case 'contact':
                if (!isSectionVisible('contactInfo') && !isSectionVisible('contact')) return null;
                return (
                  <ProfileContactSection
                    key={`contact-${sectionResetNonces.contactInfo || 0}`}
                    profile={activeProfile}
                    isEditing={isEditing}
                    canEdit={effectiveSectionCanEdit}
                    onSelectSection={onSelectSection}
                    onUpdateField={handleFieldUpdate}
                    onSavePartial={handleSavePartial}
                    theme={theme}
                  />
                );

              case 'customFields':
              case 'custom-fields':
              case 'enhanceProfile':
                if (!isSectionVisible('customFields') && !isSectionVisible('custom-fields')) return null;
                return (
                  <CustomFieldsSection
                    key={`custom-fields-${sectionResetNonces.customFields || 0}`}
                    profile={activeProfile}
                    isEditing={isEditing}
                    canEdit={effectiveSectionCanEdit}
                    onSelectSection={onSelectSection}
                    onUpdateField={handleFieldUpdate}
                    onSavePartial={handleSavePartial}
                    theme={theme}
                  />
                );

              case 'skills':
                if (!isSectionVisible('skills')) return null;
                return (
                  <SkillsSection
                    key={`skills-${sectionResetNonces.skills || 0}`}
                    profile={activeProfile}
                    isEditing={isEditing}
                    canEdit={effectiveSectionCanEdit}
                    onSelectSection={onSelectSection}
                    onUpdateField={handleFieldUpdate}
                    onSavePartial={handleSavePartial}
                    theme={theme}
                  />
                );

              case 'services':
                if (!isSectionVisible('services')) return null;
                return (
                  <ServicesSection
                    key={`services-${sectionResetNonces.services || 0}`}
                    profile={activeProfile}
                    isEditing={isEditing}
                    canEdit={effectiveSectionCanEdit}
                    onSelectSection={onSelectSection}
                    onUpdateField={handleFieldUpdate}
                    onSavePartial={handleSavePartial}
                    onInquireService={onInquireService}
                    theme={theme}
                  />
                );

              case 'experience':
                if (isCompany || !isSectionVisible('experience')) return null;
                return (
                  <ExperienceSection
                    key={`experience-${sectionResetNonces.experience || 0}`}
                    profile={activeProfile}
                    theme={theme}
                    canEdit={effectiveSectionCanEdit}
                    isEditing={isEditing}
                    onUpdateField={handleFieldUpdate}
                    onSavePartial={handleSavePartial}
                    onSelectSection={onSelectSection}
                  />
                );

              case 'education':
                if (isCompany || !isSectionVisible('education')) return null;
                return (
                  <EducationSection
                    key={`education-${sectionResetNonces.education || 0}`}
                    profile={activeProfile}
                    theme={theme}
                    canEdit={effectiveSectionCanEdit}
                    isEditing={isEditing}
                    onUpdateField={handleFieldUpdate}
                    onSavePartial={handleSavePartial}
                    onSelectSection={onSelectSection}
                  />
                );

              case 'projects':
                if (!isSectionVisible('projects')) return null;
                return (
                  <PortfolioSection
                    key={`projects-${sectionResetNonces.projects || 0}`}
                    profile={activeProfile}
                    onSelectProject={onSelectProject}
                    theme={theme}
                    canEdit={effectiveSectionCanEdit}
                    isEditing={isEditing}
                    onUpdateField={handleFieldUpdate}
                    onSavePartial={handleSavePartial}
                    onSelectSection={onSelectSection}
                  />
                );

              case 'certifications':
                if (isCompany || !isSectionVisible('certifications')) return null;
                return (
                  <CertificationsSection
                    key={`certifications-${sectionResetNonces.certifications || 0}`}
                    profile={activeProfile}
                    theme={theme}
                    canEdit={effectiveSectionCanEdit}
                    isEditing={isEditing}
                    onUpdateField={handleFieldUpdate}
                    onSavePartial={handleSavePartial}
                    onSelectSection={onSelectSection}
                  />
                );

              case 'languages':
                if (isCompany || !isSectionVisible('languages')) return null;
                return (
                  <LanguagesSection
                    key={`languages-${sectionResetNonces.languages || 0}`}
                    profile={activeProfile}
                    theme={theme}
                    canEdit={effectiveSectionCanEdit}
                    isEditing={isEditing}
                    onUpdateField={handleFieldUpdate}
                    onSavePartial={handleSavePartial}
                    onSelectSection={onSelectSection}
                  />
                );

              case 'featured':
                if (isCompany || !isSectionVisible('featured')) return null;
                return (
                  <FeaturedSection
                    key="featured"
                    profile={activeProfile}
                    theme={theme}
                    canEdit={effectiveSectionCanEdit}
                    isEditing={isEditing}
                    onUpdateField={handleFieldUpdate}
                    onSavePartial={handleSavePartial}
                    onSelectSection={onSelectSection}
                  />
                );

              case 'volunteer':
              case 'volunteerExperiences':
                if (isCompany || (!isSectionVisible('volunteer') && !isSectionVisible('volunteerExperiences'))) return null;
                return (
                  <VolunteerSection
                    key="volunteer"
                    profile={activeProfile}
                    theme={theme}
                    canEdit={effectiveSectionCanEdit}
                    isEditing={isEditing}
                    onUpdateField={handleFieldUpdate}
                    onSavePartial={handleSavePartial}
                    onSelectSection={onSelectSection}
                  />
                );

              case 'recommendations':
                if (isCompany || !isSectionVisible('recommendations')) return null;
                return (
                  <RecommendationsSection
                    key={`recommendations-${sectionResetNonces.recommendations || 0}`}
                    profile={activeProfile}
                    theme={theme}
                    canEdit={effectiveSectionCanEdit}
                    isEditing={isEditing}
                    onUpdateField={handleFieldUpdate}
                    onSavePartial={handleSavePartial}
                    onSelectSection={onSelectSection}
                  />
                );

              case 'honorsAwards':
              case 'honors':
                if (isCompany || (!isSectionVisible('honorsAwards') && !isSectionVisible('honors'))) return null;
                return (
                  <HonorsAwardsSection
                    key="honorsAwards"
                    profile={activeProfile}
                    theme={theme}
                    canEdit={effectiveSectionCanEdit}
                    isEditing={isEditing}
                    onUpdateField={handleFieldUpdate}
                    onSavePartial={handleSavePartial}
                    onSelectSection={onSelectSection}
                  />
                );

              case 'publications':
                if (isCompany || !isSectionVisible('publications')) return null;
                return (
                  <PublicationsSection
                    key="publications"
                    profile={activeProfile}
                    theme={theme}
                    canEdit={effectiveSectionCanEdit}
                    isEditing={isEditing}
                    onUpdateField={handleFieldUpdate}
                    onSavePartial={handleSavePartial}
                    onSelectSection={onSelectSection}
                  />
                );

              case 'patents':
                if (isCompany || !isSectionVisible('patents')) return null;
                return (
                  <PatentsSection
                    key="patents"
                    profile={activeProfile}
                    theme={theme}
                    canEdit={effectiveSectionCanEdit}
                    isEditing={isEditing}
                    onUpdateField={handleFieldUpdate}
                    onSavePartial={handleSavePartial}
                    onSelectSection={onSelectSection}
                  />
                );

              case 'courses':
                if (isCompany || !isSectionVisible('courses')) return null;
                return (
                  <CoursesSection
                    key="courses"
                    profile={activeProfile}
                    theme={theme}
                    canEdit={effectiveSectionCanEdit}
                    isEditing={isEditing}
                    onUpdateField={handleFieldUpdate}
                    onSavePartial={handleSavePartial}
                    onSelectSection={onSelectSection}
                  />
                );

              case 'testScores':
                if (isCompany || !isSectionVisible('testScores')) return null;
                return (
                  <TestScoresSection
                    key="testScores"
                    profile={activeProfile}
                    theme={theme}
                    canEdit={effectiveSectionCanEdit}
                    isEditing={isEditing}
                    onUpdateField={handleFieldUpdate}
                    onSavePartial={handleSavePartial}
                    onSelectSection={onSelectSection}
                  />
                );

              case 'organizations':
                if (isCompany || !isSectionVisible('organizations')) return null;
                return (
                  <OrganizationsSection
                    key="organizations"
                    profile={activeProfile}
                    theme={theme}
                    canEdit={effectiveSectionCanEdit}
                    isEditing={isEditing}
                    onUpdateField={handleFieldUpdate}
                    onSavePartial={handleSavePartial}
                    onSelectSection={onSelectSection}
                  />
                );

              case 'interests':
                if (isCompany || !isSectionVisible('interests')) return null;
                return (
                  <InterestsSection
                    key="interests"
                    profile={activeProfile}
                    theme={theme}
                    canEdit={effectiveSectionCanEdit}
                    isEditing={isEditing}
                    onUpdateField={handleFieldUpdate}
                    onSavePartial={handleSavePartial}
                    onSelectSection={onSelectSection}
                  />
                );

              case 'socialLinks':
              case 'socials':
                if (!isSectionVisible('socialLinks') && !isSectionVisible('socials')) return null;
                return (
                  <SocialLinksSection
                    key={`socials-${sectionResetNonces.socialLinks || 0}`}
                    profile={activeProfile}
                    canEdit={effectiveSectionCanEdit}
                    isEditing={isEditing}
                    onUpdateField={handleFieldUpdate}
                    onSavePartial={handleSavePartial}
                    onSelectSection={onSelectSection}
                  />
                );

              case 'virtualCard':
              case 'virtual-card':
                if (!isSectionVisible('virtualCard') && !isSectionVisible('virtual-card')) return null;
                return (
                  <div key="virtual-card" id="virtual-card-section" className={`scroll-mt-16 ${isMobilePreview ? 'px-4' : 'px-4 @md:px-6 @2xl:px-8'} py-5 ${theme.cardBg} border-t ${theme.divider} transition-colors`}>
                    <div className="flex items-center justify-between mb-4">
                      <h2 className={`text-sm font-bold tracking-tight ${theme.textPrimary}`}>
                        Virtual Card Preview
                      </h2>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full ${theme.badgeBg} ${theme.badgeText} font-bold font-mono`}>
                        Digital Identity
                      </span>
                    </div>

                    <NFCCardPreview
                      profile={activeProfile}
                      onViewCompany={onViewCompany}
                      onOpenShare={onOpenShare}
                      onOpenQRModal={onOpenQRModal}
                      isDark={isDark}
                      theme={theme}
                    />
                  </div>
                );

              case 'resume':
              case 'cv':
                if (!isEditing && (!activeProfile.resumeUrl || !isSectionVisible('resume'))) return null;
                return (
                  <div key="resume" id="section-resume" className={`${isMobilePreview ? 'px-4' : 'px-4 @md:px-6 @2xl:px-8'} py-5 ${theme.cardBg} border-t ${theme.divider} transition-colors`}>
                    {isEditing ? (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2">
                          <FileText className={`w-4 h-4 ${theme.accentText}`} />
                          <h2 className={`text-sm font-bold tracking-tight ${theme.textPrimary}`}>
                            CV / Resume
                          </h2>
                        </div>
                        <ResumeSectionCard
                          key={`resume-${sectionResetNonces.resume || 0}`}
                          profile={activeProfile}
                          onUpdateField={handleFieldUpdate}
                          onShowToast={onShowToast}
                        />
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className={`w-10 h-10 rounded-xl border ${theme.cardBorder} ${theme.subCardBg} flex items-center justify-center shrink-0`}>
                            <FileText className={`w-4 h-4 ${theme.accentText}`} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <h2 className={`text-sm font-bold tracking-tight ${theme.textPrimary}`}>
                              CV / Resume
                            </h2>
                            <p className={`text-xs break-all leading-snug ${theme.textSecondary}`}>
                              {activeProfile.resumeFileName || 'Attached document'}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={onOpenResumeModal}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${theme.btnPrimary} transition-colors shrink-0 cursor-pointer`}
                        >
                          View PDF
                        </button>
                      </div>
                    )}
                  </div>
                );

              case 'backgrounds':
              case 'themes':
              case 'background-themes':
                if (!isEditing) return null;
                return (
                  <div
                    key="backgrounds"
                    className={`${isMobilePreview ? 'px-4' : 'px-4 @md:px-6 @2xl:px-8'} py-5 ${theme.cardBg} border-t ${theme.divider} transition-colors`}
                  >
                    <BackgroundSelectorCard
                      profile={activeProfile}
                      theme={theme}
                      expandTrigger={bgExpandTrigger}
                      onUpdateFields={(patch) => {
                        Object.entries(patch).forEach(([k, v]) =>
                          handleFieldUpdate(k as keyof ProfileData, v)
                        );
                      }}
                      onPreviewOccasionTheme={onPreviewBackgroundTheme}
                      onShowToast={onShowToast}
                    />
                  </div>
                );

              default: {
                if (sectionKey.startsWith('custom-field-')) {
                  const fieldId = sectionKey.replace('custom-field-', '');
                  const customField = (activeProfile.customFields || []).find((f) => f.id === fieldId || `custom-field-${f.id}` === sectionKey);
                  if (customField) {
                    if (!isSectionVisible(sectionKey) || (!effectiveSectionCanEdit && !isEditing && customField.visible === false)) return null;
                    const val = customField.value || (customField as any).content || '';
                    const title = customField.label || (customField as any).title || 'Custom Field';
                    const isLink = customField.type === 'link' || val.startsWith('http://') || val.startsWith('https://');
                    const isEmail = customField.type === 'email' || (val.includes('@') && !val.includes(' '));
                    const isPhone = customField.type === 'phone';

                    return (
                      <div
                        key={sectionKey}
                        onClick={() => effectiveSectionCanEdit && onSelectSection?.('customFields', customField.id)}
                        className={`relative group/cf ${isMobilePreview ? 'px-4' : 'px-4 @md:px-6 @2xl:px-8'} py-5 ${theme.cardBg} border-t ${theme.divider} transition-colors space-y-2.5 ${effectiveSectionCanEdit && onSelectSection ? 'cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-900/60' : ''
                          }`}
                      >
                        {effectiveSectionCanEdit && onSelectSection && (
                          <div className="absolute top-4 right-6 opacity-0 group-hover/cf:opacity-100 transition-opacity">
                            <span className="bg-black text-white dark:bg-white dark:text-black text-[10px] font-semibold px-2 py-0.5 rounded-full shadow flex items-center gap-1">
                              <Tag className="w-2.5 h-2.5" />
                              Edit Field
                            </span>
                          </div>
                        )}
                        <div className="flex items-center justify-between">
                          <h2 className={`text-sm font-bold tracking-tight ${theme.textPrimary} flex items-center gap-1.5`}>
                            <Tag className="w-3.5 h-3.5 text-zinc-700 dark:text-zinc-300" />
                            <span>{title}</span>
                          </h2>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full ${theme.badgeBg} ${theme.badgeText} font-mono font-semibold`}>
                            Custom Field
                          </span>
                        </div>
                        <div className={`text-xs @md:text-sm ${theme.textSecondary} whitespace-pre-line break-words leading-relaxed`}>
                          {isLink ? (
                            <a
                              href={val.startsWith('http://') || val.startsWith('https://') ? val : `https://${val}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => {
                                if (effectiveSectionCanEdit && onSelectSection) {
                                  e.preventDefault();
                                  onSelectSection('customFields', customField.id);
                                }
                              }}
                              className={`inline-flex items-center gap-1 font-semibold hover:underline break-all ${theme.accentText}`}
                            >
                              <span>{val}</span>
                            </a>
                          ) : isEmail ? (
                            <a
                              href={`mailto:${val.replace(/^mailto:/, '')}`}
                              onClick={(e) => {
                                if (effectiveSectionCanEdit && onSelectSection) {
                                  e.preventDefault();
                                  onSelectSection('customFields', customField.id);
                                }
                              }}
                              className={`inline-flex items-center gap-1 font-semibold hover:underline break-all ${theme.accentText}`}
                            >
                              <span>{val}</span>
                            </a>
                          ) : isPhone ? (
                            <a
                              href={`tel:${val.replace(/[^0-9+]/g, '')}`}
                              onClick={(e) => {
                                if (effectiveSectionCanEdit && onSelectSection) {
                                  e.preventDefault();
                                  onSelectSection('customFields', customField.id);
                                }
                              }}
                              className={`inline-flex items-center gap-1 font-semibold hover:underline ${theme.accentText}`}
                            >
                              <span>{val}</span>
                            </a>
                          ) : (
                            val
                          )}
                        </div>
                      </div>
                    );
                  }
                }

                const dynamicSection = (activeProfile.dynamicSections || []).find((s) => s.key === sectionKey || s.id === sectionKey);
                if (dynamicSection) {
                  if (!isEditing && (!isSectionVisible(sectionKey) || (!effectiveSectionCanEdit && dynamicSection.visible === false))) return null;
                  return (
                    <div key={dynamicSection.id || dynamicSection.key} className={`${isMobilePreview ? 'px-4' : 'px-4 @md:px-6 @2xl:px-8'} py-5 ${theme.cardBg} border-t ${theme.divider} transition-colors`}>
                      {isEditing ? (
                        <div className="space-y-3">
                          <input
                            type="text"
                            value={dynamicSection.title || ''}
                            onChange={(e) => {
                              const next = (activeProfile.dynamicSections || []).map((s) =>
                                s.id === dynamicSection.id ? { ...s, title: e.target.value } : s
                              );
                              setDynamicSections(next);
                              handleFieldUpdate('dynamicSections', next);
                            }}
                            placeholder="Section title"
                            className={`w-full px-3 py-2 text-xs font-semibold rounded-xl border ${theme.cardBorder} ${theme.subCardBg} ${theme.textPrimary} outline-none`}
                          />
                          <textarea
                            rows={2}
                            value={typeof dynamicSection.data === 'string' ? dynamicSection.data : ''}
                            onChange={(e) => {
                              const next = (activeProfile.dynamicSections || []).map((s) =>
                                s.id === dynamicSection.id ? { ...s, data: e.target.value } : s
                              );
                              setDynamicSections(next);
                              handleFieldUpdate('dynamicSections', next);
                            }}
                            placeholder="Section description or summary"
                            className={`w-full px-3 py-2 text-xs rounded-xl border ${theme.cardBorder} ${theme.subCardBg} ${theme.textPrimary} outline-none resize-none`}
                          />
                          {(dynamicSection.customFields || []).map((field, fIdx) => (
                            <div
                              key={field.id || fIdx}
                              className={`flex items-center gap-2 p-2 rounded-xl border ${theme.cardBorder} ${theme.subCardBg}`}
                            >
                              <input
                                type="text"
                                value={field.label}
                                onChange={(e) => {
                                  const next = (activeProfile.dynamicSections || []).map((s) => {
                                    if (s.id !== dynamicSection.id) return s;
                                    const cfs = [...(s.customFields || [])];
                                    cfs[fIdx] = { ...cfs[fIdx], label: e.target.value };
                                    return { ...s, customFields: cfs };
                                  });
                                  setDynamicSections(next);
                                  handleFieldUpdate('dynamicSections', next);
                                }}
                                placeholder="Label"
                                className={`w-1/3 px-2 py-1 text-xs rounded-lg border ${theme.cardBorder} ${theme.cardBg} ${theme.textPrimary} outline-none`}
                              />
                              <input
                                type="text"
                                value={field.value}
                                onChange={(e) => {
                                  const next = (activeProfile.dynamicSections || []).map((s) => {
                                    if (s.id !== dynamicSection.id) return s;
                                    const cfs = [...(s.customFields || [])];
                                    cfs[fIdx] = { ...cfs[fIdx], value: e.target.value };
                                    return { ...s, customFields: cfs };
                                  });
                                  setDynamicSections(next);
                                  handleFieldUpdate('dynamicSections', next);
                                }}
                                placeholder="Value"
                                className={`flex-1 px-2 py-1 text-xs rounded-lg border ${theme.cardBorder} ${theme.cardBg} ${theme.textPrimary} outline-none`}
                              />
                              <button
                                type="button"
                                aria-label="Remove detail"
                                onClick={() => {
                                  const next = (activeProfile.dynamicSections || []).map((s) => {
                                    if (s.id !== dynamicSection.id) return s;
                                    return {
                                      ...s,
                                      customFields: (s.customFields || []).filter((_, i) => i !== fIdx),
                                    };
                                  });
                                  setDynamicSections(next);
                                  handleFieldUpdate('dynamicSections', next);
                                }}
                                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                          <button
                            type="button"
                            onClick={() => {
                              const next = (activeProfile.dynamicSections || []).map((s) => {
                                if (s.id !== dynamicSection.id) return s;
                                return {
                                  ...s,
                                  customFields: [
                                    ...(s.customFields || []),
                                    {
                                      id: `dcf-${Date.now()}`,
                                      label: 'Detail',
                                      value: '',
                                      type: 'text' as const,
                                      visible: true,
                                    },
                                  ],
                                };
                              });
                              setDynamicSections(next);
                              handleFieldUpdate('dynamicSections', next);
                            }}
                            className={`w-full py-2 px-3 rounded-xl border border-dashed ${theme.cardBorder} text-xs font-semibold ${theme.textPrimary} flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-80`}
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Detail</span>
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between mb-4">
                            <h2 className={`text-sm font-bold tracking-tight ${theme.textPrimary}`}>
                              {dynamicSection.title}
                            </h2>
                          </div>
                          {dynamicSection.data && (
                            <p className={`text-sm ${theme.textSecondary} mb-3 break-words`}>{dynamicSection.data}</p>
                          )}
                          {dynamicSection.customFields && dynamicSection.customFields.length > 0 && (
                            <div className={`grid grid-cols-1 ${isMobilePreview ? '' : '@md:grid-cols-2'} gap-3`}>
                              {dynamicSection.customFields.map((field) => (
                                <div key={field.id} className={`p-3 rounded-lg border min-w-0 ${theme.divider} ${theme.subCardBg}`}>
                                  <div className={`text-xs font-medium ${theme.textSecondary}`}>{field.label}</div>
                                  <div className={`text-sm font-semibold break-words ${theme.textPrimary}`}>{field.value}</div>
                                </div>
                              ))}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                }
                return null;
              }
            }
          };

          const extraAliases: Record<string, string[]> = {
            personalDetails: ['about', 'personal'],
            contactInfo: ['contact'],
            projects: ['portfolio'],
            socialLinks: ['socials'],
            certifications: ['certificates'],
            customFields: ['custom-fields', 'enhanceProfile'],
            teamMembers: ['team'],
            companyInfo: ['company'],
            virtualCard: ['virtual-card', 'nfc', 'nfcCard'],
            volunteer: ['volunteerExperiences'],
            honorsAwards: ['honors', 'awards'],
            backgrounds: ['themes', 'background-themes'],
          };

          const renderableItems = effectiveOrder
            .map((sectionKey) => {
              const content = renderSectionContent(sectionKey);
              if (!content) return null;
              const canonicalKey = normalizeSectionKey(sectionKey);
              const dynSec = (activeProfile.dynamicSections || []).find(
                (s) => s.key === sectionKey || s.id === sectionKey || s.key === canonicalKey
              );
              return { sectionKey, canonicalKey, dynSec, content };
            })
            .filter(
              (
                item
              ): item is {
                sectionKey: string;
                canonicalKey: string;
                dynSec: DynamicSection | undefined;
                content: React.ReactElement;
              } => Boolean(item)
            );

          if (isEditing) {
            const renderableKeys = renderableItems.map((item) => item.sectionKey);
            const hiddenCount = renderableItems.filter(
              (item) => item.canonicalKey !== 'backgrounds' && !isOwnerVisibleSetting(item.sectionKey)
            ).length;

            return (
              <div className={`flex flex-col min-w-0 border-t ${theme.divider}`}>
                {hiddenCount > 0 && (
                  <div className={`px-4 @md:px-6 @2xl:px-8 py-2 flex items-center justify-between border-b ${theme.divider} ${theme.subCardBg}`}>
                    <span className={`text-[11px] font-medium ${theme.textMuted}`}>
                      {hiddenCount} hidden {hiddenCount === 1 ? 'section' : 'sections'}
                    </span>
                    <button
                      type="button"
                      onClick={handleRestoreAllHidden}
                      className={`text-[11px] font-semibold ${theme.accentText} inline-flex items-center gap-1 cursor-pointer hover:underline`}
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Show {hiddenCount} hidden</span>
                    </button>
                  </div>
                )}

                <Reorder.Group
                  axis="y"
                  values={renderableKeys}
                  onReorder={(newOrder) => {
                    const remaining = effectiveOrder.filter((k) => !renderableKeys.includes(k));
                    const merged = [...newOrder, ...remaining];
                    setSectionOrder(merged);
                    updateField('sectionOrder', merged);
                  }}
                  className={`flex flex-col min-w-0 divide-y ${theme.divider}`}
                >
                  {renderableItems.map((item, idx) => {
                    const label =
                      item.dynSec?.title ||
                      INLINE_SECTION_LABELS[item.canonicalKey] ||
                      item.sectionKey;
                    const visibleFlag = isOwnerVisibleSetting(item.sectionKey);
                    const aliases = extraAliases[item.canonicalKey] || [];
                    const canDelete = item.canonicalKey !== 'virtualCard' && item.canonicalKey !== 'backgrounds';
                    const isCollapsed = Boolean(collapsedSections[item.sectionKey] ?? collapsedSections[item.canonicalKey]);

                    return (
                      <InlineEditableSectionWrapper
                        key={item.sectionKey}
                        reorderValue={item.sectionKey}
                        sectionKey={item.sectionKey}
                        canonicalKey={item.canonicalKey}
                        aliases={aliases}
                        label={label}
                        index={idx}
                        total={renderableItems.length}
                        isVisible={visibleFlag}
                        isCollapsed={isCollapsed}
                        theme={theme}
                        canDelete={canDelete}
                        isDynamicSection={Boolean(item.dynSec)}
                        onMoveUp={() => handleMoveOrderedSection(idx, 'up', renderableKeys)}
                        onMoveDown={() => handleMoveOrderedSection(idx, 'down', renderableKeys)}
                        onToggleVisibility={() => {
                          if (item.dynSec) {
                            const nextDyn = (activeProfile.dynamicSections || []).map((s) =>
                              s.id === item.dynSec!.id ? { ...s, visible: !visibleFlag } : s
                            );
                            setDynamicSections(nextDyn);
                            handleFieldUpdate('dynamicSections', nextDyn);
                          } else {
                            handleToggleSectionVisibility(item.sectionKey);
                          }
                        }}
                        onToggleCollapse={() =>
                          setCollapsedSections((prev) => ({
                            ...prev,
                            [item.sectionKey]: !isCollapsed,
                            [item.canonicalKey]: !isCollapsed,
                          }))
                        }
                        onConfirmDelete={
                          canDelete ? () => handleConfirmSectionDelete(item.sectionKey) : undefined
                        }
                      >
                        {item.content}
                      </InlineEditableSectionWrapper>
                    );
                  })}
                </Reorder.Group>

                {/* Inline Add Custom Section */}
                <div className={`${isMobilePreview ? 'px-4' : 'px-4 @md:px-6 @2xl:px-8'} py-4 ${theme.cardBg} border-t ${theme.divider}`}>
                  {isAddingCustomSection ? (
                    <div className={`rounded-2xl border ${theme.cardBorder} ${theme.subCardBg} p-3.5 space-y-2.5`}>
                      <div className={`flex items-center gap-2 text-xs font-bold ${theme.textPrimary}`}>
                        <Layers className="w-4 h-4" />
                        <span>New Custom Section</span>
                      </div>
                      <div className="flex flex-col @md:flex-row items-stretch @md:items-center gap-2">
                        <input
                          type="text"
                          value={newSectionTitle}
                          onChange={(e) => setNewSectionTitle(e.target.value)}
                          placeholder="e.g., Speaking Engagements, Open Source..."
                          className={`flex-1 px-3 py-2 text-xs rounded-xl border ${theme.cardBorder} ${theme.cardBg} ${theme.textPrimary} outline-none`}
                        />
                        <div className="flex items-center gap-2 justify-end">
                          <button
                            type="button"
                            onClick={() => setIsAddingCustomSection(false)}
                            className={`px-3 py-2 rounded-xl border ${theme.cardBorder} text-xs font-semibold ${theme.textSecondary} cursor-pointer`}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={handleAddDynamicSection}
                            disabled={!newSectionTitle.trim()}
                            className={`px-3 py-2 rounded-xl ${theme.btnPrimary} text-xs font-bold cursor-pointer disabled:opacity-40`}
                          >
                            Create
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsAddingCustomSection(true)}
                      className={`w-full py-2.5 px-4 rounded-2xl border border-dashed ${theme.cardBorder} ${theme.subCardBg} text-xs font-semibold ${theme.textPrimary} flex items-center justify-center gap-2 transition-colors cursor-pointer hover:opacity-85`}
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Custom Section</span>
                    </button>
                  )}
                </div>
              </div>
            );
          }

          const handleToggleSectionEye = (rawKey: string, canonicalKey: string) => {
            if (rawKey.startsWith('custom-field-')) {
              const fieldId = rawKey.replace('custom-field-', '');
              const cfList = activeProfile.customFields || [];
              const target = cfList.find((f) => f.id === fieldId || `custom-field-${f.id}` === rawKey);
              if (target) {
                const nextFields = cfList.map((f) =>
                  f.id === target.id ? { ...f, visible: f.visible === false ? true : false } : f
                );
                void handleSavePartial({ customFields: nextFields });
                return;
              }
            }

            const dynTarget = (activeProfile.dynamicSections || []).find(
              (s) => s.key === rawKey || s.id === rawKey || s.key === canonicalKey
            );
            if (dynTarget) {
              const nextDynamic = (activeProfile.dynamicSections || []).map((s) =>
                s.id === dynTarget.id ? { ...s, visible: s.visible === false ? true : false } : s
              );
              setDynamicSections(nextDynamic);
              void handleSavePartial({ dynamicSections: nextDynamic });
              return;
            }

            const currentlyVisible = isCanonicalSectionVisible(visibility, sharing, canonicalKey);
            const { nextVisibility, nextSharingPatch } = toggleCanonicalSectionVisibility(
              { ...visibility, [canonicalKey]: currentlyVisible, [rawKey]: currentlyVisible },
              canonicalKey
            );
            void handleSavePartial({
              sectionVisibility: nextVisibility,
              sharingSettings: {
                ...sharing,
                ...nextSharingPatch
              }
            });
          };

          const SECTION_DISPLAY_LABELS: Record<string, string> = {
            personalDetails: 'About',
            contactInfo: 'Contact',
            customFields: 'Custom Fields',
            skills: 'Skills',
            services: 'Services',
            projects: 'Portfolio',
            experience: 'Experience',
            education: 'Education',
            certifications: 'Certifications',
            volunteer: 'Volunteer',
            honorsAwards: 'Honors & Awards',
            publications: 'Publications',
            patents: 'Patents',
            courses: 'Courses',
            testScores: 'Test Scores',
            organizations: 'Organizations',
            languages: 'Languages',
            recommendations: 'Recommendations',
            interests: 'Interests',
            featured: 'Featured',
            socialLinks: 'Social Links',
            virtualCard: 'Virtual Card',
            resume: 'Resume',
            companyInfo: 'Company',
            teamMembers: 'Team'
          };

          return (
            <div className={`flex flex-col min-w-0 border-t ${theme.divider} divide-y ${theme.divider}`}>
              {renderableItems.map((item) => {
                const aliases = extraAliases[item.canonicalKey] || [];
                const primaryAlias = aliases[0] || (item.sectionKey !== item.canonicalKey ? item.canonicalKey : undefined);
                const isCustomFieldSection = item.sectionKey.startsWith('custom-field-');
                const matchedDynamic = (activeProfile.dynamicSections || []).find(
                  (d) => d.id === item.sectionKey || d.id === item.canonicalKey
                );
                const isSectionCurrentlyVisible = isCustomFieldSection
                  ? (() => {
                      const fieldId = item.sectionKey.replace('custom-field-', '');
                      const cf = (activeProfile.customFields || []).find(
                        (f) => f.id === fieldId || `custom-field-${f.id}` === item.sectionKey
                      );
                      return (cf ? cf.visible !== false : true) && visibility[item.sectionKey] !== false;
                    })()
                  : matchedDynamic
                    ? matchedDynamic.visible !== false && isCanonicalSectionVisible(visibility, sharing, item.canonicalKey)
                    : isCanonicalSectionVisible(visibility, sharing, item.canonicalKey);
                const sectionFriendlyLabel =
                  matchedDynamic?.title || SECTION_DISPLAY_LABELS[item.canonicalKey] || item.canonicalKey;
                const showVisibilityEye = effectiveSectionCanEdit && !isEditing && item.canonicalKey !== 'backgrounds';

                return (
                  <div
                    key={item.sectionKey}
                    id={`section-${item.canonicalKey}`}
                    data-section={item.canonicalKey}
                    className={`scroll-mt-16 relative ${
                      showVisibilityEye && !isSectionCurrentlyVisible
                        ? 'opacity-65 bg-amber-500/[0.03]'
                        : ''
                    }`}
                  >
                    {primaryAlias && primaryAlias !== item.canonicalKey && (
                      <div id={`section-${primaryAlias}`} className="absolute -top-16" />
                    )}
                    {item.sectionKey !== item.canonicalKey && (
                      <div id={`section-${item.sectionKey}`} className="absolute -top-16" />
                    )}
                    {showVisibilityEye && (
                      <div
                        className={`flex items-center justify-between gap-2 px-4 @md:px-6 @2xl:px-8 pt-2.5 pb-0.5 ${theme.cardBg}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className={`text-[10px] font-mono uppercase tracking-wider ${theme.textMuted}`}>
                          {sectionFriendlyLabel}
                        </span>
                        <VisibilityEyeButton
                          visible={isSectionCurrentlyVisible}
                          label={`${sectionFriendlyLabel} section`}
                          onToggle={() => handleToggleSectionEye(item.sectionKey, item.canonicalKey)}
                        />
                      </div>
                    )}
                    {item.content}
                  </div>
                );
              })}
            </div>
          );
        })()}

        {/* ========================================================================= */}
        {/* 13. FOOTER: ONLY "Powered by Avtive"                                     */}
        {/* ========================================================================= */}
        <div className={`py-5 px-6 text-center ${theme.cardBg} border-t ${theme.divider} transition-colors`}>
          <div className={`flex items-center justify-center gap-1 text-xs ${theme.textSecondary}`}>
            <span>Powered by</span>
            <a
              href="https://www.avtive.app"
              target="_blank"
              rel="noopener noreferrer"
              className={`font-bold ${theme.accentText} hover:underline transition-colors`}
            >
              Avtive
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
