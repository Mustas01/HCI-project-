import React from "react";
import { createRoot } from "react-dom/client";

import { AdminApp } from "./AdminApp";
import "./styles.css";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Admin application root element is missing.");
}

createRoot(rootElement).render(
  <React.StrictMode>
    <AdminApp />
  </React.StrictMode>,
);
