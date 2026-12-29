import { digest } from "@moonrise/engine"
import { Catalog } from "./index.ts"

console.log(digest(Catalog.parse({ schema: 1, value: 15 })))
