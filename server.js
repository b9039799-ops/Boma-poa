import express from 'express';
import pg from 'pg';

const app = express();
const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : undefined,
  max: 5
});

app.use((req, res, next) => { res.setHeader('Access-Control-Allow-Origin', 'https://boma-poa.onrender.com'); res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type'); if (req.method === 'OPTIONS') return res.sendStatus(204); next(); });
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', async (_req, res) => {
  try { await pool.query('SELECT 1'); res.json({ ok: true, storage: 'connected' }); }
  catch { res.status(503).json({ ok: false, storage: 'unavailable' }); }
});

app.get('/api/listings', async (_req, res) => {
  try {
    const result = await pool.query('SELECT id, data, created_at FROM listings ORDER BY created_at DESC LIMIT 300');
    res.json(result.rows.map(row => ({ ...row.data, id: row.id })));
  } catch (error) {
    console.error('Could not load listings:', error.message);
    res.status(503).json({ error: 'Listings are temporarily unavailable.' });
  }
});

app.post('/api/listings', async (req, res) => {
  const item = req.body || {};
  const allowed = ['Land', 'Houses', 'Apartments', 'Building materials'];
  const phone = String(item.phone || '').replace(/\D/g, '');
  const validPhone = /^(?:254[17]\d{8}|0[17]\d{8}|[17]\d{8})$/.test(phone);
  if (!String(item.title || '').trim() || !String(item.location || '').trim() ||
      !String(item.price || '').trim() || !allowed.includes(item.category) || !validPhone) {
    return res.status(400).json({ error: 'Please provide a title, category, location, price and valid Kenyan mobile number.' });
  }
  const clean = {
    title: String(item.title).trim().slice(0, 100),
    category: item.category,
    location: String(item.location).trim().slice(0, 100),
    price: String(item.price).trim().slice(0, 50),
    phone,
    detail: String(item.detail || '').trim().slice(0, 500),
    image: typeof item.image === 'string' && item.image.startsWith('data:image/') && item.image.length < 1600000 ? item.image : '',
    tag: 'New listing',
    emoji: item.category === 'Land' ? '🌳' : item.category === 'Building materials' ? '🧱' : '🏡'
  };
  try {
    const result = await pool.query('INSERT INTO listings (data) VALUES ($1::jsonb) RETURNING id', [JSON.stringify(clean)]);
    res.status(201).json({ ...clean, id: result.rows[0].id });
  } catch (error) {
    console.error('Could not save listing:', error.message);
    res.status(503).json({ error: 'Could not publish right now. Please try again later.' });
  }
});

const port = process.env.PORT || 10000;
async function start() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not configured.');
  await pool.query(`CREATE TABLE IF NOT EXISTS listings (
    id BIGSERIAL PRIMARY KEY,
    data JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  app.listen(port, '0.0.0.0', () => console.log('Boma Poa server listening on', port));
}
start().catch(error => { console.error('Startup failed:', error); process.exit(1); });
