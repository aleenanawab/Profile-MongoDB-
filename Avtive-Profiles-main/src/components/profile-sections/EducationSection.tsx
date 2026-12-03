'use client';

import React from 'react';
import { Plus, X, GraduationCap } from 'lucide-react';
import { ProfileData, EducationItem } from '@/types/profile';
import { ThemeConfig, getThemeConfig } from '@/components/ui/themeStyles';
import { FormLabel, FormInput, FormTextarea, SectionSaveBar } from '@/components/ui/formControls';
import { VisibilityEyeButton } from '@/components/ui/VisibilityEyeButton';

interface EducationSectionProps {
  profile: ProfileData;
  theme?: ThemeConfig;
  canEdit?: boolean;
  isEditing?: boolean;
  onUpdateField?: (field: keyof ProfileData, value: any) => void;
  onSavePartial?: (partialData: Partial<ProfileData>) => Promise<ProfileData>;
  onSelectSection?: (sectionKey: string, fieldKey?: string) => void;
}

export function EducationSection({
  profile,
  theme = getThemeConfig(profile.theme || 'editorial'),
  canEdit = false,
  isEditing = false,
  onUpdateField,
  onSavePartial,
  onSelectSection
}: EducationSectionProps) {
  const [educationDraft, setEducationDraft] = React.useState<EducationItem[]>(profile.education || []);
  const [snapshot, setSnapshot] = React.useState<EducationItem[]>(profile.education || []);
  const [saveStatus, setSaveStatus] = React.useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = React.useState<string | undefined>();

  const isDirty = JSON.stringify(educationDraft) !== JSON.stringify(snapshot);

  const lastProfileIdRef = React.useRef(profile.id);
  const wasEditingRef = React.useRef(isEditing);
  React.useEffect(() => {
    const isProfileSwitch = profile.id !== lastProfileIdRef.current;
    const exitedEdit = wasEditingRef.current && !isEditing;
    wasEditingRef.current = isEditing;

    if (isProfileSwitch || exitedEdit || !isEditing) {
      lastProfileIdRef.current = profile.id;
      const next = profile.education || [];
      if (isProfileSwitch || exitedEdit || JSON.stringify(next) !== JSON.stringify(snapshot)) {
        setEducationDraft(next);
        setSnapshot(next);
      }
      if (isProfileSwitch || exitedEdit) {
        setSaveStatus('idle');
        setErrorMessage(undefined);
      }
      return;
    }

    if (!isDirty) {
      const incoming = profile.education || [];
      if (JSON.stringify(incoming) !== JSON.stringify(snapshot)) {
        setEducationDraft(incoming);
        setSnapshot(incoming);
      }
    }
  }, [isEditing, profile.id, profile.education, isDirty, snapshot]);

  const handleSave = async () => {
    setSaveStatus('saving');
    setErrorMessage(undefined);
    try {
      const payload: Partial<ProfileData> = {
        education: educationDraft,
      };
      if (onSavePartial) {
        await onSavePartial(payload);
      }
      onUpdateField?.('education', educationDraft);
      setSnapshot(educationDraft);
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 2500);
    } catch (err: any) {
      setSaveStatus('error');
      setErrorMessage(err?.message || 'Failed to save education');
    }
  };

  const handleCancel = () => {
    setEducationDraft(snapshot);
    setSaveStatus('idle');
    setErrorMessage(undefined);
  };

  const visibleEducation = (isEditing || canEdit)
    ? educationDraft
    : educationDraft.filter((edu) => edu.visible !== false);
  const hasEducation = visibleEducation.length > 0;

  const handleToggleEducationVisibility = async (id: string) => {
    const next = educationDraft.map((item) =>
      item.id === id ? { ...item, visible: item.visible === false ? true : false } : item
    );
    setEducationDraft(next);
    setSnapshot(next);
    onUpdateField?.('education', next);
    if (onSavePartial) {
      try {
        await onSavePartial({ education: next });
      } catch (err) {
        console.error('Failed to persist education visibility:', err);
      }
    }
  };

  if (!hasEducation && !canEdit && !isEditing) {
    return null;
  }

  const handleAddEducation = () => {
    const newEdu: EducationItem = {
      id: `edu-${Date.now()}`,
      degree: '',
      institution: '',
      period: '',
      description: ''
    };
    const next = [newEdu, ...educationDraft];
    setEducationDraft(next);
    onUpdateField?.('education', next);
  };

  const handleUpdateItem = (id: string, updates: Partial<EducationItem>) => {
    const next = educationDraft.map((edu) => (edu.id === id ? { ...edu, ...updates } : edu));
    setEducationDraft(next);
    onUpdateField?.('education', next);
  };

  const handleRemoveItem = (id: string) => {
    const next = educationDraft.filter((edu) => edu.id !== id);
    setEducationDraft(next);
    onUpdateField?.('education', next);
  };

  return (
    <section
      onClick={() => canEdit && !isEditing && onSelectSection?.('education')}
      className={`px-4 @md:px-6 @2xl:px-8 py-5 space-y-3.5 text-left ${theme.cardBg} border-b ${theme.divider} transition-colors ${canEdit && !isEditing ? 'cursor-pointer hover:bg-accent/5 transition-all' : ''
        }`}
    >
      <div className="flex items-center justify-between">
        <h2 className={`text-sm font-bold tracking-tight ${theme.textPrimary}`}>
          Education
        </h2>
        {isEditing ? (
          <button
            type="button"
            onClick={handleAddEducation}
            className={`flex items-center gap-1 text-[11px] font-bold ${theme.accentText} hover:underline cursor-pointer`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Education</span>
          </button>
        ) : (
          canEdit && onSelectSection && (
            <span className="text-[10px] text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded font-medium">
              Click to edit
            </span>
          )
        )}
      </div>

      {hasEducation ? (
        <div className="space-y-3">
          {visibleEducation.map((edu) => {
            const isItemVisible = edu.visible !== false;
            return (
            <div
              key={edu.id}
              className={`p-4 rounded-2xl border space-y-2.5 shadow-2xs relative ${
                !isItemVisible
                  ? 'border-dashed border-amber-500/45 bg-amber-500/[0.04] opacity-70'
                  : `${theme.cardBg} ${theme.cardBorder}`
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              {isEditing ? (
                /* Editable Education Card */
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 grid grid-cols-1 @md:grid-cols-2 gap-2.5">
                      <div>
                        <FormLabel required>School / University</FormLabel>
                        <FormInput
                          value={edu.institution || (edu as any).school || ''}
                          onChange={(val) => handleUpdateItem(edu.id, { institution: val, school: val })}
                          placeholder="e.g. Stanford University"
                        />
                      </div>
                      <div>
                        <FormLabel required>Degree / Program</FormLabel>
                        <FormInput
                          value={edu.degree || ''}
                          onChange={(val) => handleUpdateItem(edu.id, { degree: val })}
                          placeholder="e.g. Bachelor of Science"
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(edu.id)}
                      className="text-rose-500 hover:text-rose-700 p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer shrink-0 mt-6"
                      title="Remove education"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 @md:grid-cols-2 gap-2.5">
                    <div>
                      <FormLabel>Field of Study</FormLabel>
                      <FormInput
                        value={edu.fieldOfStudy || ''}
                        onChange={(val) => handleUpdateItem(edu.id, { fieldOfStudy: val })}
                        placeholder="e.g. Computer Science & AI"
                      />
                    </div>
                    <div>
                      <FormLabel>Grade / GPA</FormLabel>
                      <FormInput
                        value={edu.grade || ''}
                        onChange={(val) => handleUpdateItem(edu.id, { grade: val })}
                        placeholder="e.g. 3.9 / 4.0 or First Class"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 @md:grid-cols-2 gap-2.5">
                    <div>
                      <FormLabel>Start Year</FormLabel>
                      <FormInput
                        value={edu.startYear || ''}
                        onChange={(val) => {
                          const start = val;
                          const end = edu.endYear || '';
                          const derivedPeriod = start ? (end ? `${start} - ${end}` : start) : end;
                          handleUpdateItem(edu.id, { startYear: val, period: derivedPeriod || edu.period });
                        }}
                        placeholder="e.g. 2019"
                      />
                    </div>
                    <div>
                      <FormLabel>End Year (or Expected)</FormLabel>
                      <FormInput
                        value={edu.endYear || ''}
                        onChange={(val) => {
                          const start = edu.startYear || '';
                          const end = val;
                          const derivedPeriod = start ? (end ? `${start} - ${end}` : start) : end;
                          handleUpdateItem(edu.id, { endYear: val, period: derivedPeriod || edu.period });
                        }}
                        placeholder="e.g. 2023"
                      />
                    </div>
                  </div>

                  <div>
                    <FormLabel>Activities & Societies</FormLabel>
                    <FormInput
                      value={edu.activities || ''}
                      onChange={(val) => handleUpdateItem(edu.id, { activities: val })}
                      placeholder="e.g. Robotics Club, Student Council"
                    />
                  </div>

                  <div>
                    <FormLabel>Description / Notes</FormLabel>
                    <FormTextarea
                      rows={2}
                      value={edu.description || ''}
                      onChange={(val) => handleUpdateItem(edu.id, { description: val })}
                      placeholder="Thesis, awards, honors, or key courses..."
                    />
                  </div>
                </div>
              ) : (
                /* View Education Card */
                <>
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div className="min-w-0 flex-1">
                      <h3 className={`text-sm font-bold break-words ${theme.textPrimary}`}>
                        {edu.institution || (edu as any).school}
                      </h3>
                      <p className={`text-xs font-semibold break-words ${theme.accentText} mt-0.5`}>
                        {[edu.degree, edu.fieldOfStudy].filter(Boolean).join(', ')}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {(edu.period || edu.year || edu.startYear || edu.endYear) && (
                        <span className={`text-[10px] font-medium px-2 py-0.5 rounded-md ${theme.badgeBg} ${theme.badgeText} border ${theme.cardBorder} shrink-0 font-mono`}>
                          {edu.period || `${edu.startYear || ''} - ${edu.endYear || ''}` || edu.year}
                        </span>
                      )}
                      {canEdit && !isEditing && (
                        <VisibilityEyeButton
                          visible={isItemVisible}
                          label={edu.institution || (edu as any).school || 'education'}
                          onToggle={() => handleToggleEducationVisibility(edu.id)}
                        />
                      )}
                    </div>
                  </div>

                  {edu.grade && (
                    <p className={`text-[11px] ${theme.textSecondary} font-medium break-words`}>
                      Grade: {edu.grade}
                    </p>
                  )}

                  {edu.activities && (
                    <p className={`text-[11px] ${theme.textSecondary} italic break-words`}>
                      Activities: {edu.activities}
                    </p>
                  )}

                  {edu.description && (
                    <p className={`text-xs ${theme.textSecondary} leading-relaxed whitespace-pre-line break-words pt-1`}>
                      {edu.description}
                    </p>
                  )}
                </>
              )}
            </div>
            );
          })}
        </div>
      ) : (
        <div className={`p-4 rounded-2xl ${theme.cardBg} border ${theme.cardBorder} text-center space-y-2`}>
          <p className={`text-xs ${theme.textMuted}`}>
            No education details added yet.
          </p>
          {isEditing && (
            <button
              type="button"
              onClick={handleAddEducation}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-dashed ${theme.cardBorder} text-xs font-bold ${theme.accentText} hover:opacity-80 cursor-pointer`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add your first education</span>
            </button>
          )}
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
          saveLabel="Save Education"
          cancelLabel="Cancel"
          className="pt-1"
        />
      )}
    </section>
  );
}
