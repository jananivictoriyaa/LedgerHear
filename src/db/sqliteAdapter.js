import SQLite from 'react-native-sqlite-storage';

SQLite.enablePromise(true);

export function openDatabase() {
  return SQLite.openDatabase({name: 'ledgerhear.db', location: 'default'});
}
