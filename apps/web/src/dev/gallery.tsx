import { type ComponentType, lazy, Suspense, useMemo } from "react"
import "./gallery.css"

const demos = import.meta.glob<{ default: ComponentType }>("../**/*.demo.tsx")
const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1, -".demo.tsx".length)
const loaders = new Map(Object.entries(demos).map(([path, load]) => [nameOf(path), load]))

export default function Gallery({ name }: { name: string }) {
  const Demo = useMemo(() => {
    const load = loaders.get(name)
    return load && lazy(load)
  }, [name])

  if (!Demo)
    return (
      <div className="screen">
        <h1>Galeri</h1>
        <ul className="gallery-list">
          {[...loaders.keys()].sort().map((demo) => (
            <li key={demo}>
              <a href={`#/dev-ui/${demo}`}>{demo}</a>
            </li>
          ))}
        </ul>
      </div>
    )

  return (
    <div className="screen">
      <a className="gallery-back" href="#/dev-ui">
        Semua demo
      </a>
      <h1>{name}</h1>
      <Suspense fallback={null}>
        <Demo />
      </Suspense>
    </div>
  )
}
