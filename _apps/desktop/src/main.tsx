import "@mantine/core/styles.css";
import "@mantine/notifications/styles.css";
import { FONT_FAMILY } from "@csuite/canvas";
import { createTheme, MantineProvider } from "@mantine/core";
import { Notifications } from "@mantine/notifications";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

const theme = createTheme({ fontFamily: FONT_FAMILY, headings: { fontFamily: FONT_FAMILY } });

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <MantineProvider theme={theme} defaultColorScheme="auto">
      <Notifications />
      <App />
    </MantineProvider>
  </React.StrictMode>,
);
