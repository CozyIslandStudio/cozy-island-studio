import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import AccountShell from "./Components/AccountShell.tsx";
import { Analytics } from "@vercel/analytics/react";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AccountShell />
    <Analytics />
  </StrictMode>
);