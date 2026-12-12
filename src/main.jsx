import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Search, MapPin, Plus, Home, Building2, Trees, Hammer, Menu, X, Phone, ArrowRight, ShieldCheck, Heart, SlidersHorizontal } from 'lucide-react';
import './style.css';

const initialListings = [
  { id: 1, title: 'Modern 3-bedroom family home', category: 'Houses', location: 'Syokimau, Machakos', price: 'KSh 12,500,000', detail: '3 beds · 2 baths · Parking', tag: 'For sale', emoji: '🏡' },
  { id: 2, title: '50 × 100 residential plot', category: 'Land', location: 'Ruiru, Kiambu', price: 'KSh 2,800,000', detail: 'Ready title deed · Near main road', tag: 'Sample listing', emoji: '🌳' },
  { id: 3, title: 'Bright 2-bedroom apartment', category: 'Apartments', location: 'Kilimani, Nairobi', price: 'KSh 75,000 / month', detail: '2 beds · Ensuite · Balcony', tag: 'To rent', emoji: '🏢' },
  { id: 4, title: 'Cement — 50kg bags', category: 'Building materials', location: 'Industrial Area, Nairobi', price: 'KSh 780 / bag', detail: 'Bulk orders welcome', tag: 'Building materials', emoji: '🧱' },
  { id: 5, title: '4-bedroom maisonette', category: 'Houses', location: 'Nakuru, Nakuru', price: 'KSh 9,900,000', detail: '4 beds · 3 baths · Gated estate', tag: 'For sale', emoji: '🏠' },
  { id: 6, title: 'Quarter-acre commercial plot', category: 'Land', location: 'Mtwapa, Kilifi', price: 'KSh 6,500,000', detail: 'Good access · Enquire for details', tag: 'For sale', emoji: '🌿' }
];

const API_BASE = import.meta.env.VITE_API_BASE || 'https://boma-poa-api-live-5gil.onrender.com';

const categories = [
  { name: 'All listings', icon: Home },
  { name: 'Land', icon: Trees },
  { name: 'Houses', icon: Home },
  { name: 'Apartments', icon: Building2 },
  { name: 'Building materials', icon: Hammer }
];

function App() {
  const [listings, setListings] = useState(() => { try { const saved = localStorage.getItem('boma-poa-listings'); return saved ? JSON.parse(saved) : initialListings; } catch { return initialListings; } });
  const [savedIds, setSavedIds] = useState(() => { try { return JSON.parse(localStorage.getItem('boma-poa-saved') || '[]'); } catch { return []; } });
  const [token, setToken] = useState(() => localStorage.getItem('boma-poa-token') || '');
  const [user, setUser] = useState(null);
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [myListings, setMyListings] = useState([]);
  const [showMine, setShowMine] = useState(false);
  const [editId, setEditId] = useState(null);
  useEffect(() => { if(token){ fetch(API_BASE + '/api/auth/me',{headers:{Authorization:'Bearer '+token}}).then(r=>{if(!r.ok)throw new Error('Session expired');return r.json();}).then(data=>setUser(data.user)).catch(()=>{localStorage.removeItem('boma-poa-token');setToken('');setUser(null);}); } }, []);
  useEffect(() => { if(token) localStorage.setItem('boma-poa-token',token); else localStorage.removeItem('boma-poa-token'); }, [token]);
  useEffect(() => { fetch(API_BASE + '/api/listings').then(r => { if (!r.ok) throw new Error('Marketplace unavailable'); return r.json(); }).then(items => setListings(items)).catch(() => setNotice('Shared listings are temporarily unavailable. Please try again shortly.')); }, []);
  useEffect(() => { try { localStorage.setItem('boma-poa-listings', JSON.stringify(listings)); } catch { setNotice('Your phone storage is full. Please use smaller listing photos.'); } }, [listings]);
  useEffect(() => { localStorage.setItem('boma-poa-saved', JSON.stringify(savedIds)); }, [savedIds]);
  const [category, setCategory] = useState('All listings');
  const [query, setQuery] = useState('');
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState({ title: '', category: 'Land', location: '', price: '', phone: '', detail: '', image: '' });

  const visible = useMemo(() => listings.filter(item => {
    const matchesCategory = category === 'All listings' || item.category === category;
    const text = (item.title + ' ' + item.location + ' ' + item.category).toLowerCase();
    const matchesSaved = !showSavedOnly || savedIds.includes(item.id);
    return matchesCategory && matchesSaved && text.includes(query.toLowerCase());
  }), [listings, category, query, savedIds, showSavedOnly]);

  function contactSeller(item) {
    const digits = String(item.phone || '').replace(/\D/g, '');
    const whatsappNumber = digits.startsWith('254') ? digits : digits.startsWith('0') ? '254' + digits.slice(1) : digits.length === 9 ? '254' + digits : '';
    if (!whatsappNumber || whatsappNumber.length !== 12) {
      setNotice('This sample listing has no seller number yet. Try a newly posted listing with a phone number.');
      return;
    }
    const message = encodeURIComponent('Hello, I found your listing on Boma Poa: ' + item.title + ' in ' + item.location + '. Is it still available?');
    window.open('https://wa.me/' + whatsappNumber + '?text=' + message, '_blank', 'noopener,noreferrer');
  }

  async function submitAuth(e) {
    e.preventDefault();
    try {
      const response = await fetch(API_BASE + '/api/auth/' + (authMode === 'register' ? 'register' : 'login'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(authForm) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not authenticate.');
      setToken(data.token); setUser(data.user); setShowAuth(false); setAuthForm({ name: '', email: '', password: '' });
      setNotice('You are signed in. You can now manage your property advertisements.');
    } catch (error) { setNotice(error.message); }
  }

  async function signOut() {
    try { if (token) await fetch(API_BASE + '/api/auth/logout', { method: 'POST', headers: { Authorization: 'Bearer ' + token } }); }
    finally { setToken(''); setUser(null); setMyListings([]); setShowMine(false); setNotice('You have signed out.'); }
  }

  async function loadMyListings() {
    if (!token) { setShowAuth(true); return; }
    try {
      const response = await fetch(API_BASE + '/api/my/listings', { headers: { Authorization: 'Bearer ' + token } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load your listings.');
      setMyListings(data); setShowMine(true);
    } catch (error) { setNotice(error.message); }
  }

  function startEdit(item) { setForm({title:item.title,category:item.category,location:item.location,price:item.price,phone:item.phone,detail:item.detail||'',image:item.image||''}); setEditId(item.id); setShowMine(false); setShowForm(true); }

  async function removeListing(id) {
    if (!window.confirm('Remove this advertisement from Boma Poa?')) return;
    try {
      const response = await fetch(API_BASE + '/api/listings/' + id, { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not remove listing.');
      setMyListings(items => items.filter(item => item.id !== id));
      setListings(items => items.filter(item => item.id !== id));
      setNotice('Your advertisement has been removed.');
    } catch (error) { setNotice(error.message); }
  }

  async function submitListing(e) {
    e.preventDefault();
    if (!token || !user) { setShowForm(false); setShowAuth(true); setNotice('Please sign in or create a seller account before submitting an advertisement.'); return; }
    const phoneDigits = String(form.phone).replace(/\D/g, '');
    const validKenyanPhone = /^(?:254[17]\d{8}|0[17]\d{8}|[17]\d{8})$/.test(phoneDigits);
    if (!validKenyanPhone) {
      setNotice('Enter a valid Kenyan mobile number, for example 0712 345 678.');
      return;
    }
    const next = { ...form, tag: 'New listing', emoji: form.category === 'Land' ? '🌳' : form.category === 'Building materials' ? '🧱' : '🏡', detail: form.detail || 'Contact seller for more information' };
    try {
      const response = await fetch(API_BASE + '/api/listings' + (editId ? '/' + editId : ''), { method: editId ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(next) });
      const saved = await response.json();
      if (!response.ok) throw new Error(saved.error || 'Could not publish listing.');
      if(editId){setListings(items=>items.map(item=>item.id===editId?saved:item));setMyListings(items=>items.map(item=>item.id===editId?saved:item));}
      else {setListings(items => [saved, ...items]);}
      setCategory('All listings');
      setShowForm(false);
      setEditId(null);
      setForm({ title: '', category: 'Land', location: '', price: '', phone: '', detail: '', image: '' });
      setNotice(editId ? 'Your advertisement has been updated.' : 'Your listing is now published for everyone on Boma Poa.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) { setNotice(error.message || 'Could not publish listing. Please try again.'); }
  }

  return <div className="app">
    <header className="topbar">
      <a className="brand" href="#"><span className="brand-mark">B</span><span>Boma<span className="brand-light">Poa</span><small>KENYA PROPERTY MARKETPLACE</small></span></a>
      <nav className={mobileMenu ? 'nav open' : 'nav'}>
        <a href="#listings" onClick={() => setMobileMenu(false)}>Browse Properties</a>
        <a href="#how" onClick={() => setMobileMenu(false)}>How It Works</a>
        {user ? <><button className="filter-btn" onClick={loadMyListings}>My Advertisements</button><button className="filter-btn" onClick={signOut}>Sign Out</button></> : <button className="filter-btn" onClick={()=>{setShowAuth(true);setAuthMode('login');}}>Seller Sign In</button>}
        <button className="post-btn" onClick={() => { setShowForm(true); setMobileMenu(false); }}><Plus size={17}/> Submit Property Listing</button>
      </nav>
      <button className="menu-btn" aria-label="Toggle menu" onClick={() => setMobileMenu(!mobileMenu)}>{mobileMenu ? <X/> : <Menu/>}</button>
    </header>

    <main>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow"><span className="pulse"></span> KENYA'S PROPERTY & CONSTRUCTION MARKETPLACE</span>
          <h1>Search Property.<br/><em>Invest with Confidence.</em></h1>
          <p>Explore residential and commercial properties, land opportunities, rental accommodation and construction materials across Kenya.</p>
          <div className="hero-search">
            <Search size={20}/>
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by property, material or location..." aria-label="Search listings"/>
            <a href="#listings" className="search-action">Search <ArrowRight size={17}/></a>
          </div>
          <div className="hero-trust"><ShieldCheck size={17}/> Explore property opportunities across Kenya</div>
        </div>
        <div className="hero-art"><div className="sun"></div><div className="hill hill-back"></div><div className="hill hill-front"></div><div className="house-art"><div className="roof"></div><div className="house-body"><div className="window"></div><div className="door"></div></div></div><div className="art-label"><span>🇰🇪</span><div><b>Serving Kenya</b><small>Your property marketplace</small></div></div></div>
      </section>

      <section className="stats"><div><b>Integrated marketplace</b><span>Property and construction solutions</span></div><div><b>Nationwide coverage</b><span>Search opportunities by location</span></div><div><b>Direct communication</b><span>Engage with listing providers</span></div></section>

      <section className="listings-section" id="listings">
        <div className="section-heading"><div><span className="eyebrow dark">PROPERTY & MATERIALS DIRECTORY</span><h2>Available Listings</h2><p>Review property advertisements and construction supply listings.</p></div><div className="filter-actions"><button className={showSavedOnly ? 'filter-btn saved-filter active' : 'filter-btn saved-filter'} onClick={() => setShowSavedOnly(value => !value)}><Heart size={16}/> Saved</button><button className="filter-btn" onClick={() => {setCategory('All listings'); setQuery(''); setShowSavedOnly(false);}}><SlidersHorizontal size={16}/> Reset Filters</button></div></div>
        <div className="categories">{categories.map(({name, icon: Icon}) => <button key={name} className={category === name ? 'category active' : 'category'} onClick={() => setCategory(name)}><Icon size={17}/>{name}</button>)}</div>
        <div className="results-line"><span>{visible.length} listings</span><span>Kenya <MapPin size={14}/></span></div><p className="marketplace-note">Notice: Certain entries are illustrative sample advertisements. Prospective purchasers and tenants should conduct independent due diligence, including verification of ownership, title documentation, approvals, advertiser identity and transaction details, before making any commitment or payment. Boma Poa is a listing and communication platform and does not receive, hold or process transaction funds.</p>
        {visible.length ? <div className="listing-grid">{visible.map(item => <article className="listing-card" key={item.id}><div className="listing-image">{item.image ? <img className="listing-photo" src={item.image} alt={item.title}/> : <span className="listing-emoji">{item.emoji}</span>}<span className="tag">{item.tag}</span><button className={savedIds.includes(item.id) ? 'heart is-saved' : 'heart'} aria-label="Save listing" onClick={() => setSavedIds(ids => ids.includes(item.id) ? ids.filter(id => id !== item.id) : [...ids, item.id])}><Heart size={18} fill={savedIds.includes(item.id) ? 'currentColor' : 'none'}/></button></div><div className="listing-info"><span className="listing-category">{item.category}</span><h3>{item.title}</h3><p className="location"><MapPin size={14}/>{item.location}</p><p className="detail">{item.detail}</p><div className="listing-bottom"><b>{item.price}</b><button aria-label="Contact seller" onClick={() => contactSeller(item)}><Phone size={15}/> WhatsApp</button></div></div></article>)}</div> : <div className="empty"><Search size={28}/><h3>No Matching Listings</h3><p>Modify your search criteria or select a different category.</p></div>}
      </section>

      <section className="sell-banner"><div><span className="eyebrow">ADVERTISE YOUR PROPERTY OR PRODUCTS</span><h2>Promote Your Listing<br/>to a Wider Audience.</h2><p>Make Contact with prospective buyers, tenants and customers searching for property and construction supplies.</p></div><button onClick={() => setShowForm(true)}>Submit an Advertisement <ArrowRight size={18}/></button></section>

      <section className="how" id="how"><span className="eyebrow dark">A MORE INFORMED PROPERTY SEARCH</span><h2>A Clear Listing Process</h2><div className="how-grid"><div><span>01</span><h3>Search</h3><p>Identify relevant advertisements by property category and location.</p></div><div><span>02</span><h3>Evaluate</h3><p>Assess listing information against your requirements.</p></div><div><span>03</span><h3>Make Contact</h3><p>Contact the advertiser directly to discuss the property or product and agree on any subsequent steps.</p></div></div></section>
    </main>

    <footer><a className="brand footer-brand" href="#"><span className="brand-mark">B</span><span>Boma<span className="brand-light">Poa</span><small>KENYA PROPERTY MARKETPLACE</small></span></a><span>© {new Date().getFullYear()} Boma Poa. Built for Kenya.</span><span>Make Informed Property Decisions.</span></footer>

    {showMine && <div className="modal-backdrop" onClick={()=>setShowMine(false)}><section className="modal seller-dashboard" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setShowMine(false)} aria-label="Close"><X/></button><span className="eyebrow dark">SELLER ACCOUNT</span><h2>My Advertisements</h2><p className="modal-intro">Manage the advertisements submitted through your account.</p>{myListings.length ? myListings.map(item=><div className="seller-row" key={item.id}><div><b>{item.title}</b><small>{item.category} · {item.location} · {item.price}</small></div><div className="seller-actions"><button className="edit-listing" onClick={()=>startEdit(item)}>Edit</button><button className="remove-listing" onClick={()=>removeListing(item.id)}>Remove</button></div></div>) : <p className="modal-intro">You have not submitted any advertisements yet.</p>}</section></div>}
    {showAuth && <div className="modal-backdrop" onClick={()=>setShowAuth(false)}><section className="modal auth-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setShowAuth(false)} aria-label="Close"><X/></button><span className="eyebrow dark">BOMA POA SELLER PORTAL</span><h2>{authMode==='register'?'Create Seller Account':'Seller Sign In'}</h2><p className="modal-intro">Create an account to submit and manage your property or construction advertisements.</p><form onSubmit={submitAuth}>{authMode==='register'&&<label>Full Name<input required minLength="2" value={authForm.name} onChange={e=>setAuthForm({...authForm,name:e.target.value})} autoComplete="name" placeholder="Your full name"/></label>}<label>Email Address<input required type="email" value={authForm.email} onChange={e=>setAuthForm({...authForm,email:e.target.value})} autoComplete="email" placeholder="you@example.com"/></label><label>Password<input required type="password" minLength={authMode==='register'?10:1} value={authForm.password} onChange={e=>setAuthForm({...authForm,password:e.target.value})} autoComplete={authMode==='register'?'new-password':'current-password'} placeholder={authMode==='register'?'At least 10 characters':'Your password'}/></label><button className="submit-btn" type="submit">{authMode==='register'?'Create Account':'Sign In'} <ArrowRight size={17}/></button></form><button className="auth-switch" onClick={()=>setAuthMode(authMode==='register'?'login':'register')}>{authMode==='register'?'Already have an account? Sign in':'New to Boma Poa? Create a seller account'}</button></section></div>}
    {notice && <div className="toast" role="status">{notice}<button onClick={() => setNotice('')}>×</button></div>}
    {showForm && <div className="modal-backdrop" onClick={() => setShowForm(false)}><section className="modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setShowForm(false)} aria-label="Close"><X/></button><span className="eyebrow dark">REACH YOUR NEXT CUSTOMER</span><h2>{editId ? 'Edit Property Advertisement' : 'Submit a Property Advertisement'}</h2><p className="modal-intro">Provide accurate information about the property or product. Once submitted, the advertisement will be displayed on the marketplace. Interested parties may contact you directly. Any transaction and payment arrangements are made independently between the parties. Do not disclose your M-Pesa PIN or transfer funds before completing appropriate due diligence.</p><form onSubmit={submitListing}><label>Advertisement Title<input required value={form.title} onChange={e => setForm({...form,title:e.target.value})} placeholder="e.g. 3-bedroom house in Kitengela"/></label><label>Category<select value={form.category} onChange={e => setForm({...form,category:e.target.value})}><option>Land</option><option>Houses</option><option>Apartments</option><option>Building materials</option></select></label><label>Property / Product Location<input required value={form.location} onChange={e => setForm({...form,location:e.target.value})} placeholder="Town, county"/></label><label>Asking Price / Rental Rate<input required value={form.price} onChange={e => setForm({...form,price:e.target.value})} placeholder="e.g. KSh 3,000,000"/></label><label>Advertiser Contact Number<input required value={form.phone} onChange={e => setForm({...form,phone:e.target.value})} placeholder="07XX XXX XXX"/></label><label>Description and Additional Information<textarea value={form.detail} onChange={e => setForm({...form,detail:e.target.value})} placeholder="Describe your property or materials"/></label><label>Upload Property / Product Image<input type="file" accept="image/*" onChange={e => { const file=e.target.files?.[0]; if(!file) return; if(file.size>1200000){setNotice('Choose a photo smaller than 1.2 MB.'); e.target.value=''; return;} const reader=new FileReader(); reader.onload=()=>setForm(prev=>({...prev,image:reader.result})); reader.readAsDataURL(file); }}/></label><button className="submit-btn" type="submit">{editId ? 'Save Changes' : 'Submit Advertisement'} <ArrowRight size={17}/></button></form></section></div>}
  </div>;
}

createRoot(document.getElementById('root')).render(<App/>);