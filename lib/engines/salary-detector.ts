// Detects salary-related terms and payroll periods in text fields

const SALARY_KEYWORDS = [
  // English
  'salary', 'payroll', 'pay', 'wage', 'compensation', 'remuneration', 'stipend',
  'earnings', 'income', 'salry', 'sallary', 'slary',
  // German
  'gehalt', 'lohn', 'monatslohn', 'monatsgehalt', 'vergütung', 'verguetung',
  'abrechnung', 'lohnabrechnung', 'gehaltsabrechnung', 'entlohnung',
  'entgelt', 'arbeitslohn', 'tarifgehalt',
]

const MONTH_MAP: Record<string, number> = {
  // English
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, september: 9, sept: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
  // German
  januar: 1, jän: 1, jaen: 1,
  februar: 2,
  märz: 3, maerz: 3,
  mai: 5,
  juni: 6,
  juli: 7,
  oktober: 10,
  dezember: 12,
}

export interface PeriodDetection {
  month: number | null
  year: number | null
  confidence: number
  source: string
}

export interface SalaryDetection {
  isSalary: boolean
  confidence: number
  keywords: string[]
  period: PeriodDetection
  employeeRef: string | null
}

export function detectSalaryPayment(texts: string[]): SalaryDetection {
  const combined = texts.join(' ').toLowerCase()
  const foundKeywords: string[] = []

  for (const kw of SALARY_KEYWORDS) {
    if (combined.includes(kw)) {
      foundKeywords.push(kw)
    }
  }

  const isSalary = foundKeywords.length > 0
  const confidence = isSalary ? Math.min(0.5 + foundKeywords.length * 0.2, 1.0) : 0

  const period = detectPeriod(texts)
  const employeeRef = extractEmployeeRef(texts)

  return { isSalary, confidence, keywords: foundKeywords, period, employeeRef }
}

export function detectPeriod(texts: string[]): PeriodDetection {
  for (const text of texts) {
    // Pattern: "Emp 00128" or "EMP-123" style employee number with Gehalt Month Year
    // Pattern: "Gehalt May 2026" or "Salary May 2026"
    const wordMonth = text.match(/\b([a-zA-ZäöüÄÖÜ]+)\s+(\d{4})\b/gi)
    if (wordMonth) {
      for (const m of wordMonth) {
        const parts = m.trim().split(/\s+/)
        const monthStr = parts[0].toLowerCase()
        const year = parseInt(parts[parts.length - 1])
        if (MONTH_MAP[monthStr] && year >= 2000 && year <= 2100) {
          return { month: MONTH_MAP[monthStr], year, confidence: 0.95, source: text }
        }
      }
    }

    // Pattern: MM/YYYY or MM.YYYY or YYYY-MM
    const numericPattern = text.match(/\b(\d{1,2})[.\/-](\d{4})\b|\b(\d{4})[.\/-](\d{1,2})\b/)
    if (numericPattern) {
      const [, m1, y1, y2, m2] = numericPattern
      const month = parseInt(m1 || m2)
      const year = parseInt(y1 || y2)
      if (month >= 1 && month <= 12 && year >= 2000 && year <= 2100) {
        return { month, year, confidence: 0.85, source: text }
      }
    }

    // Pattern: just year + month word anywhere in string
    for (const [key, val] of Object.entries(MONTH_MAP)) {
      const re = new RegExp(`\\b${key}\\b`, 'i')
      if (re.test(text)) {
        const yearMatch = text.match(/\b(20\d{2})\b/)
        if (yearMatch) {
          return { month: val, year: parseInt(yearMatch[1]), confidence: 0.75, source: text }
        }
      }
    }
  }

  return { month: null, year: null, confidence: 0, source: '' }
}

export function extractEmployeeRef(texts: string[]): string | null {
  for (const text of texts) {
    // "Emp 00128" or "EMP-00128" or "Emp00128"
    const empMatch = text.match(/\bEmp\s*[-#]?\s*(\d{3,6})\b/i)
    if (empMatch) return empMatch[1]

    // "Pers\.-Nr\. 01000" style
    const persMatch = text.match(/\bPers[.\s-]*Nr[.\s]*(\d{3,6})\b/i)
    if (persMatch) return persMatch[1]
  }
  return null
}
