'use client'
import { usePathname } from 'next/navigation'
import Link from 'next/link'

const NAV_ITEMS = [
  { href: '/', icon: '📊', label: 'Dashboard' },
  { href: '/companies', icon: '🏢', label: 'Companies' },
  { href: '/employees', icon: '👥', label: 'Employees' },
  { href: '/payroll', icon: '💰', label: 'Payroll Records' },
  { href: '/bank', icon: '🏦', label: 'Bank Transactions' },
  { href: '/reconciliation', icon: '🔄', label: 'Reconciliation' },
  { href: '/import', icon: '📥', label: 'Import Files' },
  { href: '/reports', icon: '📋', label: 'Reports' },
  { href: '/audit', icon: '📜', label: 'Audit Trail' },
]

export function NavSidebar() {
  const pathname = usePathname()

  return (
    <aside style={{
      width: '240px', minWidth: '240px',
      background: '#1e293b', color: 'white',
      display: 'flex', flexDirection: 'column',
    }}>
      <div style={{ padding: '20px 16px', borderBottom: '1px solid #334155' }}>
        <div style={{ fontSize: '18px', fontWeight: 700, color: '#60a5fa' }}>💼 PayrollSync</div>
        <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>Enterprise Reconciliation</div>
      </div>
      <nav style={{ padding: '8px 0', flex: 1, overflowY: 'auto' }}>
        {NAV_ITEMS.map(item => {
          const active = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href))
          return (
            <Link key={item.href} href={item.href} style={{
              display: 'flex', alignItems: 'center', gap: '10px',
              padding: '10px 16px', color: active ? 'white' : '#94a3b8',
              textDecoration: 'none', fontSize: '14px',
              background: active ? '#334155' : 'transparent',
              borderLeft: active ? '3px solid #60a5fa' : '3px solid transparent',
            }}>
              <span style={{ fontSize: '16px' }}>{item.icon}</span>
              {item.label}
            </Link>
          )
        })}
      </nav>
      <div style={{ padding: '12px 16px', borderTop: '1px solid #334155', fontSize: '11px', color: '#475569' }}>
        v1.0.0 · Enterprise Edition
      </div>
    </aside>
  )
}
