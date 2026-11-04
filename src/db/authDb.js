import {initDb} from './database';

let ready;
async function db() {
  const d = await initDb();
  if (!ready) {
    ready = (async () => {
      await d.executeSql(`CREATE TABLE IF NOT EXISTS shopkeeper (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        owner_name TEXT NOT NULL,
        shop_name TEXT NOT NULL,
        phone TEXT NOT NULL UNIQUE,
        pin_hash TEXT NOT NULL,
        logged_in INTEGER DEFAULT 0,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );`);
      await addColumnIfMissing(d, 'default_credit_days', 'INTEGER NOT NULL DEFAULT 7');
      await addColumnIfMissing(d, 'upi_id', "TEXT NOT NULL DEFAULT ''");
      await addColumnIfMissing(d, 'qr_image_uri', "TEXT NOT NULL DEFAULT ''");
    })();
  }
  await ready;
  return d;
}

async function addColumnIfMissing(d, column, definition) {
  const [result] = await d.executeSql('PRAGMA table_info(shopkeeper)');
  for (let i = 0; i < result.rows.length; i++) {
    if (result.rows.item(i).name === column) return;
  }
  await d.executeSql(`ALTER TABLE shopkeeper ADD COLUMN ${column} ${definition}`);
}

// Simple salted hash so the PIN is not stored as plain text.
// NOTE: this is local device protection only, not server-grade security.
function hashPin(pin, salt) {
  const s = `${salt}:${pin}`;
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(16);
}

const first = res => (res.rows.length ? res.rows.item(0) : null);

export async function hasShopkeeper() {
  const d = await db();
  const [r] = await d.executeSql('SELECT COUNT(*) AS n FROM shopkeeper');
  return r.rows.item(0).n > 0;
}

export async function getSessionShopkeeper() {
  const d = await db();
  const [r] = await d.executeSql('SELECT * FROM shopkeeper WHERE logged_in = 1 LIMIT 1');
  return first(r);
}

export async function registerShopkeeper(ownerName, shopName, phone, pin) {
  const d = await db();
  if (await hasShopkeeper()) throw new Error('An account already exists on this phone. Please log in.');
  const p = normalizePhoneDigits(phone).slice(-10);
  await d.executeSql(
    'INSERT INTO shopkeeper (owner_name, shop_name, phone, pin_hash, logged_in) VALUES (?, ?, ?, ?, 1)',
    [ownerName.trim(), shopName.trim(), p, hashPin(pin, p)],
  );
  return getSessionShopkeeper();
}

export async function loginShopkeeper(phone, pin) {
  const d = await db();
  const p = normalizePhoneDigits(phone).slice(-10);
  const [r] = await d.executeSql('SELECT * FROM shopkeeper WHERE phone = ?', [p]);
  const u = first(r);
  if (!u || u.pin_hash !== hashPin(pin, p)) throw new Error('Wrong phone number or PIN.');
  await d.executeSql('UPDATE shopkeeper SET logged_in = 1 WHERE id = ?', [u.id]);
  return {...u, logged_in: 1};
}

function normalizePhoneDigits(value) {
  return String(value || '').replace(/[\u0BE6-\u0BEF\u0966-\u096F\u0C66-\u0C6F\u09E6-\u09EF\u0D66-\u0D6F\u0CE6-\u0CEF]/g, ch => {
    const code = ch.charCodeAt(0);
    const base = code >= 0x0d66 ? 0x0d66
      : code >= 0x0ce6 ? 0x0ce6
        : code >= 0x0c66 ? 0x0c66
          : code >= 0x0be6 ? 0x0be6
            : code >= 0x09e6 ? 0x09e6
              : 0x0966;
    return String(code - base);
  }).replace(/\D/g, '');
}

export async function logoutShopkeeper() {
  const d = await db();
  await d.executeSql('UPDATE shopkeeper SET logged_in = 0');
}

export async function updateShopkeeperProfile(updates, currentPin) {
  const d = await db();
  const shop = await getSessionShopkeeper();
  if (!shop) throw new Error('No signed-in shopkeeper.');

  const ownerName = String(updates.owner_name ?? shop.owner_name).trim();
  const shopName = String(updates.shop_name ?? shop.shop_name).trim();
  const phoneDigits = normalizePhoneDigits(updates.phone ?? shop.phone);
  const phone = phoneDigits.length === 11 && phoneDigits.startsWith('0')
    ? phoneDigits.slice(1)
    : phoneDigits.length === 12 && phoneDigits.startsWith('91')
      ? phoneDigits.slice(2)
      : phoneDigits;
  const creditDays = Number(updates.default_credit_days ?? shop.default_credit_days);
  const upiId = String(updates.upi_id ?? shop.upi_id ?? '').trim();
  const qrImageUri = String(updates.qr_image_uri ?? shop.qr_image_uri ?? '');

  if (!ownerName || !shopName) throw new Error('Name fields cannot be empty.');
  if (!/^\d{10}$/.test(phone)) throw new Error('Enter a valid 10-digit phone number.');
  if (!Number.isInteger(creditDays) || creditDays < 1 || creditDays > 365) {
    throw new Error('Credit due time must be between 1 and 365 days.');
  }

  let pinHash = shop.pin_hash;
  if (phone !== shop.phone) {
    if (!currentPin || hashPin(currentPin, shop.phone) !== shop.pin_hash) {
      throw new Error('Enter your current PIN to change the phone number.');
    }
    pinHash = hashPin(currentPin, phone);
  }

  await d.executeSql(
    `UPDATE shopkeeper
     SET owner_name = ?, shop_name = ?, phone = ?, pin_hash = ?,
         default_credit_days = ?, upi_id = ?, qr_image_uri = ?
     WHERE id = ?`,
    [ownerName, shopName, phone, pinHash, creditDays, upiId, qrImageUri, shop.id],
  );
  return getSessionShopkeeper();
}