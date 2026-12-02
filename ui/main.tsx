import React from "react";
import ReactDOM from "react-dom/client";
import { AppRoot } from "@dynatrace/strato-components/core";
import { ToastContainer } from "@dynatrace/strato-components/notifications";
import { BrowserRouter } from "react-router-dom";
import { App } from "./app/App";
import { I18nProvider } from "./app/i18n/I18n";
import { ScanProvider } from "./app/state/ScanContext";

const root = ReactDOM.createRoot(document.getElementById("root")!);
root.render(
  <AppRoot>
    <I18nProvider>
      <BrowserRouter basename="ui">
        <ScanProvider>
          <App />
          <ToastContainer />
        </ScanProvider>
      </BrowserRouter>
    </I18nProvider>
  </AppRoot>
);
