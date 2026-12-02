/**
 * Idioma: segue a preferência do usuário no Dynatrace (`getLanguage()`),
 * com fallback para inglês. pt-* → pt-BR; qualquer outro → en.
 */

import { getLanguage, getRegionalFormat } from '@dynatrace-sdk/user-preferences';
import React, { useCallback } from 'react';
import { IntlProvider, useIntl } from 'react-intl';
import { en, ptBR, type MessageId } from './messages';

/**
 * O idioma da plataforma pode não oferecer português; o formato regional
 * (ex.: pt-BR) é a segunda fonte. Qualquer outro caso → inglês.
 */
function resolveLocale(): 'pt-BR' | 'en' {
  const isPt = (v?: string) => (v ?? '').toLowerCase().startsWith('pt');
  try {
    if (isPt(getLanguage()) || isPt(getRegionalFormat())) return 'pt-BR';
  } catch {
    // Fora da plataforma (testes, preview) não há preferência.
  }
  return 'en';
}

export const I18nProvider = ({ children }: { children: React.ReactNode }) => {
  const locale = resolveLocale();
  return (
    <IntlProvider
      locale={locale}
      defaultLocale="en"
      messages={(locale === 'pt-BR' ? ptBR : en)}
    >
      {children}
    </IntlProvider>
  );
};

type Values = Record<string, string | number | React.ReactNode>;

/** `t('id', {n: 2})` — tipado pelas chaves do catálogo. */
export function useT() {
  const intl = useIntl();
  const t = useCallback(
    (id: MessageId, values?: Values) =>
      intl.formatMessage({ id }, values as Record<string, string | number>),
    [intl],
  );
  return { t, intl };
}

/** "há 14 h" / "14 hours ago" — relativo, na localidade do usuário. */
export function useTimeAgo() {
  const { intl } = useT();
  return useCallback(
    (iso: string) => {
      const diffSec = (new Date(iso).getTime() - Date.now()) / 1000;
      const abs = Math.abs(diffSec);
      if (abs < 3600)
        return intl.formatRelativeTime(Math.round(diffSec / 60) || -1, 'minute', { numeric: 'auto' });
      if (abs < 86400) return intl.formatRelativeTime(Math.round(diffSec / 3600), 'hour');
      return intl.formatRelativeTime(Math.round(diffSec / 86400), 'day');
    },
    [intl],
  );
}

/** Duração em horas → "3 d" / "14 h" / "25 min". */
export function useAge() {
  const { intl } = useT();
  return useCallback(
    (hours: number) => {
      if (hours >= 48)
        return intl.formatNumber(Math.round(hours / 24), { style: 'unit', unit: 'day', unitDisplay: 'short' });
      if (hours >= 1)
        return intl.formatNumber(Math.round(hours), { style: 'unit', unit: 'hour', unitDisplay: 'short' });
      return intl.formatNumber(Math.max(1, Math.round(hours * 60)), {
        style: 'unit',
        unit: 'minute',
        unitDisplay: 'short',
      });
    },
    [intl],
  );
}
