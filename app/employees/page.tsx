'use client'
import { useState, useEffect, useCallback } from 'react'

const MONTHS = ['', 'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December']
const MONTHS_SHORT = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

interface SalaryRow {
  employeeNumber:  string
  employeeName:    string
  companyName:     string
  companyCode:     string
  payrollMonth:    number
  payrollYear:     number
  grossSalary:     number
  netSalary:       number
  tax:             number
  bankAmount:      number | null
  bankDate:        string | null
  bankBeneficiary: string | null
  bankReference:   string | null
  bankCompany:     string | null
  bankPeriodMonth: number | null
  bankPeriodYear:  number | null
  matchScore:      number
  matchMethod:     string
  status:          'paid' | 'underpaid' | 'overpaid' | 'not_paid'
  variance:        number
}

interface Company { id: string; name: string; code: string }

function fmt(n: number) {
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(n)
}

const STATUS_CFG = {
  paid:      { label: 'Paid',       bg: '#dcfce7', color: '#166534', icon: '✅' },
  underpaid: { label: 'Underpaid',  bg: '#fef9c3', color: '#854d0e', icon: '⚠️' },
  overpaid:  { label: 'Overpaid',   bg: '#ffedd5', color: '#9a3412', icon: '⬆️' },
  not_paid:  { label: 'Not Paid',   bg: '#fee2e2', color: '#991b1b', icon: '❌' },
}

export default function EmployeesPage() {
  const [rows, setRows]         = useState<SalaryRow[]>([])
  const [companies, setCompanies] = useState<Company[]>([])
  const [companyId, setCompanyId] = useState('')
  const [month, setMonth]       = useState(5)
  const [year, setYear]         = useState(2026)
  const [search, setSearch]     = useState('')
  const [loading, setLoading]   = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/companies')
      .then(r => r.json())
      .then(d => { setCompanies(Array.isArray(d) ? d : []) })
  }, [])

  const load = useCallback(() => {
    setLoading(true)
    const p = new URLSearchParams({ month: month.toString(), year: year.toString() })
    if (companyId) p.set('companyId', companyId)
    if (search.trim()) p.set('search', search.trim())

    fetch(`/api/employees/salary-status?${p}`)
      .then(r => r.json())
      .then(d => setRows(Array.isArray(d) ? d : []))
      .finally(() => setLoading(false))
  }, [companyId, month, year, search])

  useEffect(() => { load() }, [load])

  // Summary counts
  const counts = { paid: 0, underpaid: 0, overpaid: 0, not_paid: 0 }
  rows.forEach(r => counts[r.status]++)

  const totalPayroll  = rows.reduce((s, r) => s + r.netSalary,        0)
  const totalPaid     = rows.reduce((s, r) => s + (r.bankAmount ?? 0), 0)
  const totalVariance = totalPaid - totalPayroll

  return (
    <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>

      {/* Header */}
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 700, color: '#0f172a' }}>
          Employee Salary Status
        </h1>
        <p style={{ color: '#64748b', marginTop: '4px' }}>
          Payroll amounts vs actual bank payments — auto-detected per employee per month
        </p>
      </div>

      {/* Filters */}
      <div className="card" style={{ padding: '16px 20px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div>
            <label style={lbl}>Company</label>
            <select value={companyId} onChange={e => setCompanyId(e.target.value)}
              style={sel({ minWidth: '200px' })}>
              <option value="">All Companies</option>
              {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label style={lbl}>Month</label>
            <select value={month} onChange={e => setMonth(parseInt(e.target.value))} style={sel()}>
              {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                <option key={m} value={m}>{MONTHS[m]}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={lbl}>Year</label>
            <select value={year} onChange={e => setYear(parseInt(e.target.value))} style={sel()}>
              {[2024, 2025, 2026, 2027].map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <div style={{ flex: 1, minWidth: '180px' }}>
            <label style={lbl}>Search employee</label>
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Name..."
              style={{ ...sel(), width: '100%', boxSizing: 'border-box' as const }} />
          </div>
        </div>
      </div>

      {/* Summary bar */}
      {rows.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '12px', marginBottom: '20px' }}>
          {(Object.keys(STATUS_CFG) as Array<keyof typeof STATUS_CFG>).map(s => {
            const cfg = STATUS_CFG[s]
            return (
              <div key={s} className="card" style={{ padding: '16px', textAlign: 'center' }}>
                <div style={{ fontSize: '22px', marginBottom: '4px' }}>{cfg.icon}</div>
                <div style={{ fontSize: '22px', fontWeight: 700, color: cfg.color }}>{counts[s]}</div>
                <div style={{ fontSize: '12px', color: '#64748b' }}>{cfg.label}</div>
              </div>
            )
          })}
          <div className="card" style={{ padding: '16px', textAlign: 'center' }}>
            <div style={{ fontSize: '22px', marginBottom: '4px' }}>📊</div>
            <div style={{ fontSize: '16px', fontWeight: 700, color: totalVariance > 0.01 ? '#9a3412' : totalVariance < -0.01 ? '#854d0e' : '#166534' }}>
              {totalVariance > 0.01 ? '+' : ''}{fmt(totalVariance)}
            </div>
            <div style={{ fontSize: '12px', color: '#64748b' }}>Net Variance</div>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="card" style={{ overflow: 'hidden' }}>

        {/* Table header totals */}
        {rows.length > 0 && (
          <div style={{ padding: '12px 20px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', gap: '32px', fontSize: '13px' }}>
            <span><b>Total Payroll (Net):</b> <span style={{ color: '#1e40af', fontWeight: 700 }}>{fmt(totalPayroll)}</span></span>
            <span><b>Total Bank Paid:</b> <span style={{ color: '#16a34a', fontWeight: 700 }}>{fmt(totalPaid)}</span></span>
            <span><b>Employees:</b> {rows.length}</span>
            <span><b>Period:</b> {MONTHS[month]} {year}</span>
          </div>
        )}

        {loading ? (
          <div style={{ textAlign: 'center', padding: '60px', color: '#94a3b8' }}>
            <div style={{ fontSize: '32px', marginBottom: '12px' }}>⏳</div>
            Loading salary status...
          </div>
        ) : rows.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px', color: '#94a3b8', fontSize: '14px' }}>
            No payroll records found for {MONTHS[month]} {year}.
            <br />
            <a href="/import" style={{ color: '#3b82f6', marginTop: '8px', display: 'inline-block' }}>
              Import payroll files →
            </a>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead style={{ background: '#f8fafc' }}>
                <tr>
                  <th style={th()}>Employee</th>
                  <th style={th()}>Company</th>
                  <th style={th('right')}>Gross Salary</th>
                  <th style={th('right')}>Net Salary</th>
                  <th style={th('right')}>Tax</th>
                  <th style={th()}>Bank Payment</th>
                  <th style={th('right')}>Paid Amount</th>
                  <th style={th('right')}>Variance</th>
                  <th style={th('center')}>Status</th>
                  <th style={th()}></th>
                </tr>
              </thead>
              <tbody>
                {rows.map(row => {
                  const key = `${row.employeeNumber}-${row.payrollMonth}-${row.payrollYear}`
                  const cfg = STATUS_CFG[row.status]
                  const isOpen = expanded === key

                  return (
                    <>
                      <tr key={key}
                        style={{ borderBottom: '1px solid #f1f5f9', background: isOpen ? '#f8fafc' : 'white' }}
                        onClick={() => setExpanded(isOpen ? null : key)}
                        onMouseOver={e => (e.currentTarget.style.background = '#f8fafc')}
                        onMouseOut={e => (e.currentTarget.style.background = isOpen ? '#f8fafc' : 'white')}
                      >
                        {/* Employee */}
                        <td style={td()}>
                          <div style={{ fontWeight: 600 }}>{row.employeeName}</div>
                          <div style={{ fontSize: '11px', color: '#94a3b8' }}>#{row.employeeNumber}</div>
                        </td>

                        {/* Company */}
                        <td style={td()}>
                          <div style={{ fontSize: '12px' }}>{row.companyName}</div>
                        </td>

                        {/* Gross */}
                        <td style={td('right')}>
                          <span style={{ fontFamily: 'monospace', fontWeight: 600, color: '#0f172a' }}>
                            {fmt(row.grossSalary)}
                          </span>
                        </td>

                        {/* Net */}
                        <td style={td('right')}>
                          <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#1e40af' }}>
                            {fmt(row.netSalary)}
                          </span>
                        </td>

                        {/* Tax */}
                        <td style={td('right')}>
                          <span style={{ fontFamily: 'monospace', fontSize: '12px', color: '#64748b' }}>
                            {fmt(row.tax)}
                          </span>
                        </td>

                        {/* Bank payment info */}
                        <td style={td()}>
                          {row.bankAmount !== null ? (
                            <div>
                              <div style={{ fontSize: '12px', fontWeight: 500 }}>
                                {row.bankBeneficiary || '—'}
                              </div>
                              <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                                {row.bankDate
                                  ? new Date(row.bankDate).toLocaleDateString('de-DE')
                                  : ''}
                                {row.bankPeriodMonth && row.bankPeriodYear
                                  ? ` · ${MONTHS_SHORT[row.bankPeriodMonth]} ${row.bankPeriodYear}`
                                  : ''}
                              </div>
                              {row.bankCompany && row.bankCompany !== row.companyName && (
                                <div style={{ fontSize: '10px', color: '#7c3aed', marginTop: '2px' }}>
                                  via {row.bankCompany}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span style={{ color: '#94a3b8', fontSize: '12px' }}>No payment found</span>
                          )}
                        </td>

                        {/* Paid amount */}
                        <td style={td('right')}>
                          {row.bankAmount !== null ? (
                            <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#16a34a' }}>
                              {fmt(row.bankAmount)}
                            </span>
                          ) : (
                            <span style={{ color: '#94a3b8' }}>—</span>
                          )}
                        </td>

                        {/* Variance */}
                        <td style={td('right')}>
                          {row.bankAmount !== null ? (
                            <span style={{
                              fontFamily: 'monospace', fontSize: '12px', fontWeight: 600,
                              color: Math.abs(row.variance) <= 0.01
                                ? '#16a34a'
                                : row.variance < 0 ? '#854d0e' : '#9a3412',
                            }}>
                              {Math.abs(row.variance) <= 0.01
                                ? '±0.00'
                                : (row.variance > 0 ? '+' : '') + fmt(row.variance)}
                            </span>
                          ) : (
                            <span style={{ color: '#94a3b8', fontFamily: 'monospace', fontSize: '12px' }}>
                              -{fmt(row.netSalary)}
                            </span>
                          )}
                        </td>

                        {/* Status */}
                        <td style={td('center')}>
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', gap: '4px',
                            padding: '4px 10px', borderRadius: '20px',
                            background: cfg.bg, color: cfg.color,
                            fontSize: '12px', fontWeight: 700, whiteSpace: 'nowrap',
                          }}>
                            {cfg.icon} {cfg.label}
                          </span>
                        </td>

                        {/* Expand */}
                        <td style={{ ...td(), color: '#94a3b8', cursor: 'pointer', fontSize: '12px' }}>
                          {isOpen ? '▲' : '▼'}
                        </td>
                      </tr>

                      {/* Expanded detail row */}
                      {isOpen && (
                        <tr key={key + '-detail'} style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                          <td colSpan={10} style={{ padding: '16px 20px' }}>
                            <DetailPanel row={row} />
                          </td>
                        </tr>
                      )}
                    </>
                  )
                })}
              </tbody>

              {/* Footer totals */}
              <tfoot style={{ background: '#f1f5f9', borderTop: '2px solid #e2e8f0' }}>
                <tr>
                  <td colSpan={2} style={{ padding: '10px 12px', fontWeight: 700, fontSize: '13px' }}>
                    TOTAL ({rows.length} employees)
                  </td>
                  <td style={{ ...td('right'), fontWeight: 700 }}>{fmt(rows.reduce((s,r)=>s+r.grossSalary,0))}</td>
                  <td style={{ ...td('right'), fontWeight: 700, color: '#1e40af' }}>{fmt(totalPayroll)}</td>
                  <td style={{ ...td('right'), fontSize: '12px', color: '#64748b' }}>{fmt(rows.reduce((s,r)=>s+r.tax,0))}</td>
                  <td style={td()}></td>
                  <td style={{ ...td('right'), fontWeight: 700, color: '#16a34a' }}>{fmt(totalPaid)}</td>
                  <td style={{
                    ...td('right'), fontWeight: 700,
                    color: Math.abs(totalVariance) <= 0.01 ? '#16a34a' : totalVariance < 0 ? '#854d0e' : '#9a3412',
                  }}>
                    {totalVariance > 0.01 ? '+' : ''}{fmt(totalVariance)}
                  </td>
                  <td colSpan={2} style={{ padding: '10px 12px' }}>
                    <span style={{ fontSize: '12px', color: '#64748b' }}>
                      ✅ {counts.paid} paid · ⚠️ {counts.underpaid} under · ⬆️ {counts.overpaid} over · ❌ {counts.not_paid} missing
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Detail panel shown on row expand ──────────────────────────────────────────
function DetailPanel({ row }: { row: SalaryRow }) {
  const cfg = STATUS_CFG[row.status]

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>

      {/* Payroll block */}
      <div style={{ background: 'white', borderRadius: '8px', padding: '14px', border: '1px solid #e2e8f0' }}>
        <div style={{ fontSize: '12px', fontWeight: 700, color: '#1e40af', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          📋 Payroll Record
        </div>
        <Row label="Employee #"   value={row.employeeNumber} />
        <Row label="Name"         value={row.employeeName} />
        <Row label="Company"      value={row.companyName} />
        <Row label="Period"       value={`${MONTHS[row.payrollMonth]} ${row.payrollYear}`} />
        <hr style={{ border: 'none', borderTop: '1px solid #e2e8f0', margin: '8px 0' }} />
        <Row label="Gross Salary" value={fmt(row.grossSalary)} bold />
        <Row label="Tax"          value={fmt(row.tax)} />
        <Row label="Net Salary"   value={fmt(row.netSalary)} bold blue />
      </div>

      {/* Bank block */}
      <div style={{ background: 'white', borderRadius: '8px', padding: '14px', border: '1px solid #e2e8f0' }}>
        <div style={{ fontSize: '12px', fontWeight: 700, color: '#16a34a', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          🏦 Bank Payment Detected
        </div>
        {row.bankAmount !== null ? (
          <>
            <Row label="Beneficiary"  value={row.bankBeneficiary || '—'} />
            <Row label="Date"         value={row.bankDate ? new Date(row.bankDate).toLocaleDateString('de-DE') : '—'} />
            <Row label="Detected Period" value={row.bankPeriodMonth ? `${MONTHS[row.bankPeriodMonth]} ${row.bankPeriodYear}` : 'unknown'} />
            <Row label="Bank Account" value={row.bankCompany || '—'} />
            <hr style={{ border: 'none', borderTop: '1px solid #e2e8f0', margin: '8px 0' }} />
            <Row label="Amount Paid"  value={fmt(row.bankAmount)} bold green />
            <Row label="Reference"    value={row.bankReference || '—'} small />
          </>
        ) : (
          <div style={{ color: '#94a3b8', fontSize: '13px', padding: '8px 0' }}>
            No salary payment found in bank statements for this employee / period.
          </div>
        )}
      </div>

      {/* Status block */}
      <div style={{ background: 'white', borderRadius: '8px', padding: '14px', border: `2px solid ${cfg.bg}` }}>
        <div style={{ fontSize: '12px', fontWeight: 700, color: '#64748b', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          📊 Reconciliation
        </div>
        <div style={{ textAlign: 'center', padding: '12px', borderRadius: '8px', background: cfg.bg, marginBottom: '12px' }}>
          <div style={{ fontSize: '28px', marginBottom: '4px' }}>{cfg.icon}</div>
          <div style={{ fontSize: '18px', fontWeight: 800, color: cfg.color }}>{cfg.label}</div>
        </div>
        <Row label="Expected (Net)" value={fmt(row.netSalary)} bold blue />
        <Row label="Paid"           value={row.bankAmount !== null ? fmt(row.bankAmount) : '—'} bold green={row.bankAmount !== null} />
        <Row label="Variance"       value={
          row.bankAmount === null
            ? `-${fmt(row.netSalary)} (full amount missing)`
            : Math.abs(row.variance) <= 0.01
              ? '±€0.00 (exact)'
              : `${row.variance > 0 ? '+' : ''}${fmt(row.variance)}`
        } />
        <hr style={{ border: 'none', borderTop: '1px solid #e2e8f0', margin: '8px 0' }} />
        <Row label="Match method"   value={row.matchMethod || 'none'} small />
        <Row label="Match score"    value={`${Math.round(row.matchScore * 100)}%`} />
      </div>
    </div>
  )
}

function Row({ label, value, bold, blue, green, small }: {
  label: string; value: string
  bold?: boolean; blue?: boolean; green?: boolean; small?: boolean
}) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px', gap: '8px' }}>
      <span style={{ fontSize: '11px', color: '#94a3b8', flexShrink: 0 }}>{label}</span>
      <span style={{
        fontSize: small ? '11px' : '13px',
        fontWeight: bold ? 700 : 400,
        color: blue ? '#1e40af' : green ? '#16a34a' : '#0f172a',
        textAlign: 'right', wordBreak: 'break-all',
      }}>{value}</span>
    </div>
  )
}

// ── Style helpers ─────────────────────────────────────────────────────────────
const lbl: React.CSSProperties = {
  display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px',
}

function sel(extra: React.CSSProperties = {}): React.CSSProperties {
  return {
    padding: '8px 12px', border: '1px solid #e2e8f0', borderRadius: '6px',
    fontSize: '13px', background: 'white', ...extra,
  }
}

function th(align: 'left' | 'right' | 'center' = 'left'): React.CSSProperties {
  return {
    textAlign: align, padding: '10px 12px', color: '#64748b', fontWeight: 600,
    borderBottom: '2px solid #e2e8f0', whiteSpace: 'nowrap',
  }
}

function td(align: 'left' | 'right' | 'center' = 'left'): React.CSSProperties {
  return { padding: '10px 12px', textAlign: align, verticalAlign: 'top' }
}
