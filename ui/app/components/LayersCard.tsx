/**
 * Cartão "Camadas" — a espinha da interface (specs/ui-redesign-v2.md §6.1).
 * Persistente em `/` e `/camadas/:slug`: a cebola é o mapa e a seleção nela
 * é o "você está aqui". A lista é o controle acessível; a cebola, o espelho.
 * Gestalt: lista colada na cebola, mesma ordem, mesma contagem (proximidade).
 */

import { Chip } from '@dynatrace/strato-components/content';
import { Flex, Surface } from '@dynatrace/strato-components/layouts';
import { Heading, Link, Text } from '@dynatrace/strato-components/typography';
import Colors from '@dynatrace/strato-design-tokens/colors';
import { WarningIcon } from '@dynatrace/strato-icons';
import React, { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { useT } from '../i18n/I18n';
import type { LayerView } from '../state/selectors';
import { LAYER_SLUG, type LayerName } from '../state/types';
import { useBrandColor } from './BloomMark';
import { OnionMap } from './OnionMap';

interface Props {
  layers: LayerView[];
  selected: LayerName | null;
  totalOpen: number;
}

/** Linha de escopo — fora do componente para não remontar (e perder foco) a cada hover. */
const Row = ({
  to,
  current,
  layer,
  swatch,
  label,
  detail,
  right,
  hovered,
  setHovered,
}: {
  to: string;
  current: boolean;
  layer: LayerName | null;
  swatch: React.ReactNode;
  label: string;
  detail?: React.ReactNode;
  right: React.ReactNode;
  hovered: LayerName | null;
  setHovered: (l: LayerName | null) => void;
}) => (
  <Surface
    elevation="flat"
    selected={current}
    style={{
      padding: '8px 10px',
      minHeight: 40,
      boxSizing: 'border-box',
      outline: layer && hovered === layer && !current ? `2px solid ${Colors.Border.Primary.Accent}` : undefined,
    }}
    onMouseEnter={() => setHovered(layer)}
    onMouseLeave={() => setHovered(null)}
  >
    <Flex justifyContent="space-between" alignItems="flex-start" gap={8}>
      <Flex gap={8} alignItems="flex-start" style={{ minWidth: 0 }}>
        <span aria-hidden="true" style={{ marginTop: 3, flexShrink: 0 }}>
          {swatch}
        </span>
        <Flex flexDirection="column" gap={2} style={{ minWidth: 0 }}>
          <Link as={RouterLink} to={to} aria-current={current ? 'page' : undefined} style={{ fontWeight: current ? 600 : 500 }}>
            {label}
          </Link>
          {detail}
        </Flex>
      </Flex>
      <Flex flexDirection="column" alignItems="flex-end" gap={2} style={{ flexShrink: 0 }}>
        {right}
      </Flex>
    </Flex>
  </Surface>
);


export const LayersCard = ({ layers, selected, totalOpen }: Props) => {
  const { t } = useT();
  const brand = useBrandColor();
  const navigate = useNavigate();
  const [hovered, setHovered] = useState<LayerName | null>(null);
  const maxShare = Math.max(0, ...layers.map((l) => l.share));
  const go = (l: LayerName | null) => navigate(l ? `/camadas/${LAYER_SLUG[l]}` : '/');

  const titleOf = (l: LayerView) =>
    l.state === 'blind'
      ? t('layers.ring.title.blind', { layer: t(`layer.${l.layer}`) })
      : t('layers.ring.title', {
          layer: t(`layer.${l.layer}`),
          findings: t('layers.findings', { n: l.count }),
          share: Math.round(l.share * 100),
        });

  const swatch = (l: LayerView) => (
    <svg width={12} height={12}>
      <rect
        width={12}
        height={12}
        rx={3}
        fill={l.state === 'blind' ? Colors.Background.Surface.Default : l.share > 0 ? brand : Colors.Background.Container.Neutral.Emphasized}
        fillOpacity={l.share > 0 && l.state !== 'blind' ? 0.16 + 0.84 * (maxShare > 0 ? l.share / maxShare : 0) : 1}
        stroke={Colors.Border.Neutral.Accent}
        strokeDasharray={l.state === 'blind' || l.state === 'partial' ? '2 2' : undefined}
      />
    </svg>
  );

  return (
    <Surface elevation="flat" style={{ padding: 16, boxSizing: 'border-box' }}>
      <Heading level={2} style={{ margin: 0, fontSize: 16 }}>
        {t('layers.title')}
      </Heading>
      <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued }}>
        {t('layers.subtitle')}
      </Text>

      <div style={{ margin: '12px 0' }}>
        <OnionMap layers={layers} selected={selected} hovered={hovered} onHover={setHovered} onSelect={go} titleOf={titleOf} />
      </div>

      <nav aria-label={t('layers.nav.aria')}>
        <Flex flexDirection="column" gap={4}>
          <Row
            to="/"
            current={selected === null}
            layer={null}
            swatch={
              <svg width={12} height={12}>
                <circle cx={6} cy={6} r={5} fill="none" stroke={Colors.Border.Neutral.Accent} />
              </svg>
            }
            label={t('layers.all')}
            hovered={hovered}
            setHovered={setHovered}
            right={<Text textStyle="small">{t('layers.findings', { n: totalOpen })}</Text>}
          />
          {layers.map((l) => (
            <Row
              key={l.layer}
              to={`/camadas/${LAYER_SLUG[l.layer]}`}
              current={selected === l.layer}
              layer={l.layer}
              swatch={swatch(l)}
              label={`${l.position} ${t(`layer.${l.layer}`)}`}
              hovered={hovered}
              setHovered={setHovered}
              detail={
                l.state === 'partial' ? (
                  <Flex gap={4} alignItems="center">
                    <WarningIcon size="small" style={{ color: Colors.Text.Warning.Default }} />
                    <Text textStyle="small" style={{ color: Colors.Text.Warning.Default }}>
                      {t('layers.state.partial', { ok: l.healthy, total: l.total })}
                    </Text>
                  </Flex>
                ) : l.state === 'unknown' ? (
                  <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued }}>
                    {t('layers.state.unknown')}
                  </Text>
                ) : undefined
              }
              right={
                l.state === 'blind' ? (
                  <Chip color="neutral" size="condensed">
                    {t('layers.state.blind')}
                  </Chip>
                ) : (
                  <>
                    <Text textStyle="small">{t('layers.findings', { n: l.count })}</Text>
                    {l.criticals > 0 && (
                      <Chip color="critical" size="condensed" variant="emphasized">
                        {t('layers.criticals', { n: l.criticals })}
                      </Chip>
                    )}
                    {l.share > 0 && (
                      <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued }}>
                        {t('layers.share', { n: Math.round(l.share * 100) })}
                      </Text>
                    )}
                  </>
                )
              }
            />
          ))}
        </Flex>
      </nav>

      <Flex gap={8} alignItems="center" style={{ marginTop: 12 }}>
        <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued }}>
          {t('layers.legend.less')}
        </Text>
        <span
          aria-hidden="true"
          style={{
            flex: '0 0 72px',
            height: 8,
            borderRadius: 4,
            background: `linear-gradient(90deg, ${brand}29, ${brand})`,
          }}
        />
        <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued }}>
          {t('layers.legend.more')}
        </Text>
      </Flex>
      <Text textStyle="small" style={{ color: Colors.Text.Neutral.Subdued, display: 'block', marginTop: 4 }}>
        {t('layers.legend')}
      </Text>
    </Surface>
  );
};
