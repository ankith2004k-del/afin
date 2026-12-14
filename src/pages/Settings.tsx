
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Upload,
  Wallet,
} from 'lucide-react'
import { db, type Transaction } from '../db'

const DEFAULT_MONTH = new Date().toISOString().slice(0, 7)
const BACKUP_FORMAT = 'afin-backup'
const BACKUP_VERSION = 1

interface BackupFile {
  format: typeof BACKUP_FORMAT
  version: number
  exportedAt: string
  transactions: Transaction[]
}

const panelStyle = {
  background: 'var(--panel)',
  border: '1px solid var(--border)',
  borderRadius: '16px',
  padding: '22px',
}

const inputStyle = {
  width: '100%',
  padding: '12px 14px',
  borderRadius: '10px',
  border: '1px solid var(--border)',
  background: 'var(--app-bg)',
  color: 'var(--text-primary)',
  fontSize: '14px',
  outline: 'none',
  boxSizing: 'border-box' as const,
}

const buttonStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '8px',
  padding: '12px 16px',
  borderRadius: '10px',
  border: 'none',
  background: 'var(--accent)',
  color: '#172016',
  fontWeight: 600,
  fontSize: '14px',
  cursor: 'pointer',
}

const secondaryButtonStyle = {
  ...buttonStyle,
  background: 'var(--app-bg)',
  color: 'var(--text-primary)',
  border: '1px solid var(--border)',
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount)
}

function formatMonth(month: string) {
  const [year, monthNumber] = month.split('-').map(Number)

  return new Date(year, monthNumber - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  })
}

function escapeCsv(value: string | number | undefined) {
  const text = String(value ?? '')
  return `"${text.replace(/"/g, '""')}"`
}

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()

  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function isValidTransaction(value: unknown): value is Transaction {
  if (typeof value !== 'object' || value === null) return false

  const item = value as Record<string, unknown>

  return (
    (item.id === undefined ||
      (typeof item.id === 'number' &&
        Number.isSafeInteger(item.id) &&
        item.id > 0)) &&
    typeof item.title === 'string' &&
    item.title.trim().length > 0 &&
    typeof item.amount === 'number' &&
    Number.isFinite(item.amount) &&
    item.amount >= 0 &&
    (item.type === 'income' || item.type === 'expense') &&
    typeof item.category === 'string' &&
    typeof item.date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
    !Number.isNaN(Date.parse(item.date)) &&
    (item.notes === undefined || typeof item.notes === 'string') &&
    typeof item.createdAt === 'string' &&
    !Number.isNaN(Date.parse(item.createdAt))
  )
}

function transactionFingerprint(transaction: Transaction) {
  return JSON.stringify([
    transaction.title.trim(),
    transaction.amount,
    transaction.type,
    transaction.category,
    transaction.date,
    transaction.notes ?? '',
    transaction.createdAt,
  ])
}

function isValidBackup(value: unknown): value is BackupFile {
  if (typeof value !== 'object' || value === null) return false

  const backup = value as Record<string, unknown>

  return (
    backup.format === BACKUP_FORMAT &&
    backup.version === BACKUP_VERSION &&
    typeof backup.exportedAt === 'string' &&
    !Number.isNaN(Date.parse(backup.exportedAt)) &&
    Array.isArray(backup.transactions) &&
    backup.transactions.every(isValidTransaction)
  )
}

export default function Settings() {
  const [month, setMonth] = useState(DEFAULT_MONTH)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  async function refreshTransactions() {
    const saved = await db.transactions.toArray()
    setTransactions(saved)
  }

  useEffect(() => {
    let active = true

    async function loadTransactions() {
      try {
        const saved = await db.transactions.toArray()

        if (active) {
          setTransactions(saved)
        }
      } catch (err) {
        console.error('Could not load transactions:', err)

        if (active) {
          setError('Could not load your transactions. Please refresh and try again.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadTransactions()

    return () => {
      active = false
    }
  }, [])

  const monthlyTransactions = useMemo(
    () =>
      transactions
        .filter((transaction) => transaction.date?.startsWith(month))
        .sort((a, b) => {
          const dateComparison = b.date.localeCompare(a.date)
          return dateComparison || a.title.localeCompare(b.title)
        }),
    [transactions, month],
  )

  const totalIncome = monthlyTransactions
    .filter((transaction) => transaction.type === 'income')
    .reduce((total, transaction) => total + transaction.amount, 0)

  const totalExpenses = monthlyTransactions
    .filter((transaction) => transaction.type === 'expense')
    .reduce((total, transaction) => total + transaction.amount, 0)

  const netCashFlow = totalIncome - totalExpenses

  function handleExportCsv() {
    setError('')
    setSuccess('')

    try {
      const rows: (string | number)[][] = [
        ['AFIN Monthly Financial Report'],
        ['Report month', formatMonth(month)],
        ['Total income (INR)', totalIncome.toFixed(2)],
        ['Total expenses (INR)', totalExpenses.toFixed(2)],
        ['Net cash flow (INR)', netCashFlow.toFixed(2)],
        ['Number of transactions', monthlyTransactions.length],
        [],
        [
          'Date',
          'Transaction name',
          'Type',
          'Category',
          'Income (INR)',
          'Expense (INR)',
          'Net cash flow (INR)',
          'Notes',
        ],
      ]

      for (const transaction of [...monthlyTransactions].reverse()) {
        const isIncome = transaction.type === 'income'

        rows.push([
          transaction.date,
          transaction.title,
          transaction.type,
          transaction.category,
          isIncome ? transaction.amount.toFixed(2) : '0.00',
          isIncome ? '0.00' : transaction.amount.toFixed(2),
          (isIncome ? transaction.amount : -transaction.amount).toFixed(2),
          transaction.notes ?? '',
        ])
      }

      const csv = rows
        .map((row) => row.map(escapeCsv).join(','))
        .join('\r\n')

      downloadFile(
        '\uFEFF' + csv,
        `AFIN_Report_${month}.csv`,
        'text/csv;charset=utf-8;',
      )

      setSuccess(`Your ${formatMonth(month)} CSV report was prepared.`)
    } catch (err) {
      console.error('CSV export failed:', err)
      setError('Could not export the CSV report. Please try again.')
    }
  }

  async function handleExportBackup() {
    setBusy(true)
    setError('')
    setSuccess('')

    try {
      const allTransactions = await db.transactions.toArray()

      const backup: BackupFile = {
        format: BACKUP_FORMAT,
        version: BACKUP_VERSION,
        exportedAt: new Date().toISOString(),
        transactions: allTransactions,
      }

      const date = new Date().toISOString().slice(0, 10)

      downloadFile(
        JSON.stringify(backup, null, 2),
        `AFIN_Backup_${date}.json`,
        'application/json;charset=utf-8;',
      )

      setSuccess(
        `Full backup prepared with ${allTransactions.length} transaction(s). Save the downloaded file somewhere safe.`,
      )
    } catch (err) {
      console.error('Backup export failed:', err)
      setError('Could not create your backup. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function handleRestoreBackup(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0]

    // Allow the same file to be selected again after an import.
    event.target.value = ''

    if (!file) return

    setBusy(true)
    setError('')
    setSuccess('')

    try {
      if (file.size > 25 * 1024 * 1024) {
        throw new Error('The backup file is larger than 25 MB.')
      }

      const content = await file.text()
      let parsed: unknown

      try {
        parsed = JSON.parse(content)
      } catch {
        throw new Error('This file is not valid JSON.')
      }

      if (!isValidBackup(parsed)) {
        throw new Error(
          'This is not a valid AFIN backup, or its version is unsupported. No records were imported.',
        )
      }

      const backupTransactions = parsed.transactions

      const existingTransactions = await db.transactions.toArray()
      const existingFingerprints = new Set(
        existingTransactions.map(transactionFingerprint),
      )
      const seenFingerprints = new Set<string>()
      const uniqueCandidates: Transaction[] = []

      for (const transaction of backupTransactions) {
        const fingerprint = transactionFingerprint(transaction)

        if (
          existingFingerprints.has(fingerprint) ||
          seenFingerprints.has(fingerprint)
        ) {
          continue
        }

        seenFingerprints.add(fingerprint)
        uniqueCandidates.push(transaction)
      }

      if (uniqueCandidates.length === 0) {
        setSuccess(
          `Restore complete: no new transactions to import. All ${backupTransactions.length} backup transaction(s) were already present or duplicated.`,
        )
        return
      }

      const importedCount = await db.transaction(
        'rw',
        db.transactions,
        async () => {
          let count = 0

          for (const transaction of uniqueCandidates) {
            const record: Transaction = { ...transaction }

            if (record.id !== undefined) {
              const idAlreadyUsed = await db.transactions.get(record.id)

              if (idAlreadyUsed) {
                // Preserve the existing record; assign a fresh ID to this
                // different transaction from the backup.
                delete record.id
              }
            }

            await db.transactions.add(record)
            count++
          }

          return count
        },
      )

      await refreshTransactions()

      setSuccess(
        `Restore successful: imported ${importedCount} new transaction(s). Existing records were kept, and duplicates were skipped.`,
      )
    } catch (err) {
      console.error('Backup restore failed:', err)

      setError(
        err instanceof Error
          ? err.message
          : 'Could not restore this backup. Your existing records were not intentionally replaced.',
      )

      try {
        await refreshTransactions()
      } catch (refreshError) {
        console.error('Could not refresh transactions:', refreshError)
      }
    } finally {
      setBusy(false)
    }
  }

  const summaryCards = [
    {
      label: 'Total income',
      amount: totalIncome,
      icon: TrendingUp,
      color: 'var(--positive)',
    },
    {
      label: 'Total expenses',
      amount: totalExpenses,
      icon: TrendingDown,
      color: 'var(--negative)',
    },
    {
      label: 'Net cash flow',
      amount: netCashFlow,
      icon: Wallet,
      color: netCashFlow >= 0 ? 'var(--positive)' : 'var(--negative)',
    },
  ]

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
        color: 'var(--text-primary)',
      }}
    >
      <div>
        <h1 style={{ fontSize: '26px', fontWeight: 700, margin: 0 }}>
          Settings
        </h1>
        <p
          style={{
            color: 'var(--text-secondary)',
            marginTop: '8px',
            fontSize: '14px',
          }}
        >
          Export your monthly reports and protect your financial records.
        </p>
      </div>

      <section style={panelStyle}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            marginBottom: '8px',
          }}
        >
          <FileSpreadsheet size={22} color="var(--accent)" />
          <h2 style={{ fontSize: '18px', margin: 0, fontWeight: 650 }}>
            Monthly financial report
          </h2>
        </div>

        <p
          style={{
            color: 'var(--text-secondary)',
            fontSize: '14px',
            lineHeight: 1.6,
            margin: '0 0 22px',
          }}
        >
          Select a month to view your actual recorded income, expenses, and
          cash flow. Export the report as a CSV file for Excel.
        </p>

        <label
          htmlFor="report-month"
          style={{
            display: 'block',
            fontSize: '13px',
            color: 'var(--text-secondary)',
            marginBottom: '8px',
          }}
        >
          Select report month
        </label>

        <div style={{ maxWidth: '360px', marginBottom: '24px', position: 'relative' }}>
          <CalendarDays
            size={18}
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-secondary)',
              pointerEvents: 'none',
            }}
          />
          <input
            id="report-month"
            type="month"
            value={month}
            max={DEFAULT_MONTH}
            onChange={(event) => {
              setMonth(event.target.value)
              setSuccess('')
              setError('')
            }}
            style={{ ...inputStyle, paddingLeft: '40px' }}
          />
        </div>

        {loading ? (
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
            Loading your financial records...
          </p>
        ) : (
          <>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
                gap: '14px',
                marginBottom: '22px',
              }}
            >
              {summaryCards.map((card) => {
                const Icon = card.icon

                return (
                  <div
                    key={card.label}
                    style={{
                      background: 'var(--app-bg)',
                      border: '1px solid var(--border)',
                      borderRadius: '12px',
                      padding: '18px',
                      minWidth: 0,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        color: 'var(--text-secondary)',
                        fontSize: '13px',
                        marginBottom: '12px',
                      }}
                    >
                      <Icon size={17} color={card.color} />
                      {card.label}
                    </div>

                    <div
                      style={{
                        color: card.color,
                        fontSize: 'clamp(18px, 3vw, 24px)',
                        fontWeight: 700,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {formatCurrency(card.amount)}
                    </div>
                  </div>
                )
              })}
            </div>

            <div
              style={{
                borderTop: '1px solid var(--border)',
                paddingTop: '18px',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '16px',
              }}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: '14px' }}>
                  {formatMonth(month)}
                </div>
                <div
                  style={{
                    color: 'var(--text-secondary)',
                    fontSize: '13px',
                    marginTop: '5px',
                  }}
                >
                  {monthlyTransactions.length}{' '}
                  {monthlyTransactions.length === 1
                    ? 'transaction'
                    : 'transactions'}{' '}
                  recorded
                </div>
              </div>

              <button
                type="button"
                onClick={handleExportCsv}
                disabled={busy}
                style={{ ...buttonStyle, opacity: busy ? 0.65 : 1 }}
              >
                <Download size={17} />
                Export monthly CSV
              </button>
            </div>

            {monthlyTransactions.length === 0 && (
              <p
                style={{
                  color: 'var(--text-secondary)',
                  fontSize: '13px',
                  lineHeight: 1.6,
                  marginTop: '16px',
                }}
              >
                No transactions were found for this month. You can still export
                a report showing zero totals.
              </p>
            )}
          </>
        )}
      </section>

      <section style={panelStyle}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            marginBottom: '8px',
          }}
        >
          <ShieldCheck size={22} color="var(--accent)" />
          <h2 style={{ fontSize: '18px', margin: 0, fontWeight: 650 }}>
            Full backup and restore
          </h2>
        </div>

        <p
          style={{
            color: 'var(--text-secondary)',
            fontSize: '14px',
            lineHeight: 1.7,
            margin: '0 0 20px',
          }}
        >
          Back up every saved transaction in a JSON file. If you need to
          restore it later, AFIN validates the file and merges new records
          without deliberately replacing existing ones.
        </p>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '14px',
          }}
        >
          <div
            style={{
              background: 'var(--app-bg)',
              border: '1px solid var(--border)',
              borderRadius: '12px',
              padding: '18px',
            }}
          >
            <FileJson size={22} color="var(--accent)" />
            <h3 style={{ fontSize: '15px', margin: '12px 0 6px' }}>
              Export full backup
            </h3>
            <p
              style={{
                color: 'var(--text-secondary)',
                fontSize: '13px',
                lineHeight: 1.6,
                margin: '0 0 16px',
              }}
            >
              Download all {transactions.length} currently saved transaction(s),
              including their IDs and notes.
            </p>
            <button
              type="button"
              onClick={handleExportBackup}
              disabled={busy || loading}
              style={{
                ...buttonStyle,
                width: '100%',
                opacity: busy || loading ? 0.65 : 1,
              }}
            >
              <Download size={17} />
              Download JSON backup
            </button>
          </div>

          <div
            style={{
              background: 'var(--app-bg)',
              border: '1px solid var(--border)',
              borderRadius: '12px',
              padding: '18px',
            }}
          >
            <Upload size={22} color="var(--accent)" />
            <h3 style={{ fontSize: '15px', margin: '12px 0 6px' }}>
              Restore a backup
            </h3>
            <p
              style={{
                color: 'var(--text-secondary)',
                fontSize: '13px',
                lineHeight: 1.6,
                margin: '0 0 16px',
              }}
            >
              Choose an AFIN JSON backup. Matching transactions are skipped;
              existing records are retained.
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleRestoreBackup}
              disabled={busy || loading}
              style={{ display: 'none' }}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy || loading}
              style={{
                ...secondaryButtonStyle,
                width: '100%',
                opacity: busy || loading ? 0.65 : 1,
              }}
            >
              <Upload size={17} />
              {busy ? 'Please wait...' : 'Choose backup file'}
            </button>
          </div>
        </div>

        <div
          style={{
            marginTop: '18px',
            padding: '14px',
            borderRadius: '10px',
            background: 'var(--app-bg)',
            border: '1px solid var(--border)',
            color: 'var(--text-secondary)',
            fontSize: '13px',
            lineHeight: 1.7,
          }}
        >
          <strong style={{ color: 'var(--text-primary)' }}>
            Important:
          </strong>{' '}
          Keep backup files somewhere separate from your browser, such as a
          secure folder or external drive. Restore merges records; it does not
          delete existing transactions. Duplicate detection uses transaction
          details, so two genuinely separate transactions with identical
          details may be treated as duplicates.
        </div>
      </section>

      {(error || success) && (
        <div
          role={error ? 'alert' : 'status'}
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '9px',
            color: error ? 'var(--negative)' : 'var(--positive)',
            fontSize: '13px',
            lineHeight: 1.6,
            overflowWrap: 'anywhere',
          }}
        >
          {error ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
          <span>{error || success}</span>
        </div>
      )}

      <section style={panelStyle}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            marginBottom: '12px',
          }}
        >
          <ShieldCheck size={22} color="var(--accent)" />
          <h2 style={{ fontSize: '18px', margin: 0, fontWeight: 650 }}>
            Data and privacy
          </h2>
        </div>

        <p
          style={{
            color: 'var(--text-secondary)',
            fontSize: '14px',
            lineHeight: 1.7,
            margin: 0,
          }}
        >
          Your transactions are stored locally in this browser using IndexedDB.
          A CSV file is for reading reports in spreadsheet software; a JSON
          backup is for restoring records to AFIN. Neither file is automatically
          uploaded to cloud storage.
        </p>
      </section>
    </div>
  )
}
