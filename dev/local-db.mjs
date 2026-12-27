// 로컬 테스트 전용. D1과 같이 batch를 하나의 트랜잭션으로 실행한다.
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

export function localDB() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  for (const file of ['0000_arenas.sql', '0001_coop.sql']) {
    db.exec(readFileSync(new URL('../server/drizzle/' + file, import.meta.url), 'utf8'));
  }

  function statement(sql, values = []) {
    const execute = () => ({
      success: true,
      results: sql.all(...values).map(row => ({ ...row })),
    });
    return {
      bind: (...args) => statement(sql, args),
      all: async () => execute(),
      execute,
    };
  }

  return {
    prepare: sql => statement(db.prepare(sql)),
    async batch(queries) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const result = queries.map(query => query.execute());
        db.exec('COMMIT');
        return result;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    close: () => db.close(),
  };
}
