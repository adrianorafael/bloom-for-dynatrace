/**
 * Barra de filtros — do "Interface kit" do design system.
 * Input com ícone de busca (padding 11/14, borda 1px, raio 8) e focus state
 * com anel roxo `0 0 0 3px rgba(124,92,252,.16)`.
 */

import { Flex } from '@dynatrace/strato-components/layouts';
import { Text } from '@dynatrace/strato-components/typography';
import React, { useState } from 'react';
import { RADIUS, badgeTone, useBloomTheme } from '../theme/bloom-tokens';
import { SearchIcon } from './icons';

export type SeverityFilter = 'all' | 'critical' | 'high' | 'medium' | 'low';

export interface FilterState {
  query: string;
  severity: SeverityFilter;
  onlyNew: boolean;
}

interface Props {
  value: FilterState;
  onChange: (next: FilterState) => void;
  counts: { total: number; visible: number; new: number };
}

const SEVERITIES: Array<{ key: SeverityFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'critical', label: 'Critical' },
  { key: 'high', label: 'High' },
  { key: 'medium', label: 'Medium' },
  { key: 'low', label: 'Low' },
];

export const FilterBar = ({ value, onChange, counts }: Props) => {
  const { tokens, mode } = useBloomTheme();
  const [focused, setFocused] = useState(false);

  return (
    <Flex
      alignItems="center"
      gap={12}
      flexWrap="wrap"
      style={{ marginBottom: 16, minWidth: 0 }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '10px 14px',
          border: `1px solid ${focused ? tokens.primary : tokens.border}`,
          borderRadius: RADIUS.md,
          background: tokens.surface,
          boxShadow: focused ? `0 0 0 3px ${tokens.primary}29` : 'none',
          transition: 'border-color 150ms ease, box-shadow 150ms ease',
          flex: '1 1 260px',
          minWidth: 0,
          maxWidth: 420,
        }}
      >
        <SearchIcon size={16} color={tokens.textMuted} />
        <input
          value={value.query}
          onChange={(e) => onChange({ ...value, query: e.target.value })}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="Filter by entity, title or detector…"
          aria-label="Filter opportunities"
          style={{
            border: 'none',
            outline: 'none',
            background: 'transparent',
            color: tokens.text,
            font: '400 14px/1 Roboto',
            width: '100%',
            minWidth: 0,
          }}
        />
        {value.query && (
          <button
            type="button"
            onClick={() => onChange({ ...value, query: '' })}
            aria-label="Clear filter"
            style={{
              border: 'none',
              background: 'transparent',
              color: tokens.textMuted,
              cursor: 'pointer',
              font: '400 16px/1 Roboto',
              padding: 0,
            }}
          >
            ×
          </button>
        )}
      </div>

      <Flex alignItems="center" gap={4} flexWrap="wrap" role="group" aria-label="Severity">
        {SEVERITIES.map((s) => {
          const active = value.severity === s.key;
          const tone =
            s.key === 'critical' || s.key === 'high'
              ? 'critical'
              : s.key === 'medium'
                ? 'warning'
                : s.key === 'low'
                  ? 'muted'
                  : 'brand';
          const badge = badgeTone(tone, tokens, mode);
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => onChange({ ...value, severity: s.key })}
              aria-pressed={active}
              style={{
                font: '500 12px/1 Roboto',
                padding: '8px 12px',
                borderRadius: RADIUS.md,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                background: active ? badge.bg : 'transparent',
                color: active ? badge.fg : tokens.textMuted,
                border: `1px solid ${active ? 'transparent' : tokens.border}`,
              }}
            >
              {s.label}
            </button>
          );
        })}
      </Flex>

      {/* Toggle do design system: 38×22, botão 16×16. */}
      <button
        type="button"
        onClick={() => onChange({ ...value, onlyNew: !value.onlyNew })}
        role="switch"
        aria-checked={value.onlyNew}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 9,
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          padding: 0,
        }}
      >
        <span
          style={{
            width: 38,
            height: 22,
            borderRadius: RADIUS.full,
            background: value.onlyNew ? tokens.primary : mode === 'dark' ? '#2A313B' : '#E6E3DD',
            position: 'relative',
            transition: 'background 180ms ease',
            flexShrink: 0,
          }}
        >
          <span
            style={{
              position: 'absolute',
              top: 3,
              left: value.onlyNew ? 19 : 3,
              width: 16,
              height: 16,
              borderRadius: RADIUS.full,
              background: '#fff',
              transition: 'left 180ms cubic-bezier(.22,1,.36,1)',
            }}
          />
        </span>
        <Text style={{ color: tokens.text, font: '400 13.5px/1 Roboto', whiteSpace: 'nowrap' }}>
          New only ({counts.new})
        </Text>
      </button>

      <span style={{ flex: 1 }} />

      <Text
        style={{
          color: tokens.textMuted,
          fontSize: 12,
          fontVariantNumeric: 'tabular-nums',
          whiteSpace: 'nowrap',
        }}
      >
        {counts.visible === counts.total
          ? `${counts.total} opportunities`
          : `${counts.visible} of ${counts.total}`}
      </Text>
    </Flex>
  );
};
