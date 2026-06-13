import Dexie, { type Table } from 'dexie'
import type { QualityId } from '../core/qualities'
import type { Progression } from '../core/generator'
import type { SrsItem } from '../core/srs'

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

/** 作答紀錄（PLAN.md §6 Attempt） */
export interface AttemptEntry {
  id?: number
  ts: number
  module: 'M2' | 'M3' | 'M4' | 'M5' | 'M6'
  /** 題目內容（M3 為屬性、M2 為級數、M4 為目標音…） */
  quality: QualityId | null
  rootPc: number
  answer: string
  /** 預期答案（顯示用） */
  expected: string
  correct: boolean
  responseMs: number
}

class BassEarDb extends Dexie {
  practiceLog!: Table<PracticeLogEntry, number>
  attempts!: Table<AttemptEntry, number>
  srs!: Table<SrsItem, string>

  constructor() {
    super('bassear')
    this.version(1).stores({
      practiceLog: '++id, ts, quality, [quality+rootPc]',
    })
    this.version(2).stores({
      practiceLog: '++id, ts, quality, [quality+rootPc]',
      attempts: '++id, ts, module, quality',
    })
    this.version(3).stores({
      practiceLog: '++id, ts, quality, [quality+rootPc]',
      attempts: '++id, ts, module, quality',
      srs: 'itemKey',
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

export async function logAttempt(
  entry: Omit<AttemptEntry, 'id' | 'ts'>,
): Promise<void> {
  await db.attempts.add({ ...entry, ts: Date.now() })
}

export async function getAllAttempts(): Promise<AttemptEntry[]> {
  return db.attempts.toArray()
}

/** 讀全部 SRS 項目為 Map（量小，整批載入即可） */
export async function getSrsMap(): Promise<Map<string, SrsItem>> {
  const items = await db.srs.toArray()
  return new Map(items.map((item) => [item.itemKey, item]))
}

export async function putSrsItem(item: SrsItem): Promise<void> {
  await db.srs.put(item)
}

/** 匯出全部練習與作答紀錄為 JSON 檔下載 */
export async function exportJson(): Promise<void> {
  const logs = await getAllPracticeLogs()
  const attempts = await db.attempts.toArray()
  const blob = new Blob(
    [JSON.stringify({ version: 2, practiceLog: logs, attempts }, null, 2)],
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

  const attempts = Array.isArray(
    (parsed as { attempts?: unknown }).attempts,
  )
    ? (parsed as { attempts: AttemptEntry[] }).attempts
        .filter(
          (entry) =>
            typeof entry.ts === 'number' &&
            typeof entry.correct === 'boolean',
        )
        .map(({ id: _id, ...rest }) => rest)
    : []
  if (attempts.length > 0) await db.attempts.bulkAdd(attempts)

  return entries.length + attempts.length
}
