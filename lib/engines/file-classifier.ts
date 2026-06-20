// Intelligent file classification: payroll vs bank vs unknown

export type FileClassification = 'payroll' | 'bank' | 'unknown'

interface ClassificationSignal {
  weight: number
  reason: string
}

const PAYROLL_FILENAME_PATTERNS = [
  /lojo/i, /payroll/i, /lohnabrechnung/i, /gehaltsabrechnung/i,
  /lohn/i, /gehalt/i, /salary/i, /pay_?roll/i, /abrechnung/i,
]

const BANK_FILENAME_PATTERNS = [
  /umsatz/i, /kontoauszug/i, /bank/i, /transaction/i, /statement/i,
  /buchung/i, /konto/i, /transfer/i,
]

const PAYROLL_HEADER_PATTERNS = [
  /pers\.?-?nr/i, /pers\.?\s*nr/i, /personalnummer/i, /mitarbeiter/i,
  /lohnsteuer/i, /sozialversicherung/i, /brutto/i, /netto/i, /gesamt.?brutto/i,
  /auszahlungsbetrag/i, /steuer.?brutto/i, /kv.?beitrag/i, /rv.?beitrag/i,
  /employee.?id/i, /emp.?id/i, /gross.?salary/i, /net.?salary/i, /department/i,
]

const BANK_HEADER_PATTERNS = [
  /auftragskonto/i, /buchungstag/i, /valutadatum/i, /verwendungszweck/i,
  /beguenstigter/i, /kontonummer.?iban/i, /bic.*swift/i, /betrag/i,
  /buchungstext/i, /transaction.?id/i, /beneficiary/i, /iban/i,
  /transfer.?date/i, /amount/i,
]

const PAYROLL_DATA_PATTERNS = [
  /\b\d{5}\s*;\s*[A-ZÄÖÜ][a-zäöü]+,\s*[A-ZÄÖÜ]/,  // "01000;Dahal, Bishal"
  /\bPers\.?-?Nr\b/i,
]

const BANK_DATA_PATTERNS = [
  /DE\d{2}[A-Z0-9]{18}/,  // IBAN
  /ECHTZEIT-UEBERWEISUNG/i,
  /GUTSCHR\.\s*UEBERWEISUNG/i,
  /FOLGELASTSCHRIFT/i,
  /ONLINE-UEBERWEISUNG/i,
]

export function classifyFile(
  fileName: string,
  folderPath: string,
  headers: string[],
  sampleRows: string[]
): { type: FileClassification; confidence: number; reasons: string[] } {
  const payrollScore: ClassificationSignal[] = []
  const bankScore: ClassificationSignal[] = []

  // File name signals
  for (const p of PAYROLL_FILENAME_PATTERNS) {
    if (p.test(fileName)) payrollScore.push({ weight: 3, reason: `filename matches ${p}` })
  }
  for (const p of BANK_FILENAME_PATTERNS) {
    if (p.test(fileName)) bankScore.push({ weight: 3, reason: `filename matches ${p}` })
  }

  // Folder path signals
  for (const p of PAYROLL_FILENAME_PATTERNS) {
    if (p.test(folderPath)) payrollScore.push({ weight: 1, reason: `folder matches ${p}` })
  }
  for (const p of BANK_FILENAME_PATTERNS) {
    if (p.test(folderPath)) bankScore.push({ weight: 1, reason: `folder matches ${p}` })
  }

  // Header signals
  const headerStr = headers.join(' ')
  for (const p of PAYROLL_HEADER_PATTERNS) {
    if (p.test(headerStr)) payrollScore.push({ weight: 2, reason: `header matches ${p}` })
  }
  for (const p of BANK_HEADER_PATTERNS) {
    if (p.test(headerStr)) bankScore.push({ weight: 2, reason: `header matches ${p}` })
  }

  // Data pattern signals
  const sampleStr = sampleRows.join('\n')
  for (const p of PAYROLL_DATA_PATTERNS) {
    if (p.test(sampleStr)) payrollScore.push({ weight: 4, reason: `data matches payroll pattern` })
  }
  for (const p of BANK_DATA_PATTERNS) {
    if (p.test(sampleStr)) bankScore.push({ weight: 4, reason: `data matches bank pattern` })
  }

  const pTotal = payrollScore.reduce((s, x) => s + x.weight, 0)
  const bTotal = bankScore.reduce((s, x) => s + x.weight, 0)
  const total = pTotal + bTotal

  if (total === 0) return { type: 'unknown', confidence: 0, reasons: ['no signals found'] }

  if (pTotal > bTotal) {
    return {
      type: 'payroll',
      confidence: Math.min(pTotal / (total + 1), 0.99),
      reasons: payrollScore.map(s => s.reason),
    }
  } else {
    return {
      type: 'bank',
      confidence: Math.min(bTotal / (total + 1), 0.99),
      reasons: bankScore.map(s => s.reason),
    }
  }
}
