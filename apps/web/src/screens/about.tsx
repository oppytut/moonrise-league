import { ArrowLeft, ExternalLink } from "lucide-react"
import { Fragment, type ReactNode } from "react"
import { PRODUCT_NAME, SOURCE_URL } from "../brand.ts"
import { catalogFileUrl, retryCatalog, useCatalog } from "../catalog.ts"
import { about } from "../copy/id/about.ts"
import { home } from "../copy/id/home.ts"
import { shell } from "../copy/id/shell.ts"
import { Button } from "../ui/button.tsx"
import { Notice } from "../ui/notice.tsx"
import "./pages.css"

export default function About() {
  return (
    <div className="screen page">
      <a className="page__back" href="#/">
        <ArrowLeft aria-hidden size={20} />
        {home.back}
      </a>
      <h1>{about.title}</h1>
      <p className="page__intro">
        {PRODUCT_NAME} {about.intro}
      </p>
      <section className="page__section">
        <h2>{about.code.title}</h2>
        <p>
          {about.code.text} <span className="page__id">({about.code.id}).</span>
        </p>
        <p>{about.code.store}</p>
      </section>
      <section className="page__section">
        <h2>{about.data.title}</h2>
        <CatalogCredit />
      </section>
      <section className="page__section">
        <h2>{about.disclaimer}</h2>
        <p>{shell.footer}</p>
      </section>
      <section className="page__section">
        <h2>{about.source.title}</h2>
        <p>{about.source.text}</p>
        <a className="page__link" href={SOURCE_URL} rel="noreferrer">
          {about.source.repository}
          <ExternalLink aria-hidden size={16} />
        </a>
        <a className="page__link" href={`${SOURCE_URL}/blob/main/NOTICE.md`} rel="noreferrer">
          {about.source.notice}
          <ExternalLink aria-hidden size={16} />
        </a>
      </section>
    </div>
  )
}

const LICENSE_LINKS: Readonly<Record<string, string>> = {
  "CC0-1.0": "https://creativecommons.org/publicdomain/zero/1.0/",
  "CC-BY-SA-3.0": "https://creativecommons.org/licenses/by-sa/3.0/",
}

function attributionNodes(text: string): ReactNode {
  return text.split(/(https?:\/\/[^\s()]+)/g).map((part, i) => (
    <Fragment key={i}>
      {part.startsWith("http") ? (
        <a href={part} rel="noreferrer">
          {part}
        </a>
      ) : (
        part
      )}
    </Fragment>
  ))
}

function CatalogCredit() {
  const state = useCatalog()
  switch (state.status) {
    case "loading":
      return <p role="status">{home.catalog.loading}</p>
    case "failed":
      return (
        <Notice
          tone="warning"
          title={home.catalog.failedTitle}
          action={<Button onClick={retryCatalog}>{home.catalog.retry}</Button>}
        >
          {home.catalog.failed}
        </Notice>
      )
    case "ready": {
      const { license, attribution } = state.catalog
      const href = license ? LICENSE_LINKS[license] : undefined
      return (
        <>
          {license ? (
            <p>
              {about.data.licensePrefix}
              {href ? (
                <a href={href} rel="noreferrer">
                  {license}
                </a>
              ) : (
                license
              )}
              .
            </p>
          ) : (
            <p>{about.data.noLicense}</p>
          )}
          {attribution && <p>{attributionNodes(attribution)}</p>}
          <p>
            <a className="page__link" href={catalogFileUrl} rel="noreferrer">
              {about.data.rawFile}
              <ExternalLink aria-hidden size={16} />
            </a>
          </p>
        </>
      )
    }
  }
}
