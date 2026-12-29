import { type ComponentType, lazy, Suspense } from "react"

const demos = import.meta.glob<{ default: ComponentType }>("../**/*.demo.tsx")

export default function Gallery({ name }: { name: string }) {
  const load = Object.entries(demos).find(([path]) => path.endsWith(`/${name}.demo.tsx`))?.[1]
  if (!load)
    return (
      <ul>
        {Object.keys(demos).map((path) => (
          <li key={path}>{path}</li>
        ))}
      </ul>
    )
  const Demo = lazy(load)
  return (
    <Suspense fallback={null}>
      <Demo />
    </Suspense>
  )
}
