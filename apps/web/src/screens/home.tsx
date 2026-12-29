import { home } from "../copy/id/home.ts"

export default function Home() {
  return (
    <div className="screen">
      <h1>{home.title}</h1>
      <p>{home.tagline}</p>
    </div>
  )
}
