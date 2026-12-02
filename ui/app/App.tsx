/**
 * Shell do BLOOM.
 *
 * - `PageLayout` (o `Page` antigo está deprecado no .d.ts instalado).
 * - `AppHeader` é a navegação INTERNA do app (o .d.ts o descreve como
 *   "persistent responsive header with app navigation"), não o chrome da
 *   plataforma — por isso substitui o link "Score history" solto no canto
 *   (Nielsen #3 e #6: onde estou / para onde posso ir, sempre visível).
 *   O ícone do header vem do registro do app (app.icon).
 * - O detalhe do achado é um painel lateral do layout, não uma rota.
 *
 * Os slots do AppHeader são detectados com `react-is`; ele precisa ser da
 * mesma major do React (18), senão a navegação some sem erro.
 */

import { AppHeader, PageLayout } from '@dynatrace/strato-components/layouts';
import React, { useEffect } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { FindingDetails } from './components/FindingDetails';
import { useT } from './i18n/I18n';
import { History } from './pages/History';
import { TodayPage } from './pages/TodayPage';
import { useScan } from './state/ScanContext';

export const App = () => {
  const { t } = useT();
  const { pathname } = useLocation();
  const { selected, select } = useScan();

  // O painel pertence à lista que o abriu: trocar de tela fecha o detalhe.
  useEffect(() => select(null), [pathname, select]);

  return (
    <PageLayout>
      <PageLayout.Header>
        <AppHeader>
          <AppHeader.Navigation>
            <AppHeader.Logo as={Link} to="/" appName={t('app.name')} />
            <AppHeader.NavigationItem
              key="today"
              as={NavLink}
              to="/"
              isSelected={pathname === '/'}
            >
              {t('nav.today')}
            </AppHeader.NavigationItem>
            <AppHeader.NavigationItem key="history" as={NavLink} to="/historico" isSelected={pathname.startsWith('/historico')}>
              {t('nav.history')}
            </AppHeader.NavigationItem>
          </AppHeader.Navigation>
        </AppHeader>
      </PageLayout.Header>

      <PageLayout.Content>
        <Routes>
          <Route path="/" element={<TodayPage />} />
          {/* A visão por camada (0.6.x) virou faceta dos cenários. */}
          <Route path="/camadas/*" element={<Navigate to="/" replace />} />
          <Route path="/historico" element={<History />} />
          {/* Compatibilidade com o link antigo. */}
          <Route path="/history" element={<History />} />
        </Routes>
      </PageLayout.Content>

      <PageLayout.Details
        collapsed={!selected}
        onCollapsedChange={(c) => c && select(null)}
        defaultWidth="30%"
        minWidth={360}
      >
        {selected && <FindingDetails finding={selected} onClose={() => select(null)} />}
      </PageLayout.Details>
    </PageLayout>
  );
};
