import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

type SqlParam = string | number | null | Uint8Array | boolean;

class MockD1PreparedStatement {
  private readonly db: DatabaseSync;
  private readonly query: string;
  private readonly params: SqlParam[];

  constructor(db: DatabaseSync, query: string, params: SqlParam[] = []) {
    this.db = db;
    this.query = query;
    this.params = params;
  }

  bind(...values: SqlParam[]): MockD1PreparedStatement {
    return new MockD1PreparedStatement(
      this.db,
      this.query,
      values.map((v) => (typeof v === "boolean" ? (v ? 1 : 0) : v))
    );
  }

  private execQuery(): { rows: Record<string, unknown>[]; changes: number; lastRowId: number } {
    const stmt = this.db.prepare(this.query);
    const trimmed = this.query.trim().toUpperCase();
    const isReader =
      trimmed.startsWith("SELECT") ||
      trimmed.startsWith("PRAGMA") ||
      trimmed.includes("RETURNING");
    if (isReader) {
      const rows = stmt.all(...(this.params as never[])) as Record<string, unknown>[];
      return { rows, changes: rows.length, lastRowId: 0 };
    }
    const info = stmt.run(...(this.params as never[]));
    return {
      rows: [],
      changes: Number(info.changes ?? 0),
      lastRowId: Number(info.lastInsertRowid ?? 0),
    };
  }

  async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    const { rows, changes, lastRowId } = this.execQuery();
    return {
      results: rows as T[],
      success: true,
      meta: {
        duration: 0,
        size_after: 0,
        rows_read: rows.length,
        rows_written: changes,
        last_row_id: lastRowId,
        changed_db: changes > 0,
        changes,
      },
    };
  }

  async raw<T = unknown[]>(): Promise<T[]> {
    const stmt = this.db.prepare(this.query);
    const rows = stmt.all(...(this.params as never[])) as Record<string, unknown>[];
    return rows.map((row) => Object.values(row)) as T[];
  }

  async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
    const { rows } = this.execQuery();
    if (rows.length === 0) {
      return null;
    }
    if (colName) {
      return (rows[0][colName] ?? null) as T | null;
    }
    return rows[0] as T;
  }

  async run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    return this.all<T>();
  }

  executeSync(): D1Result {
    const { rows, changes, lastRowId } = this.execQuery();
    return {
      results: rows,
      success: true,
      meta: {
        duration: 0,
        size_after: 0,
        rows_read: rows.length,
        rows_written: changes,
        last_row_id: lastRowId,
        changed_db: changes > 0,
        changes,
      },
    };
  }
}

export function createTestD1(): D1Database {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys = ON;");

  const migrationsDir = path.resolve(process.cwd(), "drizzle/migrations");
  const migrationFiles = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of migrationFiles) {
    const migrationSql = fs.readFileSync(path.join(migrationsDir, file), "utf-8");
    sqlite.exec(migrationSql);
  }

  const mockD1 = {
    prepare(query: string) {
      return new MockD1PreparedStatement(sqlite, query);
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
      sqlite.exec("BEGIN IMMEDIATE;");
      try {
        const results: D1Result<T>[] = [];
        for (const stmt of statements) {
          const mockStmt = stmt as unknown as MockD1PreparedStatement;
          results.push(mockStmt.executeSync() as D1Result<T>);
        }
        sqlite.exec("COMMIT;");
        return results;
      } catch (error) {
        sqlite.exec("ROLLBACK;");
        throw error;
      }
    },
    async exec(query: string) {
      sqlite.exec(query);
      return { count: 1, duration: 0 };
    },
    async dump() {
      return new ArrayBuffer(0);
    },
    withSession() {
      return mockD1;
    },
  };

  return mockD1 as unknown as D1Database;
}
