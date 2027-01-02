import { ArrowLeft, ExternalLink } from "lucide-react"
import { Fragment, type ReactNode } from "react"
import { PRODUCT_NAME, SOURCE_URL } from "../brand.ts"
import { catalogFileUrl, retryCatalog, useCatalog } from "../catalog.ts"
import { about } from "../copy/id/about.ts"
import { home } from "../copy/id/home.ts"
import { shell } from "../copy/id/shell.ts"
import { BrandMark } from "../ui/brand-mark.tsx"
import { Button } from "../ui/button.tsx"
import { Notice } from "../ui/notice.tsx"
import "./pages.css"

const AGPL_URL = "https://www.gnu.org/licenses/agpl-3.0.html"

export default function About() {
  return (
    <div className="screen page">
      <a className="page__back" href="#/">
        <ArrowLeft aria-hidden size={20} />
        {home.back}
      </a>
      <div className="page__brand">
        <BrandMark size={56} />
        <h1>{about.title}</h1>
      </div>
      <p className="page__intro">
        {PRODUCT_NAME} {about.intro}
      </p>
      <section className="page__section">
        <h2>{about.disclaimer}</h2>
        <p>{shell.footer}</p>
      </section>
      <section className="page__section">
        <h2>{about.data.title}</h2>
        <CatalogCredit />
      </section>
      <section className="page__section">
        <h2>{about.code.title}</h2>
        <p>{about.code.text}</p>
        <PageLink href={AGPL_URL}>{about.code.license}</PageLink>
        <p>{about.code.store}</p>
      </section>
      <section className="page__section">
        <h2>{about.source.title}</h2>
        <p>{about.source.text}</p>
        <PageLink href={SOURCE_URL}>{about.source.repository}</PageLink>
        <PageLink href={`${SOURCE_URL}/blob/main/NOTICE.md`}>{about.source.notice}</PageLink>
      </section>
    </div>
  )
}

function PageLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="page__link" href={href} rel="noreferrer">
      {children}
      <ExternalLink aria-hidden size={16} />
    </a>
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
              {href ? <PageLink href={href}>{license}</PageLink> : license}.
            </p>
          ) : (
            <p>{about.data.noLicense}</p>
          )}
          {attribution && <p>{attributionNodes(attribution)}</p>}
          <PageLink href={catalogFileUrl}>{about.data.rawFile}</PageLink>
        </>
      )
    }
  }
}
