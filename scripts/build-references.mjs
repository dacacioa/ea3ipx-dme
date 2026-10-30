import { writeFile } from "node:fs/promises"

const url = "https://diplomas.ure.es/opciones/mapa-dme/?dme_ajax=1&prov=&status_only=0"
const response = await fetch(url)
if (!response.ok) throw new Error(`URE returned ${response.status}`)
const source = await response.json()

function representativePoint(geometry) {
  if (geometry?.type === "Point" && Array.isArray(geometry.coordinates)) return geometry.coordinates
  let lon = 0
  let lat = 0
  let count = 0
  const visit = (node) => {
    if (Array.isArray(node) && node.length >= 2 && typeof node[0] === "number" && typeof node[1] === "number") {
      lon += node[0]
      lat += node[1]
      count += 1
    } else if (Array.isArray(node)) node.forEach(visit)
  }
  visit(geometry?.coordinates)
  return count ? [lon / count, lat / count] : undefined
}

const rows = (source.features ?? []).flatMap((feature) => {
  const ref = String(feature?.properties?.ref ?? "")
    .trim()
    .toUpperCase()
  const point = representativePoint(feature?.geometry)
  if (!/^[0-9]{5}$/.test(ref) || !point) return []
  return [{ ref, name: feature.properties?.nombre ?? ref, province: feature.properties?.province ?? "", lat: point[1], lon: point[0] }]
})

await writeFile(new URL("../src/dme-references.json", import.meta.url), `${JSON.stringify(rows)}\n`)
console.log(`wrote ${rows.length} references`)
