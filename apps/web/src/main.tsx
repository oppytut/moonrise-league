import "@fontsource-variable/archivo/wdth.css"
import catalogUrl from "@moonrise/data/sample.json?url&no-inline"
import { digest } from "@moonrise/engine"
import { Moon } from "lucide-react"
import { lazy, StrictMode, Suspense } from "react"
import { createRoot } from "react-dom/client"

const demo = location.hash.match(/^#\/dev-ui\/?(.*)$/)
// The mode is "production" only in real builds; vite dev and e2e builds use other names.
const Gallery = import.meta.env.MODE === "production" ? null : lazy(() => import("./dev/gallery.tsx"))
const root = document.getElementById("root")
if (!root) throw new Error("missing #root")
createRoot(root).render(
  <StrictMode>
    <main>
      <Moon />
      <a href={catalogUrl}>{digest([])}</a>
      {demo && Gallery ? (
        <Suspense fallback={null}>
          <Gallery name={demo[1] ?? ""} />
        </Suspense>
      ) : null}
    </main>
  </StrictMode>,
)
