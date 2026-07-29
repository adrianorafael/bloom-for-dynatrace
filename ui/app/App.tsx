import { Page } from "@dynatrace/strato-components/layouts";
import React from "react";
import { Route, Routes } from "react-router-dom";
import { Dashboard } from "./pages/Dashboard";
import { History } from "./pages/History";

/**
 * O app é SÓ a área de conteúdo (Regra 1.3.6 do spec).
 * Navegação, header de plataforma e alternância de tema são do Dynatrace —
 * por isso não há Page.Header próprio aqui. As abas Dashboard/History são
 * navegação interna do conteúdo, não da plataforma.
 */
export const App = () => {
  return (
    <Page>
      <Page.Main>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/history" element={<History />} />
        </Routes>
      </Page.Main>
    </Page>
  );
};
