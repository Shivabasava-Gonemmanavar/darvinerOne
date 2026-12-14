import React from "react";
import { createRoot } from "react-dom/client";
import App from "./react/App.jsx";
import "../styles.css";
import "./react/styles.css";
createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
