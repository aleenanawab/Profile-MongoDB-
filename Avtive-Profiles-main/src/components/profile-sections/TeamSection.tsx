'use client';

import React from 'react';
import { ArrowRight, Users, Plus, X } from 'lucide-react';
import { ProfileData, TeamMemberItem } from '@/types/profile';
import { ThemeConfig, getThemeConfig } from '@/components/ui/themeStyles';
import { FormLabel, FormInput, SectionSaveBar } from '@/components/ui/formControls';
import { DEFAULT_AVATAR } from '@/lib/defaultImages';

import { TeamLanyardRail } from '@/components/ui/team-lanyard-rail';

interface TeamSectionProps {
  profile: ProfileData;
  onSelectTeamMember?: (member: TeamMemberItem) => void;
  theme?: ThemeConfig;
  canEdit?: boolean;
  isEditing?: boolean;
  onUpdateField?: (field: keyof ProfileData, value: any) => void;
  onSavePartial?: (partialData: Partial<ProfileData>) => Promise<ProfileData>;
  onSelectSection?: (sectionId: string) => void;
}

export function TeamSection({
  profile,
  onSelectTeamMember,
  theme = getThemeConfig(profile.theme || 'editorial'),
  canEdit,
  isEditing = false,
  onUpdateField,
  onSavePartial,
  onSelectSection
}: TeamSectionProps) {
  const [teamDraft, setTeamDraft] = React.useState<TeamMemberItem[]>(profile.teamMembers || []);
  const [snapshot, setSnapshot] = React.useState<TeamMemberItem[]>(profile.teamMembers || []);
  const [saveStatus, setSaveStatus] = React.useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = React.useState<string | undefined>();

  const isDirty = JSON.stringify(teamDraft) !== JSON.stringify(snapshot);

  const lastProfileIdRef = React.useRef(profile.id);
  const wasEditingRef = React.useRef(isEditing);
  React.useEffect(() => {
    const isProfileSwitch = profile.id !== lastProfileIdRef.current;
    const exitedEdit = wasEditingRef.current && !isEditing;
    wasEditingRef.current = isEditing;

    if (isProfileSwitch || exitedEdit || !isEditing) {
      lastProfileIdRef.current = profile.id;
      const next = profile.teamMembers || [];
      if (isProfileSwitch || exitedEdit || JSON.stringify(next) !== JSON.stringify(snapshot)) {
        setTeamDraft(next);
        setSnapshot(next);
      }
      if (isProfileSwitch || exitedEdit) {
        setSaveStatus('idle');
        setErrorMessage(undefined);
      }
      return;
    }

    if (!isDirty) {
      const incoming = profile.teamMembers || [];
      if (JSON.stringify(incoming) !== JSON.stringify(snapshot)) {
        setTeamDraft(incoming);
        setSnapshot(incoming);
      }
    }
  }, [isEditing, profile.id, profile.teamMembers, isDirty, snapshot]);

  const handleSave = async () => {
    setSaveStatus('saving');
    setErrorMessage(undefined);
    try {
      const payload: Partial<ProfileData> = {
        teamMembers: teamDraft,
      };
      if (onSavePartial) {
        await onSavePartial(payload);
      }
      onUpdateField?.('teamMembers', teamDraft);
      setSnapshot(teamDraft);
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 2500);
    } catch (err: any) {
      setSaveStatus('error');
      setErrorMessage(err?.message || 'Failed to save team members');
    }
  };

  const handleCancel = () => {
    setTeamDraft(snapshot);
    setSaveStatus('idle');
    setErrorMessage(undefined);
  };

  const hasMembers = teamDraft.length > 0;

  if (!hasMembers && !canEdit && !isEditing) {
    return null;
  }

  const handleAddMember = () => {
    const newMember: TeamMemberItem = {
      id: `member-${Date.now()}`,
      name: 'Team Member',
      role: 'Role / Title',
      department: 'Department',
      avatar: DEFAULT_AVATAR,
      bio: '',
      email: '',
      status: 'ACTIVE'
    };
    const next = [newMember, ...teamDraft];
    setTeamDraft(next);
    onUpdateField?.('teamMembers', next);
  };

  const handleUpdateMember = (id: string, updates: Partial<TeamMemberItem>) => {
    const next = teamDraft.map((m) => (m.id === id ? { ...m, ...updates } : m));
    setTeamDraft(next);
    onUpdateField?.('teamMembers', next);
  };

  const handleRemoveMember = (id: string) => {
    const next = teamDraft.filter((m) => m.id !== id);
    setTeamDraft(next);
    onUpdateField?.('teamMembers', next);
  };

  return (
    <section
      id="team"
      onClick={() => canEdit && !isEditing && onSelectSection?.('teamMembers')}
      className={`px-4 @md:px-6 @2xl:px-8 py-5 space-y-4 text-left ${theme.cardBg} border-b ${theme.divider} transition-colors ${canEdit && !isEditing && onSelectSection ? 'cursor-pointer hover:bg-accent/5' : ''
        }`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className={`w-4 h-4 ${theme.accentText}`} />
          <h2 className={`text-sm font-bold tracking-tight ${theme.textPrimary}`}>
            Our Team
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-[11px] ${theme.textMuted} font-semibold font-mono`}>
            {teamDraft.length} {teamDraft.length === 1 ? 'Member' : 'Members'}
          </span>
          {isEditing ? (
            <button
              type="button"
              onClick={handleAddMember}
              className={`flex items-center gap-1 text-[11px] font-bold ${theme.accentText} hover:underline cursor-pointer`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Member</span>
            </button>
          ) : (
            canEdit && (
              <button
                type="button"
                onClick={() => onSelectSection?.('teamMembers')}
                className="px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-[11px] font-bold border border-zinc-200 dark:border-zinc-800 cursor-pointer flex items-center gap-1 transition-colors"
              >
                <span>+ Add Member</span>
              </button>
            )
          )}
        </div>
      </div>

      {hasMembers ? (
        <>
          {!isEditing && (
            <div className="mb-2 -mx-2 @md:-mx-4">
              <TeamLanyardRail
                members={teamDraft}
                theme={theme}
                companyName={profile.company || profile.name}
                onSelectTeamMember={onSelectTeamMember}
              />
            </div>
          )}

          <div className="grid grid-cols-1 @md:grid-cols-2 gap-3">
            {teamDraft.map((member) => {
              const isLinked = Boolean(member.profileId);
              const isPending = member.status === 'PENDING';

              return (
                <div
                  key={member.id}
                  className={`min-w-0 p-3.5 @md:p-4 rounded-2xl ${theme.cardBg} border ${theme.cardBorder} shadow-2xs`}
                  onClick={(e) => e.stopPropagation()}
                >
                  {isEditing ? (
                    /* Editable Team Member Card */
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 space-y-2">
                          <div className="grid grid-cols-1 @md:grid-cols-2 gap-2.5">
                            <div>
                              <FormLabel required>Full Name</FormLabel>
                              <FormInput
                                value={member.name || ''}
                                onChange={(val) => handleUpdateMember(member.id, { name: val })}
                                placeholder="e.g. Alex Morgan"
                              />
                            </div>
                            <div>
                              <FormLabel>Role / Job Title</FormLabel>
                              <FormInput
                                value={member.role || ''}
                                onChange={(val) => handleUpdateMember(member.id, { role: val })}
                                placeholder="e.g. Chief Technology Officer"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 @md:grid-cols-2 gap-2.5">
                            <div>
                              <FormLabel>Department</FormLabel>
                              <FormInput
                                value={member.department || ''}
                                onChange={(val) => handleUpdateMember(member.id, { department: val })}
                                placeholder="e.g. Product Engineering"
                              />
                            </div>
                            <div>
                              <FormLabel>Email</FormLabel>
                              <FormInput
                                type="email"
                                value={member.email || ''}
                                onChange={(val) => handleUpdateMember(member.id, { email: val })}
                                placeholder="e.g. alex@company.com"
                              />
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(member.id)}
                          className="text-rose-500 hover:text-rose-700 p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer shrink-0 mt-6"
                          title="Remove member"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* View Team Member Card */
                    <div
                      onClick={() => {
                        if (onSelectTeamMember) {
                          onSelectTeamMember(member);
                        } else if (member.profileId) {
                          window.location.href = `/profile/${encodeURIComponent(member.profileId)}`;
                        }
                      }}
                      className={`flex items-center justify-between gap-2 ${isLinked || onSelectTeamMember ? 'cursor-pointer' : ''
                        }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="relative shrink-0">
                          <img
                            src={(member.avatar && member.avatar.trim()) || DEFAULT_AVATAR}
                            alt={member.name || 'Team Member'}
                            onError={(e) => {
                              if (!e.currentTarget.dataset.fallbackApplied) {
                                e.currentTarget.dataset.fallbackApplied = '1';
                                e.currentTarget.src = DEFAULT_AVATAR;
                              }
                            }}
                            className={`w-11 h-11 @md:w-12 @md:h-12 rounded-full object-cover border-2 ${theme.cardBorder} shadow-xs bg-slate-100 dark:bg-zinc-800`}
                          />
                          {isPending && (
                            <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-amber-500 border-2 border-white dark:border-zinc-900" title="Pending invite" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className={`text-xs font-bold ${theme.textPrimary} group-hover:${theme.accentText} transition-colors break-words`}>
                              {member.name}
                            </h4>
                            {isPending && (
                              <span className="text-[9px] font-semibold px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                                Pending
                              </span>
                            )}
                          </div>
                          <p className={`text-[11px] font-medium ${theme.accentText} break-words mt-0.5`}>
                            {member.role || 'Team Member'}
                          </p>
                          {member.department && (
                            <p className={`text-[10px] ${theme.textSecondary} break-words`}>
                              {member.department}
                            </p>
                          )}
                        </div>
                      </div>

                      {isLinked && (
                        <div className={`text-xs font-bold ${theme.textPrimary} shrink-0 ml-2 group-hover:translate-x-1 transition-transform flex items-center gap-0.5`}>
                          <span className="hidden @md:inline text-[11px]">View Profile</span>
                          <ArrowRight className={`w-3.5 h-3.5 ${theme.accentText}`} />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="p-4 rounded-2xl border border-dashed border-slate-300 dark:border-white/10 flex flex-col items-center justify-center text-center gap-2">
          <p className={`text-xs ${theme.textSecondary}`}>
            No team members added yet. Showcase your staff and colleagues on your company profile.
          </p>
        </div>
      )}

      {isEditing && (
        <SectionSaveBar
          onSave={handleSave}
          onCancel={handleCancel}
          isSaving={saveStatus === 'saving'}
          isSaved={saveStatus === 'saved'}
          isDirty={isDirty}
          errorMessage={errorMessage}
          saveLabel="Save Team Members"
          cancelLabel="Cancel"
          className="pt-1"
        />
      )}
    </section>
  );
}
