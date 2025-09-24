const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./grovdom.db');

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      telegram_id INTEGER PRIMARY KEY,
      level INTEGER DEFAULT 1,
      coins INTEGER DEFAULT 50,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS plants (
      user_id INTEGER PRIMARY KEY,
      plant_type TEXT DEFAULT 'regular',
      stage INTEGER DEFAULT 0,
      moisture INTEGER DEFAULT 50,
      light INTEGER DEFAULT 50,
      nutrition INTEGER DEFAULT 50,
      health INTEGER DEFAULT 80,
      disease TEXT,
      fertilizer_type TEXT,
      last_update DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(telegram_id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS inventory (
      user_id INTEGER,
      seed_type TEXT,
      quantity INTEGER DEFAULT 1,
      PRIMARY KEY(user_id, seed_type),
      FOREIGN KEY(user_id) REFERENCES users(telegram_id)
    )
  `);
});

module.exports = db;