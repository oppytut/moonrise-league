import { digest } from "@moonrise/engine"

const output = document.querySelector("output")
if (output) output.textContent = digest({ b: 1, a: [2, "x"], c: null })
