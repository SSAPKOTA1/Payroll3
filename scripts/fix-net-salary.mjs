/**
 * Fix net salary values from the raw payroll data
 * Auszahlungsbetrag is the correct net payout amount
 */
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

// Correct values from the uploaded files (Auszahlungsbetrag column)
const CORRECT_NET_SALARIES = {
  // Goethe Hotel (13540)
  '01000': 2827.40,   // Dahal, Bishal
  '01001': 2188.17,   // Pusnei, Inga
  '01002': 2118.75,   // Cheptea, Maria
  '01006': 1460.17,   // Sah, Kush Bikram
  '01007': 2481.11,   // Prajapati, Labin
  '01008': 1310.09,   // Nayak, Ramod
  '01011': 1575.98,   // Shrestha, Niraj
  '01016': 1601.38,   // Bastola, Sushil
  '01018': 1750.00,   // Gutu, Nicolae
  '01022': 1171.45,   // Musleh, Qusay F I
  // NPL Hotelbetriebsgesellschaft (15850)
  '00008': 2440.69,   // Lombardo, Desiree
  '00011': 1852.98,   // Wulfes, Thorsten
  '00041': 1894.41,   // D Aria, Luigi
  '00053': 1509.17,   // Burcali, Sebattin
  '00058': 1856.25,   // Teslaru, Viorica
  '00063': 1672.71,   // Scutaru, Alina
  '01068': 1076.60,   // Magar, Sabnam
  '01069': 1082.79,   // Makalic, Berna
  '01079': 1865.27,   // Begic, Senaida
  '01080': 788.37,    // Pokharel, Arbinda
}

// Mini-job employees (Auszahlungsbetrag = same as Gesamt-Brutto)
const MINIJOB_SALARIES = {
  '01003': 450.00,   // Gutu, Adrian
  '01020': 603.00,   // Dahal, Madan
  '01021': 603.00,   // Shrestha, Mausham
  '00045': 603.00,   // Skoko, Ivan
  '01070': 520.00,   // Beljan, Tomislav
  '01072': 520.00,   // Sapkota, Sudip
}

const ALL_SALARIES = { ...CORRECT_NET_SALARIES, ...MINIJOB_SALARIES }

async function main() {
  const records = await prisma.payrollRecord.findMany({
    where: { payrollMonth: 5, payrollYear: 2026 }
  })

  for (const r of records) {
    const correctNet = ALL_SALARIES[r.employeeNumber]
    if (correctNet !== undefined && r.netSalary !== correctNet) {
      await prisma.payrollRecord.update({
        where: { id: r.id },
        data: { netSalary: correctNet }
      })
      console.log(`Updated ${r.employeeName} (${r.employeeNumber}): ${r.netSalary} → ${correctNet}`)
    }
  }

  console.log('\nRunning cross-company reconciliation with correct salaries...')
}

await main()
await prisma.$disconnect()
