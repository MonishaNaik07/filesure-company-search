import { describe, expect, it } from 'vitest'
import Fuse from 'fuse.js'
import { getMatchType, getSearchResults, highlightParts, type Company } from './search'

const companies: Company[] = [
  { company_number: 'U63583TN2003PTC100274', name: 'Kaveriya Trading India Private Limited', old_name: '', state: 'Tamil Nadu', incorporated: '2003-01-01', status: 'Active', paid_up_capital_inr: 1000 },
  { company_number: 'U34950MH2019PTC101370', name: 'Kaveriya Trading Private Limited', old_name: '', state: 'Maharashtra', incorporated: '2019-01-01', status: 'Strike Off', paid_up_capital_inr: 2000 },
  { company_number: 'U58638TG1987PTC139867', name: 'Sahyadriya Foods Private Limited', old_name: 'Kaveriya Chemicals Private Limited', state: 'Telangana', incorporated: '1987-01-01', status: 'Strike Off', paid_up_capital_inr: 3000 },
  { company_number: 'U62755UP2012PTC104658', name: 'Kaveriya Foods Private Limited', old_name: '', state: 'Uttar Pradesh', incorporated: '2012-01-01', status: 'Active', paid_up_capital_inr: 4000 },
]

function engines() {
  const primary = new Fuse(companies, {
    keys: [{ name: 'name', weight: 0.82 }, { name: 'company_number', weight: 0.18 }],
    threshold: 0.25, ignoreLocation: true, minMatchCharLength: 2, includeScore: true,
  })
  const former = new Fuse(companies.filter(c => c.old_name), {
    keys: ['old_name'], threshold: 0.22, ignoreLocation: true, minMatchCharLength: 2, includeScore: true,
  })
  return { primary, former }
}

describe('company search', () => {
  it('finds an exact registered company name', () => {
    const { primary, former } = engines()
    expect(getSearchResults(companies, primary, former, 'Kaveriya Trading Private Limited').some(c => c.company_number === 'U34950MH2019PTC101370')).toBe(true)
  })
  it('tolerates a small spelling mistake', () => {
    const { primary, former } = engines()
    expect(getSearchResults(companies, primary, former, 'Kaveria Trading').length).toBeGreaterThan(0)
  })
  it('finds a company by exact CIN', () => {
    const { primary, former } = engines()
    expect(getSearchResults(companies, primary, former, 'U63583TN2003PTC100274')).toEqual([companies[0]])
  })
  it('uses former names only when there are no primary matches', () => {
    const { primary, former } = engines()
    const results = getSearchResults(companies, primary, former, 'Kaveriya Chemicals Private Limited')
    expect(results.map(c => c.name)).toContain('Sahyadriya Foods Private Limited')
    expect(results.some(c => c.name.includes('Kaveriya Trading'))).toBe(false)
  })
  it('supports state and status filtering in the UI data flow', () => {
    const { primary, former } = engines()
    const results = getSearchResults(companies, primary, former, 'Kaveriya')
      .filter(c => c.state === 'Tamil Nadu' && c.status === 'Active')
    expect(results).toHaveLength(1)
  })
  it('returns no results for an unrelated query', () => {
    const { primary, former } = engines()
    expect(getSearchResults(companies, primary, former, 'zzzzxyz123')).toHaveLength(0)
  })
  it('identifies CIN matches', () => {
    expect(getMatchType(companies[0], 'U63583TN2003PTC100274')).toBe('CIN')
  })
  it('highlights literal query terms safely', () => {
    expect(highlightParts('Kaveriya Trading Limited', 'Kaveriya').some(p => p.match && p.text === 'Kaveriya')).toBe(true)
  })
})
