const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const db = require('./db');
const { updatePlantState } = require('./plantLogic');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({ origin: true }));
app.use(bodyParser.json());

const SEEDS = {
  fastbuds_gelato: { name: 'FastBuds — Gelato', price: 80, type: 'fastbuds' },
  serious_blue: { name: 'Serious Seeds — Blueberry', price: 70, type: 'serious' },
  royal_amnesia: { name: 'Royal Queen — Amnesia Haze', price: 75, type: 'royal' },
  regular: { name: 'Обычное растение', price: 0, type: 'regular' }
};

function ensureUser(telegramId) {
  return new Promise((resolve, reject) => {
    db.get('SELECT * FROM users WHERE telegram_id = ?', [telegramId], (err, row) => {
      if (err) return reject(err);
      if (row) return resolve(row);
      db.run('INSERT INTO users (telegram_id) VALUES (?)', [telegramId], () => {
        resolve({ telegram_id: telegramId, coins: 50 });
      });
    });
  });
}

app.get('/api/user/:telegramId', async (req, res) => {
  const tid = parseInt(req.params.telegramId);
  if (!tid) return res.status(400).json({ error: 'Invalid ID' });
  try {
    const user = await ensureUser(tid);
    db.all('SELECT * FROM inventory WHERE user_id = ?', [tid], (err, inv) => {
      res.json({ user, inventory: inv });
    });
  } catch (e) {
    res.status(500).json({ error: 'Server' });
  }
});

app.get('/api/plant/:telegramId', async (req, res) => {
  const tid = parseInt(req.params.telegramId);
  if (!tid) return res.status(400).json({ error: 'Invalid ID' });
  await ensureUser(tid);
  db.get('SELECT * FROM plants WHERE user_id = ?', [tid], (err, plant) => {
    if (err) return res.status(500).json({ error: 'DB' });
    if (!plant) {
      const newPlant = {
        user_id: tid,
        plant_type: 'regular',
        stage: 0,
        moisture: 50,
        light: 50,
        nutrition: 50,
        health: 80,
        disease: null,
        fertilizer_type: null,
        last_update: new Date().toISOString()
      };
      const keys = Object.keys(newPlant);
      db.run(`INSERT INTO plants (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`, Object.values(newPlant));
      return res.json(newPlant);
    }

    const updated = updatePlantState(plant);

    // 🌸 Награда за цветение
    if (plant.stage < 4 && updated.stage === 4) {
      const bloomReward = 40;
      db.run('UPDATE users SET coins = coins + ? WHERE telegram_id = ?', [bloomReward, tid]);
    }

    db.run(
      `UPDATE plants SET stage=?, moisture=?, light=?, nutrition=?, health=?, disease=?, last_update=? WHERE user_id=?`,
      [updated.stage, updated.moisture, updated.light, updated.nutrition, updated.health, updated.disease, updated.last_update, tid]
    );
    res.json(updated);
  });
});

app.post('/api/plant/water', (req, res) => {
  const { telegramId } = req.body;
  db.run('UPDATE plants SET moisture = MIN(100, moisture + 30) WHERE user_id = ?', [telegramId]);
  res.json({ ok: true });
});

app.post('/api/plant/light', (req, res) => {
  const { telegramId } = req.body;
  db.run('UPDATE plants SET light = MIN(100, light + 25) WHERE user_id = ?', [telegramId]);
  res.json({ ok: true });
});

app.post('/api/plant/fertilize', (req, res) => {
  const { telegramId, type } = req.body;
  let nutrition = 40, health = 10;
  if (type === 'biobizz') health = 15;
  if (type === 'plagron') {
    db.run('UPDATE plants SET light = MIN(100, light + 5) WHERE user_id = ?', [telegramId]);
  }
  db.run(
    `UPDATE plants SET nutrition = MIN(100, nutrition + ?), health = MIN(100, health + ?), fertilizer_type = ? WHERE user_id = ?`,
    [nutrition, health, type, telegramId]
  );
  res.json({ ok: true });
});

app.post('/api/plant/treat', (req, res) => {
  const { telegramId } = req.body;
  db.run('UPDATE plants SET disease = NULL WHERE user_id = ?', [telegramId]);
  res.json({ ok: true });
});

app.get('/api/shop/seeds', (req, res) => {
  res.json(SEEDS);
});

app.post('/api/shop/buy-seed', async (req, res) => {
  const { telegramId, seedId } = req.body;
  const seed = SEEDS[seedId];
  if (!seed) return res.status(400).json({ error: 'Нет такого семени' });

  const user = await ensureUser(telegramId);
  if (user.coins < seed.price) return res.status(400).json({ error: 'Недостаточно монет' });

  db.run('UPDATE users SET coins = coins - ? WHERE telegram_id = ?', [seed.price, telegramId]);
  db.run(
    `INSERT INTO inventory (user_id, seed_type, quantity)
     VALUES (?, ?, 1)
     ON CONFLICT(user_id, seed_type) DO UPDATE SET quantity = quantity + 1`,
    [telegramId, seedId]
  );
  res.json({ success: true, seed });
});

app.post('/api/plant/plant', (req, res) => {
  const { telegramId, seedId } = req.body;
  const seed = SEEDS[seedId];
  if (!seed) return res.status(400).json({ error: 'Неверный тип семени' });

  db.get('SELECT quantity FROM inventory WHERE user_id = ? AND seed_type = ?', [telegramId, seedId], (err, row) => {
    if (err || !row || row.quantity < 1) {
      return res.status(400).json({ error: 'Нет семян в инвентаре' });
    }

    db.run(
      `UPDATE plants SET 
        plant_type = ?, stage = 0, moisture = 50, light = 50, nutrition = 50, health = 80, disease = NULL, fertilizer_type = NULL, last_update = ?
       WHERE user_id = ?`,
      [seedId, new Date().toISOString(), telegramId]
    );

    db.run('UPDATE inventory SET quantity = quantity - 1 WHERE user_id = ? AND seed_type = ?', [telegramId, seedId]);
    res.json({ success: true, planted: seed.name });
  });
});

app.listen(PORT, () => {
  console.log(`✅ Бэкенд запущен на порту ${PORT}`);
});