import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { readFileSync, readdirSync } from 'node:fs'
import { mkdir, writeFile, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { digest } from '../shared.js'

export function database(path = ':memory:') {
  const db = new DatabaseSync(path)
  db.exec(
    'PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS schema_migrations(name TEXT PRIMARY KEY)',
  )
  for (const name of readdirSync('migrations')
    .filter((x) => x.endsWith('.sql'))
    .sort()) {
    if (db.prepare('SELECT name FROM schema_migrations WHERE name=?').get(name)) continue
    db.exec('BEGIN IMMEDIATE')
    try {
      db.exec(readFileSync(join('migrations', name), 'utf8'))
      db.prepare('INSERT INTO schema_migrations VALUES(?)').run(name)
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  class Query {
    constructor(
      public sql: string,
      public args: SQLInputValue[] = [],
    ) {}
    bind(...args: SQLInputValue[]) {
      return new Query(this.sql, args)
    }
    execute() {
      const results = db
        .prepare(this.sql)
        .all(...this.args)
        .map((row) => ({ ...row }))
      const meta = db.prepare('SELECT changes() AS changes,last_insert_rowid() AS last_row_id').get()
      return { success: true, results, meta }
    }
    async run() {
      return this.execute()
    }
    async all() {
      return this.execute()
    }
    async first(name?: string) {
      const row = this.execute().results[0]
      return (name ? row?.[name] : row) ?? null
    }
    async raw(opts?: { columnNames?: boolean }) {
      const stmt = db.prepare(this.sql)
      const rows = stmt.all(...this.args).map(Object.values)
      if (opts?.columnNames) rows.unshift(stmt.columns().map((c) => c.name))
      return rows
    }
  }
  return {
    prepare: (sql: string) => new Query(sql),
    async exec(sql: string) {
      db.exec(sql)
      return { count: 1, duration: 0 }
    },
    async batch(queries: Query[]) {
      db.exec('BEGIN IMMEDIATE')
      try {
        const results = queries.map((q) => q.execute())
        db.exec('COMMIT')
        return results
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
    },
  } as unknown as D1Database
}
export function bucket(folder: string) {
  const path = async (key: string) => join(folder, await digest(key))
  async function get(key: string) {
    try {
      const bytes = await readFile(await path(key))
      const response = new Response(new Uint8Array(bytes))
      return {
        key,
        size: bytes.length,
        body: response.body,
        arrayBuffer: () => response.arrayBuffer(),
        text: () => response.text(),
      }
    } catch (e: any) {
      if (e.code === 'ENOENT') return null
      throw e
    }
  }
  return {
    get,
    head: get,
    async put(key: string, value: BodyInit) {
      await mkdir(folder, { recursive: true })
      await writeFile(await path(key), new Uint8Array(await new Response(value).arrayBuffer()))
      return get(key)
    },
    async delete(key: string) {
      await rm(await path(key), { force: true })
    },
  } as unknown as R2Bucket
}
