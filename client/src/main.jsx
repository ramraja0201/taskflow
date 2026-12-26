import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/variables.css";
import "./styles/global.css";
import "./styles/components.css";
import "./styles/layout.css";
import "./styles/workspace.css";
import "./styles/kanban.css";
import "./styles/analytics.css";
import App from "./App";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
