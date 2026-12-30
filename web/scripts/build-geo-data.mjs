// Builds lib/geo/data.generated.ts from the US Census Bureau Gazetteer files
// (public domain): https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html
//
//   node scripts/build-geo-data.mjs <dir containing 2025_Gaz_place_national.txt and 2025_Gaz_zcta_national.txt>
//
// Output is two compact strings (one record per line) so the bundle stays
// small and TypeScript doesn't have to type-check a huge object literal.
import fs from 'node:fs'
import path from 'node:path'

const dir = process.argv[2]
if (!dir) { console.error('usage: node scripts/build-geo-data.mjs <gazetteer dir>'); process.exit(1) }

const readRows = (file) => {
  const [header, ...lines] = fs.readFileSync(path.join(dir, file), 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/)
  const cols = header.split('|').map(c => c.trim())
  return lines.map(line => Object.fromEntries(line.split('|').map((v, i) => [cols[i], v.trim()])))
}

// Census names carry their legal type in lowercase at the end:
// "Abbeville city", "Indianapolis city (balance)", "Nashville-Davidson
// metropolitan government (balance)", "Spring Valley CDP". Strip that.
const stripType = (name) => name.replace(/(?:\s+(?:CDP|[a-z(][a-z()]*))+$/, '').trim()

// Consolidated city-counties and Census quirks → the name people search for.
const RENAME = {
  'GA|Athens-Clarke County': 'Athens',
  'GA|Augusta-Richmond County': 'Augusta',
  'GA|Macon-Bibb County': 'Macon',
  'GA|Columbus': 'Columbus',
  'KY|Louisville/Jefferson County': 'Louisville',
  'KY|Lexington-Fayette': 'Lexington',
  'TN|Nashville-Davidson': 'Nashville',
  'TN|Hartsville/Trousdale County': 'Hartsville',
  'MT|Butte-Silver Bow': 'Butte',
  'HI|Urban Honolulu': 'Honolulu',
  'ID|Boise City': 'Boise',
}
// Extra names that should find a place (key = state|display name)
const ALIASES = {
  'NY|New York': ['New York City', 'NYC', 'Brooklyn', 'Queens', 'Bronx', 'The Bronx', 'Manhattan', 'Staten Island'],
  'GA|Athens': ['Athens-Clarke County'],
  'GA|Augusta': ['Augusta-Richmond County'],
  'KY|Louisville': ['Louisville-Jefferson County'],
  'KY|Lexington': ['Lexington-Fayette'],
  'TN|Nashville': ['Nashville-Davidson'],
  'HI|Honolulu': ['Urban Honolulu'],
  'ID|Boise': ['Boise City'],
  'CA|Los Angeles': ['LA'],
}

// Census "internal points" that land somewhere unhelpful — San Francisco's
// is out by the Farallon Islands, 23 miles offshore.
const COORDS = {
  'CA|San Francisco': [37.7749, -122.4194],
}

const places = []
for (const r of readRows('2025_Gaz_place_national.txt')) {
  const lat = parseFloat(r.INTPTLAT), lon = parseFloat(r.INTPTLONG)
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue
  let name = stripType(r.NAME)
  const aliases = []
  // "San Buenaventura (Ventura)" → shown as "Ventura", still found by either
  const paren = name.match(/^(.*?)\s*\(([^)]+)\)$/)
  if (paren) { name = paren[2]; aliases.push(paren[1]) }
  name = RENAME[`${r.USPS}|${name}`] ?? name
  aliases.push(...(ALIASES[`${r.USPS}|${name}`] ?? []))
  if (!name) continue
  const fixed = COORDS[`${r.USPS}|${name}`]
  places.push({
    name, state: r.USPS, lat: fixed?.[0] ?? lat, lon: fixed?.[1] ?? lon, aliases,
    incorporated: r.FUNCSTAT === 'A',
    sqmi: parseFloat(r.ALAND_SQMI) || 0,
    zips: 0,
  })
}

const zips = []
for (const r of readRows('2025_Gaz_zcta_national.txt')) {
  const lat = parseFloat(r.INTPTLAT), lon = parseFloat(r.INTPTLONG)
  if (/^\d{5}$/.test(r.GEOID) && Number.isFinite(lat) && Number.isFinite(lon)) zips.push({ zip: r.GEOID, lat, lon })
}

// ── Rank places by size ──────────────────────────────────────────────
// The Gazetteer has no population, but ZIP codes are drawn by mail volume,
// so the number of ZIP centroids that fall within a place tracks its
// population well (Houston ~100, a small town 1). Ties break on land area.
const cell = (lat, lon) => `${Math.floor(lat)}|${Math.floor(lon)}`
const grid = new Map()
for (const p of places) {
  const k = cell(p.lat, p.lon)
  if (!grid.has(k)) grid.set(k, [])
  grid.get(k).push(p)
}
const miles = (aLat, aLon, bLat, bLon) => {
  const toRad = Math.PI / 180
  const dLat = (bLat - aLat) * toRad, dLon = (bLon - aLon) * toRad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * toRad) * Math.cos(bLat * toRad) * Math.sin(dLon / 2) ** 2
  return 3958.8 * 2 * Math.asin(Math.sqrt(h))
}
const radius = (p) => Math.max(0.5, Math.sqrt(p.sqmi / Math.PI))
for (const z of zips) {
  let best = null, bestScore = Infinity
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    for (const p of grid.get(cell(z.lat + dy, z.lon + dx)) ?? []) {
      const s = miles(z.lat, z.lon, p.lat, p.lon) / radius(p)
      if (s < bestScore) { bestScore = s; best = p }
    }
  }
  if (best && bestScore <= 1.5) best.zips++
}

// Same display name twice in a state (a city and a CDP): keep the bigger one
const byKey = new Map()
const score = (p) => p.zips * 100000 + (p.incorporated ? 50000 : 0) + Math.min(49999, Math.round(p.sqmi * 10))
for (const p of places) {
  const k = `${p.state}|${p.name.toLowerCase()}`
  const prev = byKey.get(k)
  if (!prev || score(p) > score(prev)) {
    if (prev) p.aliases = [...new Set([...p.aliases, ...prev.aliases])]
    byKey.set(k, p)
  }
}
const finalPlaces = [...byKey.values()].sort((a, b) => score(b) - score(a))

const clean = (s) => s.replace(/[|\n]/g, ' ')
const placeLines = finalPlaces.map(p => [
  clean(p.name), p.state, p.lat.toFixed(4), p.lon.toFixed(4),
  Math.round(radius(p) * 10) / 10, p.zips, p.aliases.map(clean).join(';'),
].join('|'))
const zipLines = zips.sort((a, b) => a.zip.localeCompare(b.zip)).map(z => `${z.zip}|${z.lat.toFixed(4)}|${z.lon.toFixed(4)}`)

const out = `// GENERATED by scripts/build-geo-data.mjs from the US Census Bureau 2025
// Gazetteer files (public domain). Do not edit by hand.
//
// PLACES: name|state|lat|lon|radiusMiles|zipCount|aliases(;-separated), biggest first
// ZIPS:   zip|lat|lon, sorted by zip
export const PLACES = ${JSON.stringify(placeLines.join('\n'))}
export const ZIPS = ${JSON.stringify(zipLines.join('\n'))}
`
const target = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', 'lib', 'geo', 'data.generated.ts')
fs.mkdirSync(path.dirname(target), { recursive: true })
fs.writeFileSync(target, out)
console.log(`wrote ${target}: ${finalPlaces.length} places, ${zips.length} zips, ${(out.length / 1024).toFixed(0)} KB`)
console.log('top 25:', finalPlaces.slice(0, 25).map(p => `${p.name}, ${p.state} (${p.zips})`).join('; '))
