'use client'
import { useState, useEffect } from 'react'

interface ImportedFile {
  id: string
  fileName: string
  fileType: string
  format: string
  status: string
  importedRows: number
  skippedRows: number
  rowCount: number
  createdAt: string
  errorMessage?: string
  company?: { name: string }
}

export default function ImportPage() {
  const [filePath, setFilePath] = useState('')
  const [importing, setImporting] = useState(false)
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null)
  const [files, setFiles] = useState<ImportedFile[]>([])
  const [loading, setLoading] = useState(true)

  const loadFiles = () => {
    fetch('/api/ingest')
      .then(r => r.json())
      .then(setFiles)
      .finally(() => setLoading(false))
  }

  useEffect(() => { loadFiles() }, [])

  const handleImport = async () => {
    if (!filePath.trim()) return
    setImporting(true)
    setResult(null)
    try {
      const res = await fetch('/api/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filePath: filePath.trim() }),
      })
      const data = await res.json()
      setResult(data)
      if (data.success) {
        setFilePath('')
        setTimeout(loadFiles, 1000)
      }
    } finally {
      setImporting(false)
    }
  }

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 700 }}>File Import</h1>
        <p style={{ color: '#64748b', marginTop: '4px' }}>
          Import payroll and bank files. The system auto-classifies and reconciles.
        </p>
      </div>

      {/* Auto Watcher Info */}
      <div style={{
        padding: '16px 20px', borderRadius: '8px', marginBottom: '24px',
        background: '#eff6ff', border: '1px solid #bfdbfe',
      }}>
        <div style={{ fontWeight: 600, color: '#1e40af', marginBottom: '4px' }}>🔄 Automatic File Watcher</div>
        <div style={{ fontSize: '14px', color: '#3730a3' }}>
          The watcher service monitors <strong>D:\</strong> and all subfolders recursively.
          Files are automatically imported, classified, and reconciled without any manual action.<br />
          Start the watcher with: <code style={{ background: '#dbeafe', padding: '2px 6px', borderRadius: '4px' }}>node scripts/watcher.mjs</code>
        </div>
      </div>

      {/* Manual Import */}
      <div className="card" style={{ padding: '20px', marginBottom: '24px' }}>
        <h2 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '16px' }}>Manual File Import</h2>
        <div style={{ display: 'flex', gap: '8px' }}>
          <input
            type="text"
            value={filePath}
            onChange={e => setFilePath(e.target.value)}
            placeholder="e.g. D:\CompanyA\Payroll\lojo_202605.csv"
            style={{
              flex: 1, padding: '10px 12px', border: '1px solid #e2e8f0',
              borderRadius: '6px', fontSize: '14px', fontFamily: 'monospace',
            }}
            onKeyDown={e => e.key === 'Enter' && handleImport()}
          />
          <button
            onClick={handleImport}
            disabled={importing || !filePath.trim()}
            style={{
              padding: '10px 20px', borderRadius: '6px', border: 'none',
              background: importing ? '#94a3b8' : '#1e40af', color: 'white',
              fontSize: '14px', fontWeight: 600, cursor: importing ? 'wait' : 'pointer',
            }}
          >
            {importing ? 'Importing...' : 'Import File'}
          </button>
        </div>
        {result && (
          <div style={{
            marginTop: '12px', padding: '10px 14px', borderRadius: '6px',
            background: result.success ? '#dcfce7' : '#fee2e2',
            color: result.success ? '#166534' : '#991b1b',
            fontSize: '14px',
          }}>
            {result.success ? '✅' : '❌'} {result.message}
          </div>
        )}
      </div>

      {/* Supported Formats */}
      <div className="card" style={{ padding: '20px', marginBottom: '24px' }}>
        <h2 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '12px' }}>Supported File Formats</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
          <FormatCard icon="📄" title="German Payroll (LODAS/DATEV)" desc="lojo_YYYYMM_*.csv — Semicolon-delimited with Pers.-Nr., Name, Auszahlungsbetrag, etc." />
          <FormatCard icon="🏦" title="German Bank Statement" desc="*umsatz*.csv — Sparkasse/DKB format with Buchungstag, Verwendungszweck, Betrag, IBAN" />
          <FormatCard icon="📊" title="Excel Payroll/Bank" desc="*.xlsx / *.xls — Auto-detects header rows and column mappings" />
          <FormatCard icon="📝" title="Generic CSV/TXT" desc="Any CSV or TXT with payroll or bank data — AI-powered column detection" />
        </div>
      </div>

      {/* Import History */}
      <div className="card" style={{ padding: '20px' }}>
        <h2 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '16px' }}>Import History</h2>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '32px', color: '#94a3b8' }}>Loading...</div>
        ) : files.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '32px', color: '#94a3b8' }}>No files imported yet.</div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr>
                {['File', 'Type', 'Company', 'Status', 'Total/Imported/Skipped', 'Date'].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '8px 12px', color: '#64748b', fontWeight: 600, borderBottom: '2px solid #e2e8f0' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {files.map(f => (
                <tr key={f.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '8px 12px', fontFamily: 'monospace', fontSize: '11px', maxWidth: '180px' }}
                    title={f.fileName}>{f.fileName}</td>
                  <td style={{ padding: '8px 12px' }}>
                    <span style={{
                      padding: '2px 8px', borderRadius: '12px', fontSize: '11px', fontWeight: 600,
                      background: f.fileType === 'payroll' ? '#dbeafe' : f.fileType === 'bank' ? '#dcfce7' : '#f1f5f9',
                    }}>{f.fileType}</span>
                  </td>
                  <td style={{ padding: '8px 12px' }}>{f.company?.name || '—'}</td>
                  <td style={{ padding: '8px 12px' }}>
                    <StatusChip s={f.status} />
                    {f.errorMessage && (
                      <div style={{ fontSize: '11px', color: '#dc2626', marginTop: '2px' }} title={f.errorMessage}>
                        {f.errorMessage.slice(0, 50)}...
                      </div>
                    )}
                  </td>
                  <td style={{ padding: '8px 12px', fontFamily: 'monospace', fontSize: '12px' }}>
                    {f.rowCount} / <span style={{ color: '#16a34a' }}>{f.importedRows}</span> / <span style={{ color: '#f59e0b' }}>{f.skippedRows}</span>
                  </td>
                  <td style={{ padding: '8px 12px', color: '#64748b' }}>
                    {new Date(f.createdAt).toLocaleString('de-DE')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

function FormatCard({ icon, title, desc }: { icon: string; title: string; desc: string }) {
  return (
    <div style={{ padding: '14px', borderRadius: '6px', border: '1px solid #e2e8f0', background: '#fafafa' }}>
      <div style={{ fontSize: '20px', marginBottom: '6px' }}>{icon}</div>
      <div style={{ fontWeight: 600, fontSize: '14px', marginBottom: '4px' }}>{title}</div>
      <div style={{ fontSize: '12px', color: '#64748b' }}>{desc}</div>
    </div>
  )
}

function StatusChip({ s }: { s: string }) {
  const m: Record<string, [string, string]> = {
    success: ['#dcfce7', '#166534'], failed: ['#fee2e2', '#991b1b'],
    processing: ['#dbeafe', '#1e40af'], pending: ['#f1f5f9', '#475569'],
    duplicate: ['#fef3c7', '#92400e'],
  }
  const [bg, color] = m[s] || ['#f1f5f9', '#475569']
  return (
    <span style={{ padding: '2px 8px', borderRadius: '12px', background: bg, color, fontSize: '11px', fontWeight: 600 }}>
      {s}
    </span>
  )
}
