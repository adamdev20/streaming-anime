import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { D1Shim } from './d1-shim';

export function applyMigrations(path = ':memory:') {
  const d1 = new D1Shim(path);
  const dir = join(process.cwd(), 'worker', 'db', 'migrations');
  const files = readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const file of files) {
    const sql = readFileSync(join(dir, file), 'utf8');
    for (const statement of sql.split('--> statement-breakpoint')) {
      if (statement.trim()) d1.exec(statement);
    }
  }
  return d1;
}
