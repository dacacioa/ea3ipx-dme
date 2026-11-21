import { activityExportHook, activityScorer, contestScorer, defineExtension, host, referenceActivity } from "@ham2k/extension-sdk"
import { distanceOnEarth } from "@ham2k/lib-geo-tools"
import type {
  ActivitySuggestion,
  HookContext,
  JSONValue,
  LoggingControlDescriptor,
  PanelContent,
  PanelDescriptor,
  PanelHook,
  PanelRenderArgs,
  PostSelfSpotRequest,
  Ref,
  SpotEligibility,
} from "@ham2k/extension-sdk"

import manifest from "../manifest.json" with { type: "json" }
import endorsementSnapshot from "./dme-endorsements.json" with { type: "json" }
import { activityHasMinimumDuration, DME_MIN_ACTIVITY_MILLIS, DME_REFERENCE_REGEX } from "./dmeRules.ts"
import references from "./dme-references.json" with { type: "json" }

const ACTIVATION_TYPE = "ea3ipxDmeActivation"
const ENDORSEMENTS_URL = "https://diplomas.ure.es/opciones/mapa-dme/?dme_ajax=1&prov=&status_only=1"
const ENDORSEMENTS_FALLBACK_URL = "https://raw.githubusercontent.com/dacacioa/ea3ipx-dme/main/src/dme-endorsements.json"
const CHROME_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
const REFERENCE_REGEX = DME_REFERENCE_REGEX

const STRINGS: Record<string, string> = {
  invalidReference: "No es una referencia DME",
  unknownReference: "Municipio DME desconocido",
  activationControl: "DME",
  huntingControl: "DME",
}
const tFor = (_ctx: { locale?: string }) => (key: string) => STRINGS[key] ?? key

const SCORING = {
  label: "DME",
  icon: manifest.icon,
  activationType: ACTIVATION_TYPE,
  // DME's real activation criteria are evaluated by the panel below: they
  // depend on duration, date, band and mode, not on a single QSO threshold.
  tracksActivation: false,
  allowsMultipleReferences: true,
} as const

const { refHandler, activityHook, adifFieldsHook, adifImportHook } = referenceActivity({
  key: manifest.key,
  label: "DME",
  activationType: ACTIVATION_TYPE,
  referenceRegex: REFERENCE_REGEX,
  icon: manifest.icon,
  color: manifest.accentColor,
  placeholder: "00000",
  tFor,
  category: manifest.key,
  linkUrl: (reference: string) => `https://diplomas.ure.es/opciones/mapa-dme/?ref=${encodeURIComponent(reference)}`,
  splitRecordsPerHuntedRef: true,
  adifRefField: "DME",
  allowsMultiple: SCORING.allowsMultipleReferences,
})

// The official URE snapshot is embedded in the bundle. This avoids the 110 MB
// GeoJSON download at runtime; scripts/build-references.mjs refreshes it.
const referenceByCode = new Map(references.map((reference) => [reference.ref, reference]))
const endorsementsByCode = new Map(endorsementSnapshot.map((entry) => [entry.ref, entry.endorsements]))

function readEndorsementRows(source: any, isSnapshot: boolean): Array<{ ref: string; endorsements: number }> {
  const records = isSnapshot ? source : source?.features
  if (!Array.isArray(records)) throw new Error("Invalid DME endorsements response")
  const rows = records.flatMap((record: any) => {
    const ref = String(isSnapshot ? record?.ref : record?.properties?.ref ?? "")
      .trim()
      .toUpperCase()
    const endorsements = Number(isSnapshot ? record?.endorsements : record?.properties?.suma)
    return REFERENCE_REGEX.test(ref) && Number.isFinite(endorsements) ? [{ ref, endorsements }] : []
  })
  if (!rows.length) throw new Error("DME endorsements response contained no valid rows")
  return rows
}

function applyEndorsementRows(rows: Array<{ ref: string; endorsements: number }>): void {
  endorsementsByCode.clear()
  for (const row of rows) endorsementsByCode.set(row.ref, row.endorsements)
}

async function refreshEndorsements(): Promise<void> {
  try {
    const response = await host.fetch(ENDORSEMENTS_URL, { headers: { "User-Agent": CHROME_USER_AGENT } })
    if (response.status !== 200) throw new Error(`URE returned ${response.status}`)
    applyEndorsementRows(readEndorsementRows(JSON.parse(response.body), false))
    return
  } catch {
    // URE may reject HaLo's request or the browser may block its response via CORS.
  }

  try {
    const response = await host.fetch(ENDORSEMENTS_FALLBACK_URL)
    if (response.status !== 200) throw new Error(`GitHub returned ${response.status}`)
    applyEndorsementRows(readEndorsementRows(JSON.parse(response.body), true))
  } catch {
    // Keep the snapshot embedded in the extension bundle when both requests fail.
  }
}

function decorateLocalRef(ref: Ref, ctx: HookContext): Ref {
  const reference = String(ref.ref ?? "")
    .trim()
    .toUpperCase()
  const entry = referenceByCode.get(reference)
  if (!REFERENCE_REGEX.test(reference)) return { ...ref, ref: reference, name: tFor(ctx)("invalidReference") }
  if (!entry) return { ...ref, ref: reference, name: tFor(ctx)("unknownReference") }
  return {
    ...ref,
    ref: reference,
    name: entry.name,
    label: endorsementLabel(reference, entry.name),
    shortLabel: `DME ${reference}`,
    program: "DME",
    lat: entry.lat,
    lon: entry.lon,
    location: entry.province,
    color: endorsementColor(endorsementsByCode.get(reference)),
  }
}

function endorsementLabel(ref: string, name: string): string {
  const endorsements = endorsementsByCode.get(ref)
  return endorsements == null
    ? `DME ${ref}: ${name}`
    : `DME ${ref}: ${name} — ${endorsementIndicator(endorsements)} ${endorsements.toLocaleString("es-ES")} endosos`
}

function displayedName(ref: string, name: string): string {
  const endorsements = endorsementsByCode.get(ref)
  return endorsements == null ? name : `${name} — ${endorsementIndicator(endorsements)} ${endorsements.toLocaleString("es-ES")} endosos`
}

function endorsementIndicator(endorsements: number): string {
  if (endorsements < 250) return "🟩"
  if (endorsements < 500) return "🟨"
  if (endorsements < 1000) return "🟪"
  return "🟥"
}

function endorsementColor(endorsements: number | undefined): string | undefined {
  if (endorsements == null) return undefined
  if (endorsements < 250) return "#2E7D32"
  if (endorsements < 500) return "#D4A900"
  if (endorsements < 1000) return "#8E24AA"
  return "#D32F2F"
}

function dmeRefsIn(operation: Record<string, JSONValue>): Ref[] {
  return Array.isArray(operation.refs)
    ? (operation.refs as Ref[]).filter((ref) => ref?.type === ACTIVATION_TYPE && typeof ref.ref === "string" && REFERENCE_REGEX.test(ref.ref))
    : []
}

function dmeSpotComment(operation: Record<string, JSONValue>): string {
  const refs = dmeRefsIn(operation)
  const codes = refs.map((ref) => String(ref.ref).toUpperCase())
  const firstName = refs[0]?.name ?? referenceByCode.get(codes[0])?.name
  const suffix = firstName ? ` ${firstName}` : ""
  return `DME ${codes.join("/")}${suffix}`.slice(0, 60)
}

const localRefHandler = {
  ...refHandler,
  async decorateRef({ ref }: { ref: Ref }, ctx: HookContext) {
    return decorateLocalRef(ref, ctx)
  },
}

const localActivityHook = {
  ...activityHook,
  async loggingControls({ operation }: { operation: Record<string, JSONValue> }, _ctx: HookContext): Promise<LoggingControlDescriptor[]> {
    const refs = Array.isArray(operation.refs) ? (operation.refs as Record<string, JSONValue>[]) : []
    if (!refs.some((ref) => ref?.type === ACTIVATION_TYPE)) return []
    return [
      {
        key: `${manifest.key}/exchange`,
        label: "Intercambio",
        shortLabel: "Int.",
        icon: "swap-horizontal",
        color: manifest.accentColor,
        order: 20,
        optionType: "optional",
        input: {
          kind: "text",
          refType: ACTIVATION_TYPE,
          field: "exchange",
          placeholder: "59 / municipio / otro",
          maxLength: 24,
        },
      },
    ]
  },
  async suggest({
    location,
    bounds,
    searchTerm,
  }: {
    location?: { lat: number; lon: number }
    bounds?: { south: number; west: number; north: number; east: number }
    searchTerm?: string
  }): Promise<ActivitySuggestion[]> {
    const term = searchTerm?.trim().toLowerCase() ?? ""
    const candidates = references.filter((reference) => {
      if (term && !reference.ref.includes(term) && !reference.name.toLowerCase().includes(term)) return false
      if (!term && bounds) {
        const longitudeInBounds =
          bounds.west <= bounds.east
            ? reference.lon >= bounds.west && reference.lon <= bounds.east
            : reference.lon >= bounds.west || reference.lon <= bounds.east
        if (reference.lat < bounds.south || reference.lat > bounds.north || !longitudeInBounds) return false
      }
      return true
    })
    const ranked = candidates.map((reference) => ({
      reference,
      distance: location ? (distanceOnEarth(location, { lat: reference.lat, lon: reference.lon }) ?? undefined) : undefined,
    }))
    if (!term) ranked.sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity))
    return ranked.slice(0, bounds && !term ? ranked.length : 30).map(({ reference, distance }) => ({
      type: ACTIVATION_TYPE,
      ref: reference.ref,
      name: displayedName(reference.ref, reference.name),
      color: endorsementColor(endorsementsByCode.get(reference.ref)),
      label: endorsementLabel(reference.ref, reference.name),
      shortLabel: `DME ${reference.ref}`,
      program: "DME",
      location: reference.province,
      lat: reference.lat,
      lon: reference.lon,
      distance,
      relevance: term ? 1 : undefined,
      allowsMultiple: true,
    }))
  },
}

const dmeSpotsHook = {
  sourceName: "DME",

  async fetchSpots(): Promise<never[]> {
    // DME announcements are published by activators through GDURE. The
    // extension only posts self-spots here; it does not invent a separate
    // DME feed or scrape the public announcements page.
    return []
  },

  async isSelfSpotEnabled({ operation }: { operation: Record<string, JSONValue> }, _ctx: HookContext): Promise<SpotEligibility> {
    const call = String(operation.stationCall ?? "").trim()
    return dmeRefsIn(operation).length > 0 && call ? { enabled: true, icon: manifest.icon } : { enabled: false }
  },

  async postSelfSpot(args: PostSelfSpotRequest): Promise<{ ok: boolean; message?: string }> {
    const call = String(args.operation.stationCall ?? "").trim()
    const refs = dmeRefsIn(args.operation)
    if (!call || refs.length === 0) return { ok: false, message: "No hay una actividad DME activa para anunciar." }
    if (!Number.isFinite(args.freq) || args.freq <= 0) return { ok: false, message: "No hay una frecuencia válida para anunciar." }

    try {
      const reply = await host.clusterPostSpot({ freq: args.freq, call, comment: dmeSpotComment(args.operation) })
      return reply.ok ? { ok: true, message: `Actividad DME anunciada: ${dmeSpotComment(args.operation)}` } : { ok: false, message: reply.message ?? reply.error ?? "El DX Cluster rechazó el anuncio." }
    } catch (error) {
      return { ok: false, message: `No se pudo anunciar la actividad DME: ${String(error)}` }
    }
  },
}

const DmePanel: PanelHook = {
  async getPanels(_args: Record<string, never>, _ctx: HookContext): Promise<PanelDescriptor[]> {
    return [
      { key: "dme-status", title: "Estado DME", description: "Criterios básicos de la actividad DME", icon: manifest.icon, on: ["operation", "qsoLogged"] },
    ]
  },

  async render(args: PanelRenderArgs, ctx: HookContext): Promise<PanelContent> {
    const operation = args.operation
    const refs = Array.isArray(operation.refs) ? (operation.refs as Record<string, any>[]) : []
    const dmeRefs = refs.filter((ref) => ref?.type === ACTIVATION_TYPE || (typeof ref?.ref === "string" && REFERENCE_REGEX.test(ref.ref)))
    const started = Number(operation.startAtMillisMin ?? 0)
    const now = args.clock?.nowMillis ?? Date.now()
    const elapsed = started > 0 ? Math.max(0, now - started) : 0
    const durationOk = activityHasMinimumDuration(started > 0 ? started : undefined, now)
    const qsos = ctx.getQsos && typeof operation.uuid === "string" ? await ctx.getQsos(operation.uuid) : null
    const realQsos = qsos?.filter((qso) => qso?.band !== "event") ?? []
    const qsoCount = realQsos.length || args.qsoCount
    const refLines =
      dmeRefs.length > 0
        ? dmeRefs.map((ref) => {
            const code = String(ref.ref ?? "")
            const entry = referenceByCode.get(code)
            return `- ${endorsementLabel(code, entry?.name ?? String(ref.name ?? ""))}`
          })
        : ["- Aún no hay municipios DME seleccionados"]
    const formatDuration = (millis: number) => `${Math.floor(millis / DME_MIN_ACTIVITY_MILLIS)} h ${Math.floor((millis % DME_MIN_ACTIVITY_MILLIS) / 60000)} min`
    return {
      kind: "markdown",
      content: [
        "## Actividad DME",
        "",
        `**Municipios:** ${dmeRefs.length}`,
        ...refLines,
        "",
        `**QSOs:** ${qsoCount}`,
        `**Duración desde el primer QSO:** ${started > 0 ? formatDuration(elapsed) : "pendiente"}`,
        `**Mínimo de 1 hora:** ${durationOk ? "✅ cumplido" : "⏳ pendiente"}`,
        "",
        "La validación final depende de la banda, modo, fecha y del resto de las bases DME. Exporta el ADIF cuando termines y súbelo manualmente en GDURE.",
      ].join("\n"),
    }
  },
}

const exportHook = activityExportHook({
  key: manifest.key,
  label: "DME",
  activationType: ACTIVATION_TYPE,
  icon: manifest.icon,
  operatorFallback: "base",
})

defineExtension({
  ...manifest,
  onActivation({ registerHook }) {
    registerHook(`ref:${ACTIVATION_TYPE}`, { hook: localRefHandler, key: manifest.key })
    registerHook("activity", { hook: localActivityHook, key: manifest.key })
    registerHook("spots", { hook: dmeSpotsHook, key: manifest.key })
    registerHook("adifFields", { hook: adifFieldsHook, key: manifest.key })
    registerHook("adifImport", { hook: adifImportHook, key: manifest.key })
    void refreshEndorsements()
    registerHook("export", { hook: exportHook, key: manifest.key })
    registerHook("panel", { hook: DmePanel, key: manifest.key })
    registerHook("scoring", {
      hook: contestScorer(activityScorer(SCORING), {
        scope: { refTypes: [ACTIVATION_TYPE] },
      }),
      key: manifest.key,
    })
  },
})
