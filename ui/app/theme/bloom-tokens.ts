/**
 * Tokens BLOOM — ADR-005.
 *
 * O Strato é a fonte da verdade do tema: o app OBSERVA, nunca define.
 * Nenhum token do Strato é redefinido; os tokens BLOOM vivem no namespace
 * `--bloom-*` e se aplicam só a superfícies do BLOOM.
 */

import { getTheme } from '@dynatrace-sdk/user-preferences';
import { useEffect, useState } from 'react';

export type BloomMode = 'light' | 'dark';

export interface BloomTokens {
  bg: string;
  surface: string;
  surfaceRaised: string;
  primary: string;
  primarySoft: string;
  success: string;
  warning: string;
  critical: string;
  text: string;
  textMuted: string;
  border: string;
}

const LIGHT: BloomTokens = {
  bg: '#FAFAF8',
  surface: '#FFFFFF',
  surfaceRaised: '#FFFFFF',
  primary: '#7C5CFC',
  primarySoft: '#C7B8FF',
  success: '#35C97B',
  warning: '#F4B942',
  critical: '#EF6B73',
  text: '#16181D',
  textMuted: '#5E6470',
  border: '#E6E3DD',
};

const DARK: BloomTokens = {
  bg: '#0D1117',
  surface: '#161B22',
  surfaceRaised: '#1C222B',
  primary: '#9B87FF',
  primarySoft: '#5546A8',
  success: '#45E39A',
  warning: '#F6C85F',
  critical: '#FF7B86',
  text: '#F5F7FA',
  textMuted: '#AAB2BF',
  border: '#30363D',
};

/** Escala base 4pt. */
export const SPACE = [4, 8, 12, 16, 24, 32, 48, 64] as const;
export const RADIUS = { sm: 4, md: 8, lg: 12, xl: 18, full: 9999 } as const;

export type Tone = 'critical' | 'warning' | 'success' | 'brand' | 'muted';

/**
 * Badges tonais do design system: fundo tingido + texto escuro no light.
 * No dark o texto escuro perde contraste, então usamos o token claro sobre
 * fundo tingido mais forte — contraste AA nos dois modos (S-09).
 */
export function badgeTone(
  tone: Tone,
  t: BloomTokens,
  mode: BloomMode,
): { bg: string; fg: string } {
  const light: Record<Tone, { bg: string; fg: string }> = {
    critical: { bg: 'rgba(239,107,115,.14)', fg: '#C33F48' },
    warning: { bg: 'rgba(244,185,66,.16)', fg: '#9A6E08' },
    success: { bg: 'rgba(53,201,123,.13)', fg: '#1E8E55' },
    brand: { bg: 'rgba(124,92,252,.12)', fg: '#5B3FE0' },
    muted: { bg: 'rgba(94,100,112,.10)', fg: '#5E6470' },
  };
  const dark: Record<Tone, { bg: string; fg: string }> = {
    critical: { bg: 'rgba(255,123,134,.16)', fg: t.critical },
    warning: { bg: 'rgba(246,200,95,.16)', fg: t.warning },
    success: { bg: 'rgba(69,227,154,.15)', fg: t.success },
    brand: { bg: 'rgba(155,135,255,.16)', fg: t.primary },
    muted: { bg: 'rgba(170,178,191,.12)', fg: t.textMuted },
  };
  return mode === 'dark' ? dark[tone] : light[tone];
}

export function severityTone(
  severity: 'critical' | 'high' | 'medium' | 'low',
): Tone {
  if (severity === 'critical' || severity === 'high') return 'critical';
  if (severity === 'medium') return 'warning';
  return 'muted';
}

/** Severidade nunca é comunicada só por cor — sempre acompanha rótulo (S-09). */
export function severityColor(
  severity: 'critical' | 'high' | 'medium' | 'low',
  t: BloomTokens,
): string {
  switch (severity) {
    case 'critical':
      return t.critical;
    case 'high':
      return t.critical;
    case 'medium':
      return t.warning;
    default:
      return t.textMuted;
  }
}

function resolve(theme: string): BloomMode {
  if (theme === 'dark') return 'dark';
  if (theme === 'light') return 'light';
  // 'auto' segue o sistema.
  return typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

export function useBloomTheme(): { mode: BloomMode; tokens: BloomTokens } {
  const [mode, setMode] = useState<BloomMode>(() => resolve(getTheme()));

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const sync = () => setMode(resolve(getTheme()));
    media?.addEventListener('change', sync);
    return () => media?.removeEventListener('change', sync);
  }, []);

  return { mode, tokens: mode === 'dark' ? DARK : LIGHT };
}

/** No dark, elevar a superfície em vez de somar sombra. */
export function elevation(level: 'flat' | 'card' | 'overlay', mode: BloomMode): string {
  if (mode === 'dark') return 'none';
  if (level === 'card') return '0 1px 2px rgba(0,0,0,0.05)';
  if (level === 'overlay') return '0 8px 24px rgba(0,0,0,0.14)';
  return 'none';
}

export function surfaceFor(
  level: 'flat' | 'card' | 'overlay',
  t: BloomTokens,
  mode: BloomMode,
): string {
  if (level === 'overlay') return t.surfaceRaised;
  return mode === 'dark' && level === 'card' ? t.surface : t.surface;
}
