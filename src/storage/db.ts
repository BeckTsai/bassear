import Dexie, { type Table } from 'dexie'
import type { QualityId } from '../core/qualities'
import type { Progression } from '../core/generator'

/** M1 練習完成紀錄（一筆＝一個根音 × 屬性組合練過一次） */
export interface PracticeLogEntry {
  id?: number
  ts: number
  module: 'M1'
  quality: QualityId
  rootPc: number
  patternId: string
  progression: Progression
}

class BassEarDb extends Dexie {
  practiceLog!: Table<PracticeLogEntry, number>

  constructor() {
    super('bassear')
    this.version(1).stores({
      practiceLog: '++id, ts, quality, [quality+rootPc]',
    })
  }
}

export const db = new BassEarDb()

export async function logPractice(
  entries: Omit<PracticeLogEntry, 'id' | 'ts'>[],
): Promise<void> {
  const ts = Date.now()
  await db.practiceLog.bulkAdd(entries.map((entry) => ({ ...entry, ts })))
}

export async function getAllPracticeLogs(): Promise<PracticeLogEntry[]> {
  return db.practiceLog.toArray()
}

/** 匯出全部練習紀錄為 JSON 檔下載 */
export async function exportJson(): Promise<void> {
  const logs = await getAllPracticeLogs()
  const blob = new Blob(
    [JSON.stringify({ version: 1, practiceLog: logs }, null, 2)],
    { type: 'application/json' },
  )
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `bassear-export-${new Date().toISOString().slice(0, 10)}.json`
  anchor.click()
  URL.revokeObjectURL(url)
}

/** 匯入先前匯出的 JSON（附加，不覆蓋既有紀錄） */
export async function importJson(file: File): Promise<number> {
  const text = await file.text()
  const parsed: unknown = JSON.parse(text)
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !Array.isArray((parsed as { practiceLog?: unknown }).practiceLog)
  ) {
    throw new Error('檔案格式不正確：缺少 practiceLog 陣列')
  }
  const entries = (parsed as { practiceLog: PracticeLogEntry[] }).practiceLog
    .filter(
      (entry) =>
        typeof entry.ts === 'number' &&
        typeof entry.quality === 'string' &&
        typeof entry.rootPc === 'number',
    )
    .map(({ id: _id, ...rest }) => rest)
  await db.practiceLog.bulkAdd(entries)
  return entries.length
}
