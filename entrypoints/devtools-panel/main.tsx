import React from "react";
import ReactDOM from "react-dom/client";
import { CSPDevToolsPanel } from "./app";
import "@/assets/tailwind.css";

ReactDOM.createRoot(document.getElementById("app")!).render(
  <React.StrictMode>
    <CSPDevToolsPanel />
  </React.StrictMode>,
);