import express from 'express';
import pg from 'pg';
import { randomBytes, createHash, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const app = express();
const { Pool } = pg;
const scrypt = promisify(scryptCallback);
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : undefined,
  max: 5
});
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || 'https://boma-poa.onrender.com';
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', FRONTEND_ORIGIN);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.use(express.json({ limit: '2mb' }));

const hashToken = token => createHash('sha256').update(token).digest('hex');
const validEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const publicUser = row => ({ id: row.id, name: row.name, email: row.email });

async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token || token.length > 200) return res.status(401).json({ error: 'Please sign in to continue.' });
  try {
    const result = await pool.query(
      'SELECT u.id, u.name, u.email FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at > NOW()',
      [hashToken(token)]
    );
    if (!result.rowCount) return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    req.user = result.rows[0];
    req.tokenHash = hashToken(token);
    next();
  } catch (error) {
    console.error('Authentication error:', error.message);
    res.status(503).json({ error: 'Authentication is temporarily unavailable.' });
  }
}

app.get('/api/health', async (_req, res) => {
  try { await pool.query('SELECT 1'); res.json({ ok: true, storage: 'connected' }); }
  catch { res.status(503).json({ ok: false, storage: 'unavailable' }); }
});

app.post('/api/auth/register', async (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 80);
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (name.length < 2 || !validEmail(email) || password.length < 10 || password.length > 200) {
    return res.status(400).json({ error: 'Enter your name, a valid email address and a password of at least 10 characters.' });
  }
  try {
    const salt = randomBytes(16).toString('hex');
    const passwordHash = (await scrypt(password, salt, 64)).toString('hex');
    const result = await pool.query(
      'INSERT INTO users (name,email,password_hash,password_salt) VALUES ($1,$2,$3,$4) RETURNING id,name,email',
      [name,email,passwordHash,salt]
    );
    const token = randomBytes(32).toString('hex');
    await pool.query('INSERT INTO sessions (user_id,token_hash,expires_at) VALUES ($1,$2,NOW()+INTERVAL \'30 days\')', [result.rows[0].id,hashToken(token)]);
    res.status(201).json({ user: publicUser(result.rows[0]), token });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: 'An account with this email address already exists.' });
    console.error('Registration error:', error.message);
    res.status(503).json({ error: 'Could not create your account. Please try again.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!validEmail(email) || !password) return res.status(400).json({ error: 'Enter your email address and password.' });
  try {
    const result = await pool.query('SELECT id,name,email,password_hash,password_salt FROM users WHERE email=$1', [email]);
    if (!result.rowCount) return res.status(401).json({ error: 'The email address or password is incorrect.' });
    const user = result.rows[0];
    const candidate = await scrypt(password,user.password_salt,64);
    const expected = Buffer.from(user.password_hash,'hex');
    if (candidate.length !== expected.length || !timingSafeEqual(candidate,expected)) {
      return res.status(401).json({ error: 'The email address or password is incorrect.' });
    }
    const token = randomBytes(32).toString('hex');
    await pool.query('INSERT INTO sessions (user_id,token_hash,expires_at) VALUES ($1,$2,NOW()+INTERVAL \'30 days\')', [user.id,hashToken(token)]);
    res.json({ user: publicUser(user), token });
  } catch (error) {
    console.error('Login error:', error.message);
    res.status(503).json({ error: 'Sign-in is temporarily unavailable.' });
  }
});

app.get('/api/auth/me', authenticate, (req,res) => res.json({ user: publicUser(req.user) }));
app.post('/api/auth/logout', authenticate, async (req,res) => {
  try { await pool.query('DELETE FROM sessions WHERE token_hash=$1',[req.tokenHash]); res.json({ ok:true }); }
  catch { res.status(503).json({ error:'Could not end your session. Please try again.' }); }
});

app.get('/api/listings', async (_req, res) => {
  try {
    const result = await pool.query('SELECT id, data, created_at FROM listings ORDER BY created_at DESC LIMIT 300');
    res.json(result.rows.map(row => ({ ...row.data, id: row.id, createdAt: row.created_at })));
  } catch (error) {
    console.error('Could not load listings:', error.message);
    res.status(503).json({ error: 'Listings are temporarily unavailable.' });
  }
});

app.get('/api/my/listings', authenticate, async (req,res) => {
  try {
    const result = await pool.query('SELECT id,data,created_at FROM listings WHERE owner_id=$1 ORDER BY created_at DESC',[req.user.id]);
    res.json(result.rows.map(row=>({...row.data,id:row.id,createdAt:row.created_at})));
  } catch(error) {
    console.error('Could not load seller listings:',error.message);
    res.status(503).json({error:'Your listings are temporarily unavailable.'});
  }
});

app.post('/api/listings', authenticate, async (req, res) => {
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
    const result = await pool.query('INSERT INTO listings (data,owner_id) VALUES ($1::jsonb,$2) RETURNING id,created_at', [JSON.stringify(clean),req.user.id]);
    res.status(201).json({ ...clean, id: result.rows[0].id, createdAt: result.rows[0].created_at });
  } catch (error) {
    console.error('Could not save listing:', error.message);
    res.status(503).json({ error: 'Could not publish right now. Please try again later.' });
  }
});

app.patch('/api/listings/:id', authenticate, async (req,res) => {
  const item=req.body||{};
  const allowed=['Land','Houses','Apartments','Building materials'];
  const phone=String(item.phone||'').replace(/\D/g,'');
  if(!String(item.title||'').trim()||!String(item.location||'').trim()||!String(item.price||'').trim()||!allowed.includes(item.category)||!/^(?:254[17]\d{8}|0[17]\d{8}|[17]\d{8})$/.test(phone)) {
    return res.status(400).json({error:'Please provide complete and valid listing information.'});
  }
  const clean={title:String(item.title).trim().slice(0,100),category:item.category,location:String(item.location).trim().slice(0,100),price:String(item.price).trim().slice(0,50),phone,detail:String(item.detail||'').trim().slice(0,500),image:typeof item.image==='string'&&item.image.startsWith('data:image/')&&item.image.length<1600000?item.image:'',tag:'Updated listing',emoji:item.category==='Land'?'🌳':item.category==='Building materials'?'🧱':'🏡'};
  try {
    const result=await pool.query('UPDATE listings SET data=$1::jsonb WHERE id=$2 AND owner_id=$3 RETURNING id,created_at',[JSON.stringify(clean),req.params.id,req.user.id]);
    if(!result.rowCount)return res.status(404).json({error:'Listing not found or you do not have permission to edit it.'});
    res.json({...clean,id:result.rows[0].id,createdAt:result.rows[0].created_at});
  } catch(error) { console.error('Listing update error:',error.message); res.status(503).json({error:'Could not update this listing.'}); }
});

app.delete('/api/listings/:id', authenticate, async (req,res) => {
  try {
    const result=await pool.query('DELETE FROM listings WHERE id=$1 AND owner_id=$2 RETURNING id',[req.params.id,req.user.id]);
    if(!result.rowCount)return res.status(404).json({error:'Listing not found or you do not have permission to remove it.'});
    res.json({ok:true});
  } catch(error) { console.error('Listing delete error:',error.message); res.status(503).json({error:'Could not remove this listing.'}); }
});

const port = process.env.PORT || 10000;
async function start() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not configured.');
  await pool.query(`CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY, name VARCHAR(80) NOT NULL, email VARCHAR(254) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL, password_salt TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS sessions (
    id BIGSERIAL PRIMARY KEY, user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE, expires_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS listings (
    id BIGSERIAL PRIMARY KEY, data JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  await pool.query('ALTER TABLE listings ADD COLUMN IF NOT EXISTS owner_id BIGINT REFERENCES users(id) ON DELETE SET NULL');
  await pool.query('CREATE INDEX IF NOT EXISTS listings_owner_id_idx ON listings(owner_id)');
  await pool.query('CREATE INDEX IF NOT EXISTS sessions_token_hash_idx ON sessions(token_hash)');
  app.listen(port, '0.0.0.0', () => console.log('Boma Poa server listening on', port));
}
start().catch(error => { console.error('Startup failed:', error); process.exit(1); });
