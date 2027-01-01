import { ArrowLeft } from "lucide-react"
import { home } from "../copy/id/home.ts"
import { how, type Table, type Term, type Topic } from "../copy/id/how.ts"
import "./pages.css"

export default function How() {
  return (
    <div className="screen page">
      <a className="page__back" href="#/">
        <ArrowLeft aria-hidden size={20} />
        {home.back}
      </a>
      <h1>{how.title}</h1>
      <p className="page__intro">{how.intro}</p>
      {how.topics.map((topic) => (
        <TopicSection key={topic.title} topic={topic} />
      ))}
    </div>
  )
}

function TopicSection({ topic }: { topic: Topic }) {
  return (
    <section className="page__section">
      <h2>{topic.title}</h2>
      {topic.text.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      {topic.steps && (
        <ol>
          {topic.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
      {topic.table && <RuleTable title={topic.title} table={topic.table} />}
      {topic.points && (
        <ul>
          {topic.points.map((point) => (
            <Point key={typeof point === "string" ? point : point.term} point={point} />
          ))}
        </ul>
      )}
      {topic.after?.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
    </section>
  )
}

function Point({ point }: { point: string | Term }) {
  if (typeof point === "string") return <li>{point}</li>
  return (
    <li>
      <strong>{point.term}:</strong> {point.text}
    </li>
  )
}

function RuleTable({ title, table }: { title: string; table: Table }) {
  return (
    <table className="page__table">
      <caption className="visually-hidden">{title}</caption>
      <thead>
        <tr>
          {table.head.map((cell) => (
            <th key={cell} scope="col">
              {cell}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {table.rows.map(([first, second]) => (
          <tr key={first}>
            <th scope="row">{first}</th>
            <td>{second}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
