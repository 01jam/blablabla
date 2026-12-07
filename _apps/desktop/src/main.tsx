import "@mantine/core/styles.css";
import "@mantine/notifications/styles.css";
import { FONT_FAMILY } from "@csuite/canvas";
import { createTheme, MantineProvider } from "@mantine/core";
import { Notifications } from "@mantine/notifications";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

// Il menu del clic destro del webview è spento ovunque, campi compresi, finché non ci sono i menu nostri.
document.addEventListener("contextmenu", (event) => event.preventDefault());

const theme = createTheme({ fontFamily: FONT_FAMILY, headings: { fontFamily: FONT_FAMILY } });

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <MantineProvider theme={theme} defaultColorScheme="auto">
      <Notifications />
      <App />
    </MantineProvider>
  </React.StrictMode>,
);
