import {configureWeb, openDatabaseAsync} from 'expo-sqlite';

configureWeb({
  wasmURL: require('expo-sqlite/web/wa-sqlite/wa-sqlite.wasm'),
});

function rowsResult(rows) {
  return {
    rows: {
      length: rows.length,
      item: index => rows[index],
    },
  };
}

export async function openDatabase() {
  const db = await openDatabaseAsync('ledgerhear.db');

  return {
    async executeSql(sql, params = []) {
      const normalized = sql.trim().toUpperCase();
      const readsRows = normalized.startsWith('SELECT')
        || normalized.startsWith('WITH')
        || normalized.startsWith('PRAGMA TABLE_INFO');

      if (readsRows) {
        const rows = await db.getAllAsync(sql, params);
        return [rowsResult(rows)];
      }

      const result = await db.runAsync(sql, params);
      return [{
        rows: {length: 0, item: () => undefined},
        insertId: result.lastInsertRowId,
      }];
    },
  };
}
