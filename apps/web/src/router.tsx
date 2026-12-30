import { lazy, Suspense, useEffect, useRef, useSyncExternalStore } from "react"
import { shell } from "./copy/id/shell.ts"
import { ScreenBoundary } from "./screen-boundary.tsx"

const routes = {
  "/": { Screen: lazy(() => import("./screens/home.tsx")), fit: false },
  "/draft": { Screen: lazy(() => import("./screens/draft.tsx")), fit: true },
  "/latihan": { Screen: lazy(() => import("./screens/practice.tsx")), fit: false },
  "/musim": { Screen: lazy(() => import("./screens/season.tsx")), fit: true },
  "/hasil": { Screen: lazy(() => import("./screens/result.tsx")), fit: false },
  "/cara-main": { Screen: lazy(() => import("./screens/how.tsx")), fit: false },
  "/tentang": { Screen: lazy(() => import("./screens/about.tsx")), fit: false },
}

export type RoutePath = keyof typeof routes

export function navigate(path: RoutePath): void {
  location.hash = path
}

// The mode is "production" only in real builds; vite dev and e2e builds use other names.
const Gallery = import.meta.env.MODE === "production" ? null : lazy(() => import("./dev/gallery.tsx"))

const isRoute = (path: string): path is RoutePath => Object.hasOwn(routes, path)

function subscribe(onChange: () => void): () => void {
  addEventListener("hashchange", onChange)
  return () => removeEventListener("hashchange", onChange)
}

const currentPath = () => location.hash.slice(1) || "/"

/**
 * Sends a visitor of `from` on to `to`. It replaces, so going back does not land here again. It also listens: when the
 * address returns to `from` before the router has seen it leave, nothing renders again and an effect alone would strand
 * the visitor on an empty screen.
 */
export function useRedirect(from: RoutePath, to: RoutePath | null) {
  useEffect(() => {
    if (to === null) return
    const redirect = () => {
      if (currentPath() === from) location.replace(`#${to}`)
    }
    redirect()
    return subscribe(redirect)
  }, [from, to])
}

export function Router() {
  const path = useSyncExternalStore(subscribe, currentPath)
  const main = useRef<HTMLElement>(null)
  const shownPath = useRef(path)

  useEffect(() => {
    if (shownPath.current === path) return
    shownPath.current = path
    scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [path])

  const demo = Gallery && path.match(/^\/dev-ui(?:\/(.*))?$/)
  const route = routes[isRoute(path) ? path : "/"]

  return (
    <div className="shell" data-fit={(!demo && route.fit) || undefined}>
      <main ref={main} tabIndex={-1}>
        <ScreenBoundary path={path}>
          <Suspense fallback={null}>{demo ? <Gallery name={demo[1] ?? ""} /> : <route.Screen />}</Suspense>
        </ScreenBoundary>
      </main>
      <footer className="site-footer">{shell.footer}</footer>
    </div>
  )
}
