import {Platform} from 'react-native';
import {initDb, addCustomer} from './database';
import {hasShopkeeper, registerShopkeeper, logoutShopkeeper} from './authDb';

export const DEMO_PHONE = '9999999999';
export const DEMO_PIN = '1234';

const DAY_MS = 86400000;

function dateDaysAgo(days) {
  return new Date(Date.now() - days * DAY_MS).toISOString().replace('T', ' ').replace('Z', '');
}

const customers = [
  {name: 'Ananya', phone: '9876543210', area: 'Anna Nagar', trade: 'Boutique', entries: [
    {type: 'credit', amount: 5000, days: 90},
    {type: 'received', amount: 5000, days: 85},
  ]},
  {name: 'Bala', phone: '9876543211', area: 'T Nagar', trade: 'Grocer', entries: [
    {type: 'credit', amount: 4000, days: 60},
    {type: 'received', amount: 4000, days: 50},
  ]},
  {name: 'Charan', phone: '9876543212', area: 'Velachery', trade: 'Mechanic', entries: [
    {type: 'credit', amount: 3000, days: 40},
    {type: 'received', amount: 2000, days: 30},
  ]},
  {name: 'Devi', phone: '9876543213', area: 'Adyar', trade: 'Tailor', entries: [
    {type: 'credit', amount: 2500, days: 3},
  ]},
  {name: 'Ezhil', phone: '9876543214', area: 'Mylapore', trade: 'Catering', entries: [
    {type: 'credit', amount: 1800, days: 12},
  ]},
  {name: 'Farhan', phone: '9876543215', area: 'Kodambakkam', trade: 'Stationery', entries: [
    {type: 'credit', amount: 2200, days: 120},
    {type: 'received', amount: 2200, days: 112},
  ]},
];

export async function seedDemoData() {
  if (Platform.OS !== 'web') return;

  await initDb();
  if (await hasShopkeeper()) return;

  await registerShopkeeper('Demo Shopkeeper', 'Demo Store', DEMO_PHONE, DEMO_PIN);
  const db = await initDb();

  for (const customer of customers) {
    const id = await addCustomer(customer.name, customer.phone, customer.area, customer.trade);
    for (const entry of customer.entries) {
      await db.executeSql(
        `INSERT INTO entries (customer_id, type, amount, paid_amount, note, created_at)
         VALUES (?, ?, ?, 0, '', ?)`,
        [id, entry.type, entry.amount, dateDaysAgo(entry.days)],
      );
    }
  }

  await logoutShopkeeper();
}
