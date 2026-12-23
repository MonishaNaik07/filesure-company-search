import Fuse from 'fuse.js'

export type Company = {
  company_number: string
  name: string
  old_name: string
  state: string
  incorporated: string
  status: string
  paid_up_capital_inr: number
}

export type MatchType = 'Registered name' | 'Former name' | 'CIN' | 'Directory'

export function getSearchResults(
  companies: Company[],
  primaryFuse: Fuse<Company>,
  oldNameFuse: Fuse<Company>,
  query: string
): Company[] {
  const term = query.trim()
  if (!term) return [...companies]

  // Exact CIN should always win over fuzzy name matching.
  const exactCin = companies.find(c => c.company_number.toLowerCase() === term.toLowerCase())
  if (exactCin) return [exactCin]

  const primary = primaryFuse.search(term)
    .filter(result => result.score !== undefined && result.score <= 0.25)
    .map(result => result.item)

  if (primary.length) return primary

  return oldNameFuse.search(term)
    .filter(result => result.score !== undefined && result.score <= 0.22)
    .map(result => result.item)
}

export function getMatchType(company: Company, query: string): MatchType {
  const term = query.trim().toLowerCase()
  if (!term) return 'Directory'
  if (company.company_number.toLowerCase().includes(term)) return 'CIN'
  if (company.name.toLowerCase().includes(term)) return 'Registered name'
  if (company.old_name.toLowerCase().includes(term)) return 'Former name'
  // Fuzzy result: primary search is still a registered-name match.
  return 'Registered name'
}

export function highlightParts(value: string, query: string): Array<{ text: string; match: boolean }> {
  const term = query.trim()
  if (!term) return [{ text: value, match: false }]

  const tokens = term.split(/\s+/).filter(Boolean)
  const ranges: Array<[number, number]> = []
  for (const token of tokens) {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const regex = new RegExp(escaped, 'ig')
    let match: RegExpExecArray | null
    while ((match = regex.exec(value)) !== null) {
      ranges.push([match.index, match.index + match[0].length])
      if (match[0].length === 0) regex.lastIndex++
    }
  }

  if (!ranges.length) return [{ text: value, match: false }]
  ranges.sort((a, b) => a[0] - b[0])
  const merged: Array<[number, number]> = []
  for (const range of ranges) {
    const last = merged[merged.length - 1]
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1])
    else merged.push([...range])
  }

  const parts: Array<{ text: string; match: boolean }> = []
  let cursor = 0
  for (const [start, end] of merged) {
    if (start > cursor) parts.push({ text: value.slice(cursor, start), match: false })
    parts.push({ text: value.slice(start, end), match: true })
    cursor = end
  }
  if (cursor < value.length) parts.push({ text: value.slice(cursor), match: false })
  return parts
}
