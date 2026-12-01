'use client';

import React, { useState } from 'react';
import { Shield, ChevronDown, ChevronUp, Users, Globe, Lock } from 'lucide-react';
import { PrivacyTier, ProfileData } from '@/types/profile';
import { ThemeConfig } from '@/components/ui/themeStyles';
import { getFieldPrivacyTier } from '@/lib/sharing/presets';

interface AudiencePermissionsCardProps {
  profile: ProfileData;
  theme: ThemeConfig;
  onUpdateField: <K extends keyof ProfileData>(field: K, value: ProfileData[K]) => void;
}

const AUDIENCE_FIELDS: Array<{
  key: string;
  label: string;
  sharingKey?: 'email' | 'phone' | 'birthday' | 'pronouns' | 'resume';
}> = [
    { key: 'email', label: 'Email Address', sharingKey: 'email' },
    { key: 'phone', label: 'Phone / WhatsApp', sharingKey: 'phone' },
    { key: 'website', label: 'Website URL' },
    { key: 'location', label: 'Location' },
    { key: 'resume', label: 'CV / Resume PDF', sharingKey: 'resume' },
    { key: 'pronouns', label: 'Pronouns', sharingKey: 'pronouns' },
    { key: 'birthday', label: 'Birthday', sharingKey: 'birthday' },
  ];

export function AudiencePermissionsCard({
  profile,
  theme,
  onUpdateField,
}: AudiencePermissionsCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const handleChangeTier = (
    fieldKey: string,
    tier: PrivacyTier,
    sharingKey?: 'email' | 'phone' | 'birthday' | 'pronouns' | 'resume'
  ) => {
    const nextPrivacy: Record<string, PrivacyTier> = {
      ...(profile.fieldPrivacy || {}),
      [fieldKey]: tier,
    };
    onUpdateField('fieldPrivacy', nextPrivacy);

    if (sharingKey) {
      const currentSharing = { ...(profile.sharingSettings || {}) };
      if (tier === 'normal') {
        currentSharing[sharingKey] = true;
      } else if (tier === 'never_share') {
        currentSharing[sharingKey] = false;
      } else {
        // Explicit "Connections only" (`private`): keep section/field enabled for connections
        // while `fieldPrivacy` keeps it hidden in Public audience views.
        if (sharingKey === 'birthday' || sharingKey === 'pronouns') {
          currentSharing[sharingKey] = false;
        } else {
          currentSharing[sharingKey] = true;
        }
      }
      onUpdateField('sharingSettings', currentSharing);
    }
  };

  return (
    <section
      aria-label="Connection audience permissions"
      className={`rounded-2xl border ${theme.cardBorder} ${theme.subCardBg} overflow-hidden transition-colors`}
    >
      <button
        type="button"
        onClick={() => setIsExpanded((v) => !v)}
        aria-expanded={isExpanded}
        className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left cursor-pointer hover:opacity-90 transition-opacity"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Users className={`w-4 h-4 ${theme.accentText} shrink-0`} />
          <div className="min-w-0">
            <h3 className={`text-xs @md:text-sm font-semibold ${theme.textPrimary}`}>
              Connection &amp; Public Permissions
            </h3>
            <p className={`text-[11px] ${theme.textMuted} truncate`}>
              Control who sees contact and personal details
            </p>
          </div>
        </div>
        {isExpanded ? (
          <ChevronUp className={`w-4 h-4 ${theme.textMuted} shrink-0`} />
        ) : (
          <ChevronDown className={`w-4 h-4 ${theme.textMuted} shrink-0`} />
        )}
      </button>

      {isExpanded && (
        <div className={`px-3 @md:px-3.5 pb-3.5 pt-2.5 border-t ${theme.divider} space-y-2`}>
          {AUDIENCE_FIELDS.map((item) => {
            const currentTier = getFieldPrivacyTier(profile, item.key);
            return (
              <div
                key={item.key}
                className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border ${theme.cardBorder} ${theme.cardBg}`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {currentTier === 'never_share' ? (
                    <Lock className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                  ) : currentTier === 'private' ? (
                    <Shield className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  ) : (
                    <Globe className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  )}
                  <span className={`text-xs font-medium ${theme.textPrimary} truncate`}>
                    {item.label}
                  </span>
                </div>

                <select
                  value={currentTier}
                  onChange={(e) =>
                    handleChangeTier(item.key, e.target.value as PrivacyTier, item.sharingKey)
                  }
                  aria-label={`Audience permission for ${item.label}`}
                  className={`min-h-[32px] max-w-[138px] @md:max-w-none px-2 py-1 text-[11px] font-semibold rounded-lg border ${theme.cardBorder} ${theme.subCardBg} ${theme.textPrimary} cursor-pointer outline-none shrink-0`}
                >
                  <option value="normal">Everyone (Public)</option>
                  <option value="private">Connections Only</option>
                  <option value="never_share">Owner Only</option>
                </select>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
