import * as fs from 'fs'
import * as path from 'path'
import { prisma } from '@/lib/prisma'
import { parseFile } from '@/lib/engines/file-parser'
import { classifyFile } from '@/lib/engines/file-classifier'
import { importPayrollRows } from '@/lib/engines/payroll-importer'
import { importBankRows } from '@/lib/engines/bank-importer'
import { extractPayrollMeta } from '@/lib/engines/column-detector'

const SUPPORTED_EXTENSIONS = ['.csv', '.xlsx', '.xls', '.txt']

export async function ingestFile(
  filePath: string,
  defaultCompanyId?: string
): Promise<{ success: boolean; message: string; fileId?: string }> {
  const ext = path.extname(filePath).toLowerCase()
  if (!SUPPORTED_EXTENSIONS.includes(ext)) {
    return { success: false, message: `Unsupported extension: ${ext}` }
  }

  if (!fs.existsSync(filePath)) {
    return { success: false, message: `File not found: ${filePath}` }
  }

  try {
    const parsed = await parseFile(filePath)

    // Check if already imported
    const existing = await prisma.importedFile.findUnique({
      where: { fileHash: parsed.fileHash },
    })
    if (existing) {
      return { success: false, message: `Already imported: ${existing.fileName}`, fileId: existing.id }
    }

    // Classify file
    const classification = classifyFile(
      parsed.fileName,
      path.dirname(filePath),
      parsed.headers,
      parsed.rows.slice(0, 5).map(r => Object.values(r).join(' '))
    )

    // Determine company
    let companyId = defaultCompanyId
    if (classification.type === 'payroll') {
      const meta = extractPayrollMeta(parsed.headerLines.concat([parsed.rawLines[0] || '']))
      if (meta.companyCode) {
        const co = await prisma.company.findFirst({ where: { code: meta.companyCode } })
        if (co) companyId = co.id
        else if (meta.companyName) {
          const created = await prisma.company.create({
            data: { code: meta.companyCode, name: meta.companyName },
          })
          companyId = created.id
        }
      }
    }

    if (!companyId) {
      // Create a default company if none exists
      const defaultCo = await prisma.company.findFirst()
      if (defaultCo) companyId = defaultCo.id
      else {
        const created = await prisma.company.create({
          data: { code: 'DEFAULT', name: 'Default Company' },
        })
        companyId = created.id
      }
    }

    // Create import record
    const importedFile = await prisma.importedFile.create({
      data: {
        companyId,
        fileName: parsed.fileName,
        filePath,
        fileSize: parsed.fileSize,
        fileHash: parsed.fileHash,
        fileType: classification.type,
        format: parsed.format,
        status: 'processing',
        rowCount: parsed.rows.length,
      },
    })

    let result = { imported: 0, skipped: 0, errors: [] as string[] }

    if (classification.type === 'payroll') {
      result = await importPayrollRows(parsed.rows, parsed.headerLines, companyId, importedFile.id)
    } else if (classification.type === 'bank') {
      result = await importBankRows(parsed.rows, companyId, importedFile.id)
    }

    await prisma.importedFile.update({
      where: { id: importedFile.id },
      data: {
        status: result.errors.length === 0 ? 'success' : 'failed',
        importedRows: result.imported,
        skippedRows: result.skipped,
        errorMessage: result.errors.join('\n') || null,
        processedAt: new Date(),
      },
    })

    // Move file
    const destDir = result.errors.length === 0
      ? process.env.PROCESSED_PATH || path.join(path.dirname(filePath), 'Processed')
      : process.env.FAILED_PATH || path.join(path.dirname(filePath), 'Failed')

    try {
      if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true })
      const destPath = path.join(destDir, parsed.fileName)
      fs.copyFileSync(filePath, destPath)
      await prisma.importedFile.update({
        where: { id: importedFile.id },
        data: { movedTo: destPath },
      })
    } catch {
      // Non-critical: moving file failed
    }

    await prisma.auditLog.create({
      data: {
        action: 'FILE_IMPORTED',
        entity: 'ImportedFile',
        entityId: importedFile.id,
        details: JSON.stringify({
          fileName: parsed.fileName,
          type: classification.type,
          imported: result.imported,
          skipped: result.skipped,
        }),
      },
    })

    return {
      success: true,
      message: `Imported ${result.imported} rows, skipped ${result.skipped}`,
      fileId: importedFile.id,
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    return { success: false, message: `Import error: ${msg}` }
  }
}
