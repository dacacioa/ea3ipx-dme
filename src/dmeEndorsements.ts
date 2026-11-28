import { DME_REFERENCE_REGEX } from "./dmeRules.ts"

export interface DmeEndorsement {
  ref: string
  endorsements: number
}

/** Extract the municipality ref and official endorsement count from URE's GeoJSON response. */
export function parseDmeEndorsements(source: unknown): DmeEndorsement[] {
  const records = (source as { features?: unknown } | null)?.features
  if (!Array.isArray(records)) throw new Error("Invalid DME endorsements response")

  const rows = records.flatMap((record: any) => {
    const ref = String(record?.properties?.ref ?? "")
      .trim()
      .toUpperCase()
    const endorsements = Number(record?.properties?.suma)
    return DME_REFERENCE_REGEX.test(ref) && Number.isFinite(endorsements) ? [{ ref, endorsements }] : []
  })
  if (!rows.length) throw new Error("DME endorsements response contained no valid rows")
  return rows
}
