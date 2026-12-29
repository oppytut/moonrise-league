import type { ComponentProps } from "react"
import "./button.css"

export interface ButtonProps extends ComponentProps<"button"> {
  variant?: "primary" | "secondary" | "quiet" | undefined
  block?: boolean | undefined
}

export function Button({ variant = "secondary", block = false, type = "button", className, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      className={className ? `button ${className}` : "button"}
      data-variant={variant}
      data-block={block || undefined}
    />
  )
}
