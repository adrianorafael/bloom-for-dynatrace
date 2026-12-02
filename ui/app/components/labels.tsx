/** Rótulos com cor semântica do Strato. Severidade nunca só por cor: sempre texto. */

import { Chip, HealthIndicator } from '@dynatrace/strato-components/content';
import React from 'react';
import { useT } from '../i18n/I18n';
import type { DetectorHealth, FindingStatus, Severity } from '../state/types';

const SEVERITY_COLOR: Record<Severity, 'critical' | 'warning' | 'neutral'> = {
  critical: 'critical',
  high: 'critical',
  medium: 'warning',
  low: 'neutral',
};

export const SeverityChip = ({ severity }: { severity: Severity }) => {
  const { t } = useT();
  return (
    <Chip color={SEVERITY_COLOR[severity]} size="condensed" variant={severity === 'critical' ? 'emphasized' : undefined}>
      {t(`severity.${severity}`)}
    </Chip>
  );
};

export const StatusChip = ({ status }: { status: FindingStatus }) => {
  const { t } = useT();
  return (
    <Chip color={status === 'NEW' ? 'primary' : 'neutral'} size="condensed">
      {t(`status.${status}`)}
    </Chip>
  );
};

const HEALTH_STATUS: Record<DetectorHealth, 'ideal' | 'warning' | 'critical' | 'neutral'> = {
  OK: 'ideal',
  PARTIAL: 'warning',
  NO_DATA: 'neutral',
  ERROR: 'critical',
};

export const DetectorHealthLabel = ({ health, label }: { health: DetectorHealth; label: string }) => {
  const { t } = useT();
  return (
    <HealthIndicator status={HEALTH_STATUS[health]}>
      <HealthIndicator.Label>
        {label} · {t(`health.${health}`)}
      </HealthIndicator.Label>
    </HealthIndicator>
  );
};
