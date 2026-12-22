/**
 * Minimal D1-compatible shim backed by node:sqlite, for local endpoint tests
 * when workerd cannot start on this machine.
 */
import { DatabaseSync } from 'node:sqlite';

type Params = unknown[];

class D1PreparedStatement {
  constructor(
    private db: DatabaseSync,
    private sql: string,
    private params: Params = []
  ) {}

  bind(...params: Params) {
    return new D1PreparedStatement(this.db, this.sql, params);
  }

  private stmt() {
    return this.db.prepare(this.sql);
  }

  async first<T = unknown>(colName?: string): Promise<T | null> {
    const row = this.stmt().get(...(this.params as any[])) as Record<string, unknown> | undefined;
    if (!row) return null;
    if (colName) return (row[colName] as T) ?? null;
    return row as T;
  }

  async all() {
    const results = this.stmt().all(...(this.params as any[]));
    const meta = { changes: 0, last_row_id: 0, duration: 0 };
    return { results: results as Record<string, unknown>[], success: true, meta };
  }

  async raw() {
    const stmt = this.stmt();
    const columns = stmt.columns();
    const rows = stmt.all(...(this.params as any[])) as Record<string, unknown>[];
    return rows.map((row) => columns.map((col) => row[col.name]));
  }

  async run() {
    const res = this.stmt().run(...(this.params as any[]));
    return {
      success: true,
      meta: { changes: Number(res.changes), last_row_id: Number(res.lastInsertRowid), duration: 0 },
    };
  }
}

export class D1Shim {
  db: DatabaseSync;

  constructor(path = ':memory:') {
    this.db = new DatabaseSync(path);
    this.db.exec('PRAGMA foreign_keys = ON');
  }

  exec(sql: string) {
    this.db.exec(sql);
  }

  prepare(sql: string) {
    return new D1PreparedStatement(this.db, sql);
  }

  async batch(statements: D1PreparedStatement[]) {
    this.db.exec('BEGIN');
    try {
      const out = [];
      for (const s of statements) out.push(await s.all()); // seperti D1: hasil RETURNING ikut dikembalikan
      this.db.exec('COMMIT');
      return out;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }
}

export function createD1(path = ':memory:'): D1Database {
  return new D1Shim(path) as unknown as D1Database;
}
