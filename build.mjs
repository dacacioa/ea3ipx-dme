import { build } from "esbuild"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { buildExtension } from "../../tools/h2kext-build.mjs"

const here = dirname(fileURLToPath(import.meta.url))

await buildExtension(build, {
  dir: here,
  alias: { "@ham2k/extension-sdk": join(here, "../../sdk/src/index.ts") },
})

console.log("built", join(here, "build/index.js"))
