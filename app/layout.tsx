import type { Metadata } from 'next'
import './globals.css'
import { NavSidebar } from '@/components/NavSidebar'

export const metadata: Metadata = {
  title: 'PayrollSync - Enterprise Payroll Reconciliation',
  description: 'Enterprise-grade payroll reconciliation and analytics platform',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <body className="h-full antialiased">
        <div className="flex h-screen overflow-hidden" style={{ background: '#f8fafc' }}>
          <NavSidebar />
          <main className="flex-1 overflow-auto">
            {children}
          </main>
        </div>
      </body>
    </html>
  )
}
