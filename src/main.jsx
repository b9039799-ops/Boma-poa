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

const API_BASE = 'https://boma-poa-api.onrender.com';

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
  useEffect(() => { try { localStorage.setItem('boma-poa-listings', JSON.stringify(listings)); } catch { setNotice('Your phone storage is full. Please use smaller listing photos.'); } }, [listings]);
  useEffect(() => { localStorage.setItem('boma-poa-saved', JSON.stringify(savedIds)); }, [savedIds]);
  useEffect(() => {
    let active = true;
    fetch(API_BASE + '/api/listings')
      .then(response => { if (!response.ok) throw new Error('Marketplace unavailable'); return response.json(); })
      .then(items => { if (active) setListings(items); })
      .catch(() => { if (active) setNotice('Shared marketplace is connecting. Please try again shortly.'); });
    return () => { active = false; };
  }, []);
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

  async function submitListing(e) {
    e.preventDefault();
    const phoneDigits = String(form.phone).replace(/\D/g, '');
    const validKenyanPhone = /^(?:254[17]\d{8}|0[17]\d{8}|[17]\d{8})$/.test(phoneDigits);
    if (!validKenyanPhone) {
      setNotice('Enter a valid Kenyan mobile number, for example 0712 345 678.');
      return;
    }
    const next = { ...form, tag: 'New listing', emoji: form.category === 'Land' ? '🌳' : form.category === 'Building materials' ? '🧱' : '🏡', detail: form.detail || 'Contact seller for more information' };
    try {
      const response = await fetch(API_BASE + '/api/listings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(next) });
      const saved = await response.json();
      if (!response.ok) throw new Error(saved.error || 'Could not publish listing.');
      setListings(items => [saved, ...items]);
    } catch (error) {
      setNotice(error.message || 'Could not publish listing. Please try again.');
      return;
    }
    setCategory('All listings');
    setShowForm(false);
    setForm({ title: '', category: 'Land', location: '', price: '', phone: '', detail: '', image: '' });
    setNotice('Your listing has been published to the shared Boma Poa marketplace.');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return <div className="app">
    <header className="topbar">
      <a className="brand" href="#"><span className="brand-mark">B</span><span>Boma<span className="brand-light">Poa</span><small>KENYA PROPERTY MARKETPLACE</small></span></a>
      <nav className={mobileMenu ? 'nav open' : 'nav'}>
        <a href="#listings" onClick={() => setMobileMenu(false)}>Explore</a>
        <a href="#how" onClick={() => setMobileMenu(false)}>How it works</a>
        <button className="post-btn" onClick={() => { setShowForm(true); setMobileMenu(false); }}><Plus size={17}/> Post a listing</button>
      </nav>
      <button className="menu-btn" aria-label="Toggle menu" onClick={() => setMobileMenu(!mobileMenu)}>{mobileMenu ? <X/> : <Menu/>}</button>
    </header>

    <main>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow"><span className="pulse"></span> YOUR HOME. YOUR LAND. YOUR KENYA.</span>
          <h1>Find a place to<br/><em>call your own.</em></h1>
          <p>Discover land, beautiful homes, apartments and quality building materials — all in one place.</p>
          <div className="hero-search">
            <Search size={20}/>
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by property, material or location..." aria-label="Search listings"/>
            <a href="#listings" className="search-action">Search <ArrowRight size={17}/></a>
          </div>
          <div className="hero-trust"><ShieldCheck size={17}/> Explore listings from across Kenya</div>
        </div>
        <div className="hero-art"><div className="sun"></div><div className="hill hill-back"></div><div className="hill hill-front"></div><div className="house-art"><div className="roof"></div><div className="house-body"><div className="window"></div><div className="door"></div></div></div><div className="art-label"><span>🇰🇪</span><div><b>Made for Kenya</b><small>Property starts here</small></div></div></div>
      </section>

      <section className="stats"><div><b>One marketplace</b><span>Everything for your next move</span></div><div><b>Across Kenya</b><span>Explore different counties</span></div><div><b>Simple & direct</b><span>Connect with sellers</span></div></section>

      <section className="listings-section" id="listings">
        <div className="section-heading"><div><span className="eyebrow dark">FIND YOUR NEXT OPPORTUNITY</span><h2>Explore listings</h2><p>Browse property and building essentials in one place.</p></div><div className="filter-actions"><button className={showSavedOnly ? 'filter-btn saved-filter active' : 'filter-btn saved-filter'} onClick={() => setShowSavedOnly(value => !value)}><Heart size={16}/> Saved</button><button className="filter-btn" onClick={() => {setCategory('All listings'); setQuery(''); setShowSavedOnly(false);}}><SlidersHorizontal size={16}/> Clear filters</button></div></div>
        <div className="categories">{categories.map(({name, icon: Icon}) => <button key={name} className={category === name ? 'category active' : 'category'} onClick={() => setCategory(name)}><Icon size={17}/>{name}</button>)}</div>
        <div className="results-line"><span>{visible.length} listings</span><span>Kenya <MapPin size={14}/></span></div><p className="marketplace-note">Some listings shown are examples for demonstration. Always inspect a property and independently verify ownership, documents, seller identity and payment details before sending money. Boma Poa does not collect or hold payments.</p>
        {visible.length ? <div className="listing-grid">{visible.map(item => <article className="listing-card" key={item.id}><div className="listing-image">{item.image ? <img className="listing-photo" src={item.image} alt={item.title}/> : <span className="listing-emoji">{item.emoji}</span>}<span className="tag">{item.tag}</span><button className={savedIds.includes(item.id) ? 'heart is-saved' : 'heart'} aria-label="Save listing" onClick={() => setSavedIds(ids => ids.includes(item.id) ? ids.filter(id => id !== item.id) : [...ids, item.id])}><Heart size={18} fill={savedIds.includes(item.id) ? 'currentColor' : 'none'}/></button></div><div className="listing-info"><span className="listing-category">{item.category}</span><h3>{item.title}</h3><p className="location"><MapPin size={14}/>{item.location}</p><p className="detail">{item.detail}</p><div className="listing-bottom"><b>{item.price}</b><button aria-label="Contact seller" onClick={() => contactSeller(item)}><Phone size={15}/> WhatsApp</button></div></div></article>)}</div> : <div className="empty"><Search size={28}/><h3>No listings found</h3><p>Try another search or category.</p></div>}
      </section>

      <section className="sell-banner"><div><span className="eyebrow">HAVE SOMETHING TO SELL?</span><h2>Put your property<br/>in the spotlight.</h2><p>Reach people looking for land, homes and building materials.</p></div><button onClick={() => setShowForm(true)}>Post your listing <ArrowRight size={18}/></button></section>

      <section className="how" id="how"><span className="eyebrow dark">A BETTER WAY TO FIND</span><h2>Simple from start to finish</h2><div className="how-grid"><div><span>01</span><h3>Discover</h3><p>Search listings by category and location.</p></div><div><span>02</span><h3>Compare</h3><p>Review details and find what suits your needs.</p></div><div><span>03</span><h3>Connect</h3><p>Contact the seller directly to take the next step.</p></div></div></section>
    </main>

    <footer><a className="brand footer-brand" href="#"><span className="brand-mark">B</span><span>Boma<span className="brand-light">Poa</span><small>KENYA PROPERTY MARKETPLACE</small></span></a><span>© {new Date().getFullYear()} Boma Poa. Built for Kenya.</span><span>Browse smart. Build better.</span></footer>

    {notice && <div className="toast" role="status">{notice}<button onClick={() => setNotice('')}>×</button></div>}
    {showForm && <div className="modal-backdrop" onClick={() => setShowForm(false)}><section className="modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setShowForm(false)} aria-label="Close"><X/></button><span className="eyebrow dark">REACH YOUR NEXT CUSTOMER</span><h2>Post a listing</h2><p className="modal-intro">Add the details below. Your listing will be published for other visitors to see. Buyers will contact you directly and arrange payment with you outside Boma Poa. Never share your M-Pesa PIN or send money before verifying the deal.</p><form onSubmit={submitListing}><label>Listing title<input required value={form.title} onChange={e => setForm({...form,title:e.target.value})} placeholder="e.g. 3-bedroom house in Kitengela"/></label><label>Category<select value={form.category} onChange={e => setForm({...form,category:e.target.value})}><option>Land</option><option>Houses</option><option>Apartments</option><option>Building materials</option></select></label><label>Location<input required value={form.location} onChange={e => setForm({...form,location:e.target.value})} placeholder="Town, county"/></label><label>Price<input required value={form.price} onChange={e => setForm({...form,price:e.target.value})} placeholder="e.g. KSh 3,000,000"/></label><label>Phone number<input required value={form.phone} onChange={e => setForm({...form,phone:e.target.value})} placeholder="07XX XXX XXX"/></label><label>More details<textarea value={form.detail} onChange={e => setForm({...form,detail:e.target.value})} placeholder="Describe your property or materials"/></label><label>Listing photo<input type="file" accept="image/*" onChange={e => { const file=e.target.files?.[0]; if(!file) return; if(file.size>1200000){setNotice('Choose a photo smaller than 1.2 MB.'); e.target.value=''; return;} const reader=new FileReader(); reader.onload=()=>setForm(prev=>({...prev,image:reader.result})); reader.readAsDataURL(file); }}/></label><button className="submit-btn" type="submit">Add listing <ArrowRight size={17}/></button></form></section></div>}
  </div>;
}

createRoot(document.getElementById('root')).render(<App/>);