import { Component, type ReactNode } from "react"
import { shell } from "./copy/id/shell.ts"
import { Button } from "./ui/button.tsx"
import { Notice } from "./ui/notice.tsx"

export interface ScreenBoundaryProps {
  path: string
  children: ReactNode
}

interface ScreenBoundaryState {
  readonly hasFailed: boolean
}

export class ScreenBoundary extends Component<ScreenBoundaryProps, ScreenBoundaryState> {
  override state: ScreenBoundaryState = { hasFailed: false }

  static getDerivedStateFromError(): ScreenBoundaryState {
    return { hasFailed: true }
  }

  override componentDidUpdate(previous: ScreenBoundaryProps): void {
    if (this.state.hasFailed && previous.path !== this.props.path) this.setState({ hasFailed: false })
  }

  override render(): ReactNode {
    if (!this.state.hasFailed) return this.props.children
    const { title, text, reload, home } = shell.failed
    return (
      <div className="screen">
        <h1>{title}</h1>
        <Notice
          tone="warning"
          action={
            <>
              <Button variant="primary" onClick={() => location.reload()}>
                {reload}
              </Button>
              {this.props.path !== "/" && (
                <a className="button" data-variant="quiet" href="#/">
                  {home}
                </a>
              )}
            </>
          }
        >
          {text}
        </Notice>
      </div>
    )
  }
}
