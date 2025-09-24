// frontend/src/App.tsx
import { useEffect, useState } from 'react';

// 🔹 Объявляем Telegram WebApp вручную (без npm!)
declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        ready: () => void;
        expand: () => void;
        initDataUnsafe: {
          user?: { id: number; username?: string };
        };
      };
    };
  }
}

const WebApp = window.Telegram?.WebApp;

// 🔥 ЗАМЕНИ НА СВОЙ БЭКЕНД-URL ПОСЛЕ ДЕПЛОЯ!
const API_BASE = 'http://localhost:3000'; // ← для локального теста

type Plant = {
  user_id: number;
  plant_type: string;
  stage: number;
  moisture: number;
  light: number;
  nutrition: number;
  health: number;
  disease: string | null;
  fertilizer_type: string | null;
};

type User = {
  telegram_id: number;
  coins: number;
};

type InventoryItem = { seed_type: string; quantity: number };

const PLANT_NAMES: Record<string, string> = {
  regular: 'Обычное растение',
  fastbuds_gelato: 'Gelato (FastBuds)',
  serious_blue: 'Blueberry (Serious Seeds)',
  royal_amnesia: 'Amnesia Haze (Royal Queen)',
};

const DISEASES: Record<string, string> = {
  powdery_mildew: 'Мучнистая роса',
  root_rot: 'Корневая гниль',
};

const FERTILIZERS: Record<string, string> = {
  ghe: 'GHE FloraSeries',
  biobizz: 'BioBizz Bio-Grow',
  plagron: 'Plagron Alga Grow',
};

const STAGES = ['Семя', 'Росток', 'Молодое', 'Зрелое', 'Цветение'];

export default function App() {
  const [telegramId, setTelegramId] = useState<number | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [plant, setPlant] = useState<Plant | null>(null);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [seeds, setSeeds] = useState<Record<string, any>>({});
  const [activeTab, setActiveTab] = useState<'care' | 'shop' | 'inventory'>('care');
  const [loading, setLoading] = useState(true);

  const api = (path: string, opts: any = {}) => {
    return fetch(`${API_BASE}${path}`, {
      ...opts,
      headers: { 'Content-Type': 'application/json', ...opts.headers },
    });
  };

  const loadAll = async (id: number) => {
    const [userRes, plantRes, invRes, seedsRes] = await Promise.all([
      api(`/api/user/${id}`),
      api(`/api/plant/${id}`),
      api(`/api/user/${id}`).then(r => r.json()).then(d => d.inventory),
      api('/api/shop/seeds').then(r => r.json()),
    ]);
    const userData = await userRes.json();
    const plantData = await plantRes.json();
    setUser(userData.user);
    setPlant(plantData);
    setInventory(invRes);
    setSeeds(seedsRes);
    setLoading(false);
  };

  const doAction = async (action: string, body: any = {}) => {
    await api(`/api/plant/${action}`, { method: 'POST', body: JSON.stringify({ telegramId, ...body }) });
    if (telegramId) loadAll(telegramId);
  };

  const buySeed = async (seedId: string) => {
    await api('/api/shop/buy-seed', { method: 'POST', body: JSON.stringify({ telegramId, seedId }) });
    if (telegramId) loadAll(telegramId);
  };

  const plantSeed = async (seedId: string) => {
    await api('/api/plant/plant', { method: 'POST', body: JSON.stringify({ telegramId, seedId }) });
    if (telegramId) loadAll(telegramId);
  };

  useEffect(() => {
    if (!WebApp) {
      setLoading(false);
      return;
    }

    WebApp.ready();
    WebApp.expand();

    const id = WebApp.initDataUnsafe?.user?.id;
    if (id) {
      setTelegramId(id);
      loadAll(id);
    } else {
      setLoading(false);
    }
  }, []);

  if (loading) return <div style={{ padding: 20 }}>Загрузка...</div>;

  return (
    <div style={{ padding: '16px', fontFamily: 'sans-serif', maxWidth: '500px', margin: '0 auto' }}>
      <h1>🌱 Гровер дома</h1>
      {user && <div>💰 Монет: {user.coins}</div>}

      <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
        <button onClick={() => setActiveTab('care')} style={{ flex: 1 }}>Уход</button>
        <button onClick={() => setActiveTab('shop')} style={{ flex: 1 }}>Магазин</button>
        <button onClick={() => setActiveTab('inventory')} style={{ flex: 1 }}>Семена</button>
      </div>

      {activeTab === 'care' && plant && (
        <div style={{ background: '#f8fff8', padding: '12px', borderRadius: '8px', marginTop: '12px' }}>
          <h3>
            {PLANT_NAMES[plant.plant_type] || plant.plant_type}
            {plant.stage === 4 && <span style={{ color: 'gold', marginLeft: '8px' }}>🌼 ЦВЕТЁТ!</span>}
          </h3>
          <div>Стадия: {STAGES[plant.stage]}</div>
          <div>💧 Влажность: {plant.moisture}%</div>
          <div>☀️ Свет: {plant.light}%</div>
          <div>🧪 Питание: {plant.nutrition}%</div>
          <div>❤️ Здоровье: {plant.health}%</div>

          {plant.disease && (
            <div style={{ color: 'red', marginTop: '8px' }}>
              ⚠️ {DISEASES[plant.disease] || plant.disease}
              <button onClick={() => doAction('treat')} style={{ display: 'block', marginTop: '5px' }}>💊 Лечить</button>
            </div>
          )}

          {plant.fertilizer_type && (
            <div style={{ color: 'green', marginTop: '5px' }}>
              Удобрение: {FERTILIZERS[plant.fertilizer_type]}
            </div>
          )}

          <div style={{ marginTop: '15px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button onClick={() => doAction('water')}>💧 Полить</button>
            <button onClick={() => doAction('light')}>☀️ Свет</button>
            <button onClick={() => doAction('fertilize', { type: 'ghe' })}>GHE</button>
            <button onClick={() => doAction('fertilize', { type: 'biobizz' })}>BioBizz</button>
          </div>
        </div>
      )}

      {activeTab === 'shop' && (
        <div style={{ marginTop: '12px' }}>
          <h3>🛒 Магазин семян</h3>
          {Object.entries(seeds).map(([id, seed]: [string, any]) => (
            <div key={id} style={{ border: '1px solid #ddd', padding: '10px', margin: '8px 0', borderRadius: '6px' }}>
              <div><strong>{seed.name}</strong></div>
              <div>Цена: {seed.price} 💰</div>
              <button onClick={() => buySeed(id)} disabled={user?.coins < seed.price}>
                Купить
              </button>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'inventory' && (
        <div style={{ marginTop: '12px' }}>
          <h3>📦 Мои семена</h3>
          {inventory.length === 0 ? (
            <p>Нет семян. Купите в магазине!</p>
          ) : (
            inventory.map(item => (
              <div key={item.seed_type} style={{ padding: '8px', borderBottom: '1px solid #eee' }}>
                {PLANT_NAMES[item.seed_type] || item.seed_type} × {item.quantity}
                <button onClick={() => plantSeed(item.seed_type)} style={{ marginLeft: '10px' }}>
                  Посадить
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}