import { writeFile } from "node:fs/promises"

const url = "https://diplomas.ure.es/opciones/mapa-dme/?dme_ajax=1&prov=&status_only=1"
const response = await fetch(url, {
  headers: {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36",
  },
})
if (!response.ok) throw new Error(`URE returned ${response.status}`)
const source = await response.json()

const rows = (source.features ?? []).flatMap((feature) => {
  const props = feature?.properties ?? {}
  const ref = String(props.ref ?? "")
    .trim()
    .toUpperCase()
  const endorsements = Number(props.suma)
  if (!/^\d{5}$/.test(ref) || !Number.isFinite(endorsements)) return []
  return [{ ref, endorsements }]
})

await writeFile(new URL("../src/dme-endorsements.json", import.meta.url), `${JSON.stringify(rows)}\n`)
console.log(`wrote ${rows.length} endorsement counts`)
