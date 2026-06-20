// Intelligent column detection for payroll and bank files

export interface ColumnMapping {
  sourceColumn: string
  targetField: string
  confidence: number
}

// Payroll field matchers
const PAYROLL_FIELD_PATTERNS: Record<string, RegExp[]> = {
  employeeNumber: [/pers\.?-?nr/i, /personalnummer/i, /emp\.?-?id/i, /employee.?id/i, /staff.?id/i, /mitarbeiter.?nr/i],
  employeeName: [/^name$/i, /mitarbeiter.?name/i, /employee.?name/i, /full.?name/i, /beschäftigter/i],
  firstName: [/vorname/i, /first.?name/i, /forename/i],
  lastName: [/nachname/i, /familienname/i, /last.?name/i, /surname/i],
  department: [/abteilung/i, /department/i, /kostenstelle.?name/i, /dept/i],
  grossSalary: [/gesamt.?brutto/i, /brutto.?bezüge/i, /gross.?salary/i, /gross.?pay/i, /bruttolohn/i, /bruttogehalt/i],
  netSalary: [/auszahlungsbetrag/i, /nettobezüge/i, /net.?salary/i, /net.?pay/i, /nettolohn/i, /nettogehalt/i, /ausgezahlt/i],
  tax: [/lohnsteuer/i, /income.?tax/i, /steuer(?!.?brutto)/i],
  socialSecurity: [/sozialversicherung/i, /social.?security/i, /sv.?beitrag/i],
  pensionEmployee: [/rv.?beitrag.?an\b/i, /rentenversicherung.?an/i, /pension.?employee/i],
  pensionEmployer: [/rv.?beitrag.?ag\b/i, /rentenversicherung.?ag/i, /pension.?employer/i],
  iban: [/iban/i, /kontonummer/i, /bank.?account/i],
  costCenter: [/kostenstelle/i, /cost.?center/i, /profit.?center/i],
}

// Bank field matchers
const BANK_FIELD_PATTERNS: Record<string, RegExp[]> = {
  accountIban: [/auftragskonto/i, /account.?iban/i, /eigene.?iban/i, /from.?account/i],
  transactionDate: [/buchungstag/i, /booking.?date/i, /valuta.?datum/i, /transaction.?date/i, /datum/i],
  bookingText: [/buchungstext/i, /booking.?text/i, /transaction.?type/i, /art/i],
  reference: [/verwendungszweck/i, /reference/i, /purpose/i, /beschreibung/i, /description/i, /betreff/i],
  beneficiaryName: [/beguenstigter/i, /zahlungspflichtiger/i, /beneficiary/i, /counterparty/i, /empfänger/i, /name/i],
  iban: [/kontonummer.?iban/i, /iban.*kontonummer/i, /^iban$/i, /counterparty.?iban/i],
  bic: [/bic.*swift/i, /swift/i, /^bic$/i],
  amount: [/^betrag$/i, /amount/i, /summe/i, /wert/i],
  currency: [/waehrung/i, /währung/i, /^currency$/i, /^curr$/i],
}

export function detectPayrollColumns(headers: string[]): ColumnMapping[] {
  return detectColumns(headers, PAYROLL_FIELD_PATTERNS)
}

export function detectBankColumns(headers: string[]): ColumnMapping[] {
  return detectColumns(headers, BANK_FIELD_PATTERNS)
}

function detectColumns(headers: string[], patterns: Record<string, RegExp[]>): ColumnMapping[] {
  const mappings: ColumnMapping[] = []
  const usedTargets = new Set<string>()

  for (const header of headers) {
    const clean = header.trim().replace(/^["']|["']$/g, '')
    let bestField: string | null = null
    let bestScore = 0

    for (const [field, regexes] of Object.entries(patterns)) {
      if (usedTargets.has(field)) continue
      for (const re of regexes) {
        if (re.test(clean)) {
          // Earlier patterns have higher confidence
          const idx = regexes.indexOf(re)
          const score = 1 - idx * 0.05
          if (score > bestScore) {
            bestScore = score
            bestField = field
          }
          break
        }
      }
    }

    if (bestField && bestScore > 0) {
      mappings.push({ sourceColumn: clean, targetField: bestField, confidence: bestScore })
      usedTargets.add(bestField)
    }
  }

  return mappings
}

// Extract company info from payroll file header lines (before data rows)
export function extractPayrollMeta(lines: string[]): { companyName?: string; period?: string; companyCode?: string } {
  const result: { companyName?: string; period?: string; companyCode?: string } = {}

  for (const line of lines.slice(0, 5)) {
    // "0001595 / 13540 Goethe Hotel Münster GmbH"
    const companyMatch = line.match(/^(\d+)\s*\/\s*(\d+)\s+(.+)$/)
    if (companyMatch) {
      result.companyCode = companyMatch[2]
      result.companyName = companyMatch[3].trim().replace(/;$/, '').trim()
    }

    // "Mai 2026" or "May 2026"
    const periodMatch = line.match(/\b(Jan|Feb|Mar|Apr|Mai|May|Jun|Jul|Aug|Sep|Oct|Nov|Dez|Dec|Januar|Februar|März|April|Juni|Juli|August|September|Oktober|November|Dezember)\w*\s+(20\d{2})\b/i)
    if (periodMatch) {
      result.period = `${periodMatch[1]} ${periodMatch[2]}`
    }
  }

  return result
}
