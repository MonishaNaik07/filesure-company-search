import { useEffect, useMemo, useRef, useState } from 'react'
import Fuse from 'fuse.js'
import {
  Search, SlidersHorizontal, X, ArrowUpRight, Building2, FileSearch,
  ChevronDown, RotateCcw, Command, ShieldCheck, MapPin, SearchX,
  Sparkles, ArrowUpDown, TrendingUp, MapPinned, History,
} from 'lucide-react'
import { getSearchResults, getMatchType, highlightParts, type Company, type MatchType } from './search'

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const date = (value: string) => value ? new Date(value + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
const statusClass = (status: string) => status === 'Active' ? 'active' : status === 'Strike Off' ? 'strike' : status === 'Amalgamated' ? 'amalgamated' : 'liquidation'

function Highlight({ value, query }: { value: string; query: string }) {
  const parts = highlightParts(value, query)
  return <>{parts.map((part, index) => part.match
    ? <mark className="search-highlight" key={index}>{part.text}</mark>
    : <span key={index}>{part.text}</span>)}</>
}

function MatchBadge({ type }: { type: MatchType }) {
  const labels: Record<MatchType, string> = {
    'Registered name': 'Registered name',
    'Former name': 'Former name',
    'CIN': 'CIN match',
    'Directory': 'Directory',
  }
  return <span className={`match-badge match-${type.toLowerCase().replace(' ', '-')}`}>{labels[type]}</span>
}

export default function App() {
  const [companies, setCompanies] = useState<Company[]>([])
  const [query, setQuery] = useState('')
  const [stateFilter, setStateFilter] = useState('All states')
  const [statusFilter, setStatusFilter] = useState('All statuses')
  const [showFilters, setShowFilters] = useState(false)
  const [selected, setSelected] = useState<Company | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [sortBy, setSortBy] = useState<'relevance' | 'name' | 'date' | 'status'>('relevance')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        inputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  useEffect(() => {
    fetch('/data/companies.csv')
      .then(response => { if (!response.ok) throw new Error('Dataset unavailable'); return response.text() })
      .then(csv => {
        const rows = csv.trim().split(/\r?\n/)
        const headers = rows[0].split(',')
        const parsed = rows.slice(1).map(line => {
          const values = line.split(',')
          const record = Object.fromEntries(headers.map((header, index) => [header, values[index] ?? '']))
          return { ...record, paid_up_capital_inr: Number(record.paid_up_capital_inr) || 0 } as Company
        })
        setCompanies(parsed)
        setLoading(false)
      })
      .catch(() => { setLoadError(true); setLoading(false) })
  }, [])

  const states = useMemo(() => ['All states', ...Array.from(new Set(companies.map(c => c.state))).sort()], [companies])
  const primaryFuse = useMemo(() => new Fuse(companies, {
    keys: [{ name: 'name', weight: 0.82 }, { name: 'company_number', weight: 0.18 }],
    threshold: 0.25, ignoreLocation: true, minMatchCharLength: 2, includeScore: true,
  }), [companies])
  const oldNameFuse = useMemo(() => new Fuse(companies.filter(c => c.old_name), {
    keys: ['old_name'], threshold: 0.22, ignoreLocation: true, minMatchCharLength: 2, includeScore: true,
  }), [companies])

  const searchResults = useMemo(
    () => getSearchResults(companies, primaryFuse, oldNameFuse, query),
    [companies, primaryFuse, oldNameFuse, query]
  )

  const filtered = useMemo(() => {
    const result = searchResults.filter(c =>
      (stateFilter === 'All states' || c.state === stateFilter) &&
      (statusFilter === 'All statuses' || c.status === statusFilter)
    )
    if (sortBy === 'name') result.sort((a, b) => a.name.localeCompare(b.name))
    if (sortBy === 'date') result.sort((a, b) => a.incorporated.localeCompare(b.incorporated))
    if (sortBy === 'status') result.sort((a, b) => a.status.localeCompare(b.status))
    if (sortDirection === 'desc' && sortBy !== 'relevance') result.reverse()
    return result
  }, [searchResults, stateFilter, statusFilter, sortBy, sortDirection])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const paginated = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  useEffect(() => {
    setCurrentPage(1)
  }, [query, stateFilter, statusFilter, sortBy, sortDirection, pageSize])

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages)
  }, [currentPage, totalPages])

  const stats = useMemo(() => ({
    total: companies.length,
    active: companies.filter(c => c.status === 'Active').length,
    states: new Set(companies.map(c => c.state)).size,
    renamed: companies.filter(c => c.old_name.trim()).length,
  }), [companies])

  const reset = () => {
    setQuery('')
    setStateFilter('All states')
    setStatusFilter('All statuses')
    setSortBy('relevance')
    setSortDirection('asc')
    setCurrentPage(1)
    inputRef.current?.focus()
  }
  const hasFilters = stateFilter !== 'All states' || statusFilter !== 'All statuses'
  const suggestions = query.trim() && filtered.length === 0
    ? ['Check the spelling or try fewer words', 'Search using the company number (CIN)', 'Try a previous company name']
    : []

  const changeSort = (value: typeof sortBy) => {
    if (sortBy === value) setSortDirection(current => current === 'asc' ? 'desc' : 'asc')
    else { setSortBy(value); setSortDirection('asc') }
  }

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#" aria-label="FileSure home">
        <span className="brand-mark"><ShieldCheck size={21} strokeWidth={2.4}/></span>
        <span>filesure<span className="brand-dot">.</span></span>
      </a>
      <nav className="nav-links"><a className="nav-active" href="#search">Company search</a><a href="https://filesure.in" target="_blank" rel="noreferrer">About FileSure <ArrowUpRight size={14}/></a></nav>
      <div className="top-note"><span className="live-dot"/> Company records, simplified</div>
    </header>

    <main id="search">
      <section className="hero">
        <div className="eyebrow"><span className="eyebrow-line"/> COMPANY INTELLIGENCE <span className="eyebrow-line"/></div>
        <h1>Find the company<br/><span>behind the name.</span></h1>
        <p className="hero-copy">Search company records by registered name, former name or company number. Get the details you need, without the guesswork.</p>
        <div className="search-wrap">
          <Search className="search-icon" size={22}/>
          <input ref={inputRef} value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') setQuery('') }} placeholder="Enter a company name, old name or CIN..." aria-label="Search company records" maxLength={200}/>
          {query && <button className="clear-search" onClick={() => setQuery('')} aria-label="Clear search"><X size={18}/></button>}
          <span className="search-shortcut"><Command size={12}/> K</span>
          <button className="search-button" onClick={() => inputRef.current?.focus()}>Search <ArrowUpRight size={16}/></button>
        </div>
        <div className="search-hints"><span>Try:</span><button onClick={() => setQuery('Kaveriya Trading')}>Kaveriya Trading</button><i/> <button onClick={() => setQuery('Kaveriya Foods')}>Kaveriya Foods</button><i/> <button onClick={() => setQuery('U63583TN2003PTC100274')}>Company number</button></div>
      </section>

      <section className="stats-grid" aria-label="Directory overview">
        <div className="stat-card"><span className="stat-icon"><Building2 size={17}/></span><div><strong>{loading ? '—' : stats.total}</strong><span>Total companies</span></div></div>
        <div className="stat-card"><span className="stat-icon green"><TrendingUp size={17}/></span><div><strong>{loading ? '—' : stats.active}</strong><span>Active companies</span></div></div>
        <div className="stat-card"><span className="stat-icon purple"><MapPinned size={17}/></span><div><strong>{loading ? '—' : stats.states}</strong><span>States covered</span></div></div>
        <div className="stat-card"><span className="stat-icon amber"><History size={17}/></span><div><strong>{loading ? '—' : stats.renamed}</strong><span>With former names</span></div></div>
      </section>

      <section className="results-section">
        <div className="results-heading">
          <div><div className="section-kicker">DIRECTORY</div><h2>Company records <span className="count-pill">{loading ? '...' : filtered.length}</span></h2><p className="results-subtitle">{query.trim() ? `Results matching “${query.trim().slice(0, 64)}${query.trim().length > 64 ? '…' : ''}”` : 'Browse the company directory and explore registered details.'}</p></div>
          <button className={`filter-toggle ${showFilters || hasFilters ? 'filter-on' : ''}`} onClick={() => setShowFilters(!showFilters)}><SlidersHorizontal size={16}/> Filters {hasFilters && <span className="filter-count">{Number(stateFilter !== 'All states') + Number(statusFilter !== 'All statuses')}</span>} <ChevronDown size={15} className={showFilters ? 'chevron-up' : ''}/></button>
        </div>

        {showFilters && <div className="filter-panel">
          <label>STATE<select value={stateFilter} onChange={e => setStateFilter(e.target.value)}>{states.map(s => <option key={s}>{s}</option>)}</select></label>
          <label>COMPANY STATUS<select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>{['All statuses', 'Active', 'Strike Off', 'Amalgamated', 'Under Liquidation'].map(s => <option key={s}>{s}</option>)}</select></label>
          <button className="reset-button" onClick={reset}><RotateCcw size={14}/> Reset filters</button>
        </div>}

        <div className="table-card">
          {loading ? <div className="empty-state"><div className="empty-icon"><FileSearch/></div><h3>Loading company records</h3><p>Preparing the directory for search.</p></div>
          : loadError ? <div className="empty-state"><div className="empty-icon"><SearchX/></div><h3>We couldn’t load the directory</h3><p>Refresh the page to try again. If the issue continues, check the dataset file.</p></div>
          : filtered.length === 0 ? <div className="empty-state"><div className="empty-icon"><SearchX/></div><h3>No matching companies found</h3><p>Try a different spelling, a shorter name or the company’s CIN.</p><div className="suggestion-list">{suggestions.map(s => <span key={s}><Sparkles size={13}/>{s}</span>)}</div><button className="empty-reset" onClick={reset}>Clear search and filters <ArrowUpRight size={15}/></button></div>
          : <>
            <div className="table-meta">
              <span><span className="result-dot"/> Showing <b>{filtered.length}</b> {filtered.length === 1 ? 'record' : 'records'}</span>
              <label className="sort-control">Sort by
                <select value={sortBy} onChange={e => { setSortBy(e.target.value as typeof sortBy); setSortDirection('asc') }}>
                  <option value="relevance">Relevance</option><option value="name">Company name</option><option value="date">Incorporation date</option><option value="status">Status</option>
                </select>
                {sortBy !== 'relevance' && <button aria-label="Toggle sort direction" onClick={() => setSortDirection(d => d === 'asc' ? 'desc' : 'asc')}><ArrowUpDown size={14}/>{sortDirection === 'asc' ? 'Ascending' : 'Descending'}</button>}
              </label>
            </div>
            <div className="table-scroll"><table><thead><tr><th><button className="th-sort" onClick={() => changeSort('name')}>COMPANY <ArrowUpDown size={12}/></button></th><th>COMPANY NUMBER</th><th>STATE</th><th>STATUS</th><th><button className="th-sort" onClick={() => changeSort('date')}>INCORPORATED <ArrowUpDown size={12}/></button></th><th></th></tr></thead><tbody>
              {paginated.map(c => {
                const matchType = getMatchType(c, query)
                return <tr key={c.company_number} onClick={() => setSelected(c)} tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') setSelected(c) }}>
                  <td><div className="company-cell"><span className="company-avatar"><Building2 size={17}/></span><span><b><Highlight value={c.name} query={query}/></b>{c.old_name && <small>Formerly <Highlight value={c.old_name} query={query}/></small>}<MatchBadge type={matchType}/></span></div></td>
                  <td><span className="cin"><Highlight value={c.company_number} query={query}/></span></td><td><span className="state-cell"><MapPin size={13}/>{c.state}</span></td>
                  <td><span className={`status ${statusClass(c.status)}`}><i/>{c.status}</span></td><td><span className="date-cell">{date(c.incorporated)}</span></td><td><button className="row-open" aria-label={`View ${c.name}`} onClick={e => { e.stopPropagation(); setSelected(c) }}><ArrowUpRight size={16}/></button></td>
                </tr>
              })}
            </tbody></table></div>
            <div className="pagination-bar">
              <div className="pagination-info">
                Showing <b>{filtered.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filtered.length)}</b> of <b>{filtered.length}</b> companies
              </div>
              <div className="pagination-controls">
                <label className="page-size-control">Rows
                  <select value={pageSize} onChange={e => setPageSize(Number(e.target.value))}>
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                  </select>
                  per page
                </label>
                <button className="page-button" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} aria-label="Previous page">Previous</button>
                <span className="page-indicator">Page <b>{currentPage}</b> of <b>{totalPages}</b></span>
                <button className="page-button primary" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} aria-label="Next page">Next</button>
              </div>
            </div>
          </>}
        </div>
        <div className="below-table"><span><ShieldCheck size={14}/> Structured company information for easier discovery</span><span>Search supports registered names, former names and CINs</span></div>
      </section>
    </main>

    <footer><div className="footer-brand"><span className="brand-mark small"><ShieldCheck size={15}/></span> filesure<span className="brand-dot">.</span></div><span>Making company information easier to find.</span><span>© 2026 FileSure India Private Limited</span></footer>

    {selected && <div className="modal-backdrop" onClick={() => setSelected(null)}><section className="detail-modal" role="dialog" aria-modal="true" aria-label="Company details" onClick={e => e.stopPropagation()}>
      <div className="modal-top"><span className="modal-label"><Building2 size={15}/> COMPANY PROFILE</span><button className="modal-close" onClick={() => setSelected(null)} aria-label="Close"><X/></button></div>
      <div className="detail-title"><span className="detail-avatar"><Building2 size={23}/></span><div><h2>{selected.name}</h2><span className={`status ${statusClass(selected.status)}`}><i/>{selected.status}</span></div></div>
      {selected.old_name && <div className="former-name"><span>PREVIOUSLY KNOWN AS</span><b>{selected.old_name}</b></div>}
      <div className="detail-grid">
        <div><span>COMPANY NUMBER</span><b className="detail-cin">{selected.company_number}</b></div>
        <div><span>REGISTERED STATE</span><b>{selected.state}</b></div>
        <div><span>DATE OF INCORPORATION</span><b>{date(selected.incorporated)}</b></div>
        <div><span>PAID-UP CAPITAL</span><b>{money.format(Number(selected.paid_up_capital_inr))}</b></div>
      </div>
      <div className="modal-foot"><ShieldCheck size={15}/> Information from the provided FileSure sample directory.</div>
    </section></div>}
  </div>
}
