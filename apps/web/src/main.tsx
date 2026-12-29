import "@fontsource-variable/archivo/wdth.css"
import "./styles/tokens.css"
import "./styles/base.css"
import "./styles/shell.css"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { Router } from "./router.tsx"

const root = document.getElementById("root")
if (!root) throw new Error("missing #root")
createRoot(root).render(
  <StrictMode>
    <Router />
  </StrictMode>,
)
