'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Reorder, useDragControls } from 'framer-motion';
import {
  GripVertical,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Trash2,
  MoreHorizontal,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { ThemeConfig } from '@/components/ui/themeStyles';
import { useLongPressDrag } from '@/hooks/useLongPressDrag';

interface InlineEditableSectionWrapperProps {
  reorderValue: string;
  sectionKey: string;
  canonicalKey: string;
  aliases?: string[];
  label: string;
  index: number;
  total: number;
  isVisible: boolean;
  isCollapsed: boolean;
  theme: ThemeConfig;
  canDelete?: boolean;
  isDynamicSection?: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onToggleVisibility: () => void;
  onToggleCollapse: () => void;
  onConfirmDelete?: () => void;
  children: React.ReactNode;
}

export function InlineEditableSectionWrapper({
  reorderValue,
  sectionKey,
  canonicalKey,
  aliases = [],
  label,
  index,
  total,
  isVisible,
  isCollapsed,
  theme,
  canDelete = true,
  isDynamicSection = false,
  onMoveUp,
  onMoveDown,
  onToggleVisibility,
  onToggleCollapse,
  onConfirmDelete,
  children,
}: InlineEditableSectionWrapperProps) {
  const dragControls = useDragControls();
  const { isPressing, isArmed, dragHandleProps } = useLongPressDrag({
    dragControls,
    delayMs: 180,
    moveThreshold: 6,
  });

  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <Reorder.Item
      value={reorderValue}
      dragListener={false}
      dragControls={dragControls}
      id={`section-${canonicalKey}`}
      data-section={canonicalKey}
      data-testid={`inline-section-${canonicalKey}`}
      className={`scroll-mt-16 relative transition-opacity ${
        isArmed ? `ring-2 ring-zinc-900/20 dark:ring-white/25 ${theme.subCardBg}` : ''
      } ${!isVisible ? 'opacity-70' : ''}`}
    >
      {aliases
        .filter((a) => a && a !== canonicalKey && a !== sectionKey)
        .map((alias) => (
          <div key={alias} id={`section-${alias}`} className="absolute -top-16" />
        ))}
      {sectionKey !== canonicalKey && (
        <div id={`section-${sectionKey}`} className="absolute -top-16" />
      )}

      {/* Compact Inline Section Control Strip matching Profile Theme */}
      <div
        className={`flex items-center justify-between gap-2 px-4 @md:px-6 @2xl:px-8 py-2 border-b ${theme.divider} ${theme.subCardBg}`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            {...dragHandleProps}
            title={`Drag to reorder ${label}`}
            aria-label={`Reorder ${label}`}
            className={`p-1 rounded-lg cursor-grab active:cursor-grabbing touch-none transition-colors shrink-0 ${
              isArmed || isPressing
                ? `${theme.btnPrimary}`
                : `${theme.textMuted} hover:opacity-90`
            }`}
          >
            <GripVertical className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded={!isCollapsed}
            className={`flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider font-mono ${theme.textSecondary} cursor-pointer truncate`}
          >
            <span className="truncate">{label}</span>
            {isCollapsed ? (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5 shrink-0" />
            )}
          </button>

          {!isVisible && (
            <span
              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${theme.badgeBg} ${theme.badgeText} shrink-0`}
            >
              Hidden
            </span>
          )}
        </div>

        <div ref={menuRef} className="flex items-center gap-0.5 shrink-0 relative">
          <button
            type="button"
            onClick={onMoveUp}
            disabled={index === 0}
            aria-label={`Move ${label} up`}
            title="Move section up"
            className={`p-1.5 rounded-lg ${theme.textMuted} hover:opacity-100 disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed transition-opacity`}
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onMoveDown}
            disabled={index === total - 1}
            aria-label={`Move ${label} down`}
            title="Move section down"
            className={`p-1.5 rounded-lg ${theme.textMuted} hover:opacity-100 disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed transition-opacity`}
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleVisibility}
            aria-label={isVisible ? `Hide ${label}` : `Show ${label}`}
            title={isVisible ? 'Hide section' : 'Show section'}
            className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
              isVisible ? theme.textSecondary : 'text-rose-500'
            }`}
          >
            {isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          </button>

          {canDelete && onConfirmDelete && (
            <button
              type="button"
              onClick={() => setConfirmRemove((prev) => !prev)}
              aria-label={`Remove ${label} section`}
              title="Remove or clear section"
              className={`p-1.5 rounded-lg ${theme.textMuted} hover:text-rose-500 cursor-pointer transition-colors`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Section Actions Dropdown Menu */}
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={`${label} options`}
            aria-expanded={menuOpen}
            title="Section options"
            className={`p-1.5 rounded-lg ${theme.textMuted} hover:opacity-100 cursor-pointer transition-colors`}
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
          </button>

          {menuOpen && (
            <div
              className={`absolute right-0 top-full mt-1 z-30 min-w-[165px] rounded-xl border ${theme.cardBorder} ${theme.cardBg} shadow-xl py-1 text-xs`}
            >
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onMoveUp();
                }}
                disabled={index === 0}
                className={`w-full px-3 py-1.5 text-left ${theme.textPrimary} hover:opacity-80 disabled:opacity-35 cursor-pointer flex items-center gap-2`}
              >
                <ArrowUp className="w-3.5 h-3.5" />
                <span>Move up</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onMoveDown();
                }}
                disabled={index === total - 1}
                className={`w-full px-3 py-1.5 text-left ${theme.textPrimary} hover:opacity-80 disabled:opacity-35 cursor-pointer flex items-center gap-2`}
              >
                <ArrowDown className="w-3.5 h-3.5" />
                <span>Move down</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onToggleVisibility();
                }}
                className={`w-full px-3 py-1.5 text-left ${theme.textPrimary} hover:opacity-80 cursor-pointer flex items-center gap-2`}
              >
                {isVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{isVisible ? 'Hide section' : 'Show section'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onToggleCollapse();
                }}
                className={`w-full px-3 py-1.5 text-left ${theme.textPrimary} hover:opacity-80 cursor-pointer flex items-center gap-2`}
              >
                {isCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                <span>{isCollapsed ? 'Expand section' : 'Collapse section'}</span>
              </button>
              {canDelete && onConfirmDelete && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setConfirmRemove(true);
                  }}
                  className="w-full px-3 py-1.5 text-left text-rose-500 hover:bg-rose-500/10 cursor-pointer flex items-center gap-2"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isDynamicSection ? 'Delete section' : 'Clear & hide'}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Inline Remove Confirmation */}
      {confirmRemove && onConfirmDelete && (
        <div
          className={`mx-4 my-2 px-3 py-2 rounded-xl border ${theme.cardBorder} ${theme.subCardBg} flex items-center justify-between gap-2 text-xs`}
        >
          <span className={`${theme.textPrimary} font-medium`}>
            {isDynamicSection ? `Delete "${label}"?` : `Clear & hide ${label}?`}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmRemove(false)}
              className={`px-2.5 py-1 rounded-lg border ${theme.cardBorder} ${theme.textSecondary} font-semibold cursor-pointer`}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmRemove(false);
                onConfirmDelete();
              }}
              className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer"
            >
              Remove
            </button>
          </div>
        </div>
      )}

      {!isCollapsed && children}
    </Reorder.Item>
  );
}
