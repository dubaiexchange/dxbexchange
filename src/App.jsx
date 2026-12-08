import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from './lib/supabase';
import { ArrowDownUp, ArrowRight, ArrowUpRight, Check, ChevronDown, Clock3, Globe2, Menu, ShieldCheck, Smartphone, Sparkles, Wallet, X, Search, Copy, CircleHelp, Send, TrendingUp, LockKeyhole } from 'lucide-react';

const initialCurrencies = [
  { code: 'INR', name: 'Indian Rupee', flag: '🇮🇳' },
  { code: 'PKR', name: 'Pakistani Rupee', flag: '🇵🇰' },
  { code: 'PHP', name: 'Philippine Peso', flag: '🇵🇭' },
  { code: 'BDT', name: 'Bangladeshi Taka', flag: '🇧🇩' },
  { code: 'NPR', name: 'Nepalese Rupee', flag: '🇳🇵' },
  { code: 'LKR', name: 'Sri Lankan Rupee', flag: '🇱🇰' },
  { code: 'EUR', name: 'Euro', flag: '🇪🇺' },
  { code: 'GBP', name: 'British Pound', flag: '🇬🇧' },
  { code: 'USD', name: 'US Dollar', flag: '🇺🇸' },
];
const currencyFlags = { AED:'🇦🇪', INR:'🇮🇳', PKR:'🇵🇰', PHP:'🇵🇭', BDT:'🇧🇩', NPR:'🇳🇵', LKR:'🇱🇰', EUR:'🇪🇺', GBP:'🇬🇧', USD:'🇺🇸', SAR:'🇸🇦', QAR:'🇶🇦', KWD:'🇰🇼', BHD:'🇧🇭', OMR:'🇴🇲', JPY:'🇯🇵', CNY:'🇨🇳', CAD:'🇨🇦', AUD:'🇦🇺', SGD:'🇸🇬', MYR:'🇲🇾', THB:'🇹🇭', TRY:'🇹🇷', CHF:'🇨🇭', NZD:'🇳🇿', ZAR:'🇿🇦', NGN:'🇳🇬', KES:'🇰🇪', EGP:'🇪🇬', RUB:'🇷🇺' };
const popularCodes = ['INR','PKR','PHP','BDT','NPR','LKR','EUR','GBP','USD','SAR'];

function App() {
  const [amount, setAmount] = useState('1000');
  const [currency, setCurrency] = useState('INR');
  const [currencies, setCurrencies] = useState(initialCurrencies);
  const [liveRates, setLiveRates] = useState({});
  const [ratesUpdatedAt, setRatesUpdatedAt] = useState('');
  const [ratesError, setRatesError] = useState('');
  const [ratesLoading, setRatesLoading] = useState(true);
  const [active, setActive] = useState('Home');
  const [modal, setModal] = useState('');
  const [tracking, setTracking] = useState('');
  const [tracked, setTracked] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [copied, setCopied] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authMessage, setAuthMessage] = useState('');
  const handleAuth = async () => {
    if (!supabase) { setAuthMessage('Supabase is not configured. Please try again later.'); return; }
    if (modal === 'register') {
      const { data, error } = await supabase.auth.signUp({ email: loginEmail, password: loginPassword });
      setAuthMessage(error ? error.message : (data?.session ? 'Account created successfully.' : 'Account created. Check your email to confirm your address before signing in.'));
      return;
    }
    const { error } = await supabase.auth.signInWithPassword({ email: loginEmail, password: loginPassword });
    setAuthMessage(error ? error.message : 'Signed in successfully.');
  };
  useEffect(() => {
    let cancelled = false;
    const loadRates = async () => {
      try {
        const [ratesResponse, currenciesResponse] = await Promise.all([
          fetch('https://api.exchangerate.dev/v1/latest/AED'),
          fetch('https://api.exchangerate.dev/v1/currencies'),
        ]);
        if (!ratesResponse.ok) throw new Error(ratesResponse.status === 429 ? 'Rate service is busy. Please try again shortly.' : 'Unable to load exchange rates.');
        const ratesData = await ratesResponse.json();
        if (ratesData.result !== 'success' || !ratesData.rates) throw new Error(ratesData.message || 'Exchange-rate data is temporarily unavailable.');
        let metadata = [];
        if (currenciesResponse.ok) {
          const currencyData = await currenciesResponse.json();
          const raw = currencyData.currencies || currencyData.data || currencyData;
          metadata = Array.isArray(raw) ? raw : Object.entries(raw || {}).map(([code, value]) => typeof value === 'string' ? { code, name: value } : { code, ...value });
        }
        const names = new Map(metadata.map(item => [item.code || item.currency, item.name || item.display_name || item.code]));
        const displayNames = new Intl.DisplayNames(['en'], { type: 'currency' });
        const codes = Object.keys(ratesData.rates).filter(code => /^[A-Z]{3}$/.test(code));
        const list = codes.map(code => ({ code, name: names.get(code) || (() => { try { return displayNames.of(code) || code; } catch { return code; } })(), flag: currencyFlags[code] || '🌐' }));
        list.sort((a, b) => { const ai = popularCodes.indexOf(a.code), bi = popularCodes.indexOf(b.code); return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi) || a.code.localeCompare(b.code); });
        if (!cancelled) {
          setLiveRates({ AED: 1, ...ratesData.rates });
          setCurrencies(list.length ? list : initialCurrencies);
          setRatesUpdatedAt(ratesData.data_updated_at || ratesData.timestamp || '');
          setRatesError('');
        }
      } catch (error) {
        if (!cancelled) setRatesError(error.message || 'Could not load exchange rates.');
      } finally {
        if (!cancelled) setRatesLoading(false);
      }
    };
    loadRates();
    const refresh = setInterval(loadRates, 15 * 60 * 1000);
    return () => { cancelled = true; clearInterval(refresh); };
  }, []);
  const selected = currencies.find(c => c.code === currency) || currencies[0];
  const selectedRate = liveRates[currency];
  const converted = useMemo(() => Number.isFinite(selectedRate) ? (Math.max(0, Number(amount) || 0) * selectedRate).toLocaleString('en-US', { maximumFractionDigits: 2 }) : '—', [amount, selectedRate]);
  const nav = ['Home', 'Exchange Rates', 'Track Transfer'];
  const go = (item) => { setActive(item); setMobileMenu(false); if (item === 'Send Money') setModal('send'); if (item === 'Track Transfer') document.getElementById('track')?.scrollIntoView({ behavior: 'smooth' }); else if (item === 'Exchange Rates') document.getElementById('rates')?.scrollIntoView({ behavior: 'smooth' }); else window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const submitTrack = (e) => { e.preventDefault(); setTracked(Boolean(tracking.trim())); };
  return <div className="app-shell">
    <div className="topline"><span><span className="live-dot"/> A smarter way to move money</span><span className="top-right"><ShieldCheck size={14}/> Secure transfers · Personal support</span></div>
    <header className="header">
      <a className="brand" href="#" onClick={() => go('Home')}><span className="brand-mark">DX</span><span>DUBAI<span className="brand-gold"> EXCHANGE</span><small>MOVE MONEY WITH CONFIDENCE</small></span></a>
      <nav className={mobileMenu ? 'nav open' : 'nav'}>{nav.map(n => <button key={n} className={active === n ? 'nav-link active' : 'nav-link'} onClick={() => go(n)}>{n}</button>)}</nav>
      <div className="header-actions"><button className="login-btn" onClick={() => {setAuthMessage('');setModal('login');}}>Log in</button><button className="login-btn" onClick={() => {setAuthMessage('');setModal('register');}}>Register</button></div>
      <button className="menu-btn" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle menu">{mobileMenu ? <X/> : <Menu/>}</button>
    </header>

    <main>
      <section className="hero">
        <div className="hero-glow"/>
        <div className="hero-copy">
          <div className="eyebrow"><Sparkles size={14}/> YOUR WORLD. YOUR MONEY. SIMPLIFIED.</div>
          <h1>Borderless money.<br/><em>Boundless</em> possibilities.</h1>
          <p className="hero-sub">A simpler way to exchange currencies and send money across borders. Built around clarity, care and confidence.</p>
          <div className="hero-buttons"><button className="outline-btn large" onClick={() => go('Exchange Rates')}>Explore exchange rates</button></div>
          <div className="trust-row"><div className="avatars"><span>AS</span><span>MK</span><span>RJ</span></div><div><strong>Here for every journey</strong><small>Thoughtful support, every step of the way</small></div></div>
        </div>
        <div className="calculator-card">
          <div className="card-heading"><div><span className="mini-label">QUICK CONVERSION</span><h2>Exchange calculator</h2></div><span className="calc-icon"><ArrowDownUp size={19}/></span></div>
          <p className="muted">See an estimated conversion in seconds.</p>
          <label className="field-label">YOU SEND</label>
          <div className="money-input"><span className="currency-prefix">AED</span><input aria-label="Amount in AED" type="number" min="0" value={amount} onChange={e => setAmount(e.target.value)}/><span className="country-chip">🇦🇪 UAE</span></div>
          <div className="swap-line"><span/><span className="swap-icon"><ArrowDownUp size={16}/></span><span/></div>
          <label className="field-label">RECIPIENT GETS</label>
          <div className="money-input recipient"><span className="flag">{selected.flag}</span><select value={currency} onChange={e => setCurrency(e.target.value)} aria-label="Recipient currency">{currencies.map(c => <option key={c.code} value={c.code}>{c.code} · {c.name}</option>)}</select><strong>{converted}</strong></div>
          <div className="rate-note"><span>{ratesLoading ? "Loading live rates…" : ratesError ? "Rate unavailable" : "Indicative API rate"}</span><strong>{Number.isFinite(selectedRate) ? `1 AED = ${selectedRate.toLocaleString("en-US", { maximumSignificantDigits: 7 })} ${currency}` : "—"}</strong></div>
          <div className="fee-row"><span>Transfer fee</span><strong>To be confirmed</strong></div>
          <button className="gold-btn full" onClick={() => setModal('send')}>Send money <ArrowRight size={17}/></button>
          <p className="disclaimer">Illustrative rates only. Final rate, fees and delivery time are confirmed before any transfer.</p>
        </div>
        <div className="hero-stamp"><Globe2 size={18}/><span>MADE FOR<br/><b>THE WORLD</b></span></div>
      </section>

      <section className="benefits">
        <div><span className="benefit-icon"><ShieldCheck/></span><span><b>Security-minded</b><small>Your trust comes first</small></span></div>
        <div><span className="benefit-icon"><TrendingUp/></span><span><b>Clear exchange rates</b><small>Know what to expect</small></span></div>
        <div><span className="benefit-icon"><Clock3/></span><span><b>Transfer updates</b><small>Stay informed along the way</small></span></div>
        <div><span className="benefit-icon"><Smartphone/></span><span><b>Simple experience</b><small>Designed around you</small></span></div>
      </section>

      <section className="section rates-section" id="rates">
        <div className="section-heading"><div><div className="eyebrow">CURRENCY AT A GLANCE</div><h2>Popular exchange rates</h2><p>Indicative rates to help you plan your next transfer. Rates refresh automatically every 15 minutes.</p></div><button className="text-link" onClick={() => setModal('rates')}>View all currencies <ArrowRight size={16}/></button></div>
        <div className="rate-grid">{currencies.filter(c => popularCodes.includes(c.code)).slice(0,6).map(c => <button className="rate-card" key={c.code} onClick={() => {setCurrency(c.code); document.querySelector('.calculator-card')?.scrollIntoView({behavior:'smooth',block:'center'});}}><span className="rate-flag">{c.flag}</span><span className="rate-country"><b>{c.code}</b><small>{c.name}</small></span><span className="rate-value"><b>{Number.isFinite(liveRates[c.code]) ? liveRates[c.code].toLocaleString("en-US", { maximumSignificantDigits: 7 }) : "—"}</b><small>1 AED</small></span><ArrowUpRight className="rate-arrow" size={16}/></button>)}</div>
        <p className="small-note">{ratesError || (ratesUpdatedAt ? "Rates updated: " + new Date(ratesUpdatedAt).toLocaleString() + ". " : "Loading rate timestamp. ")}Indicative rates only; final payout rates are confirmed separately. Data: <a href="https://exchangerate.dev/" target="_blank" rel="noreferrer">Rates by ExchangeRate.dev</a>.</p>
      </section>

      <section className="journey">
        <div className="journey-copy"><div className="eyebrow">MADE TO FEEL EFFORTLESS</div><h2>Every transfer has<br/>a <em>reason.</em></h2><p>Family, new beginnings, opportunities across the world. Whatever brings you here, we believe sending money should feel straightforward.</p><button className="gold-btn" onClick={() => setModal('send')}>Make your next move <ArrowRight size={16}/></button></div>
        <div className="journey-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="globe">◎</div><div className="float-card float-one"><span>🇦🇪</span><b>Dubai</b><small>Sending hub</small></div><div className="float-card float-two"><span>🇮🇳</span><b>India</b><small>Across borders</small></div><div className="route route-one"/><div className="route route-two"/></div>
      </section>

      <section className="section track-section" id="track">
        <div className="track-panel"><div className="track-icon"><Send size={22}/></div><div className="track-copy"><div className="eyebrow">STAY IN THE LOOP</div><h2>Your transfer, <em>kept in view.</em></h2><p>Enter your reference number to check a transfer status. Tracking is a demo interface until connected to a live transfer system.</p></div><form className="track-form" onSubmit={submitTrack}><label htmlFor="tracking">TRANSFER REFERENCE</label><div className="track-input"><input id="tracking" placeholder="e.g. DX-2026-000123" value={tracking} onChange={e => {setTracking(e.target.value);setTracked(false);}}/><button type="submit" aria-label="Check transfer"><ArrowRight/></button></div>{tracked && <div className="track-result"><Clock3 size={15}/> Demo mode: no live transfer found for “{tracking}”.</div>}</form></div>
      </section>

      <section className="section steps-section"><div className="section-heading centered"><div className="eyebrow">A CLEARER WAY FORWARD</div><h2>Three steps. One simpler journey.</h2></div><div className="steps-grid"><div className="step"><span>01</span><div className="step-icon"><Wallet/></div><h3>Plan your transfer</h3><p>Choose a destination and see an indicative conversion.</p></div><div className="step"><span>02</span><div className="step-icon"><LockKeyhole/></div><h3>Confirm your details</h3><p>Review the final rate, fees and recipient information.</p></div><div className="step"><span>03</span><div className="step-icon"><Check/></div><h3>Follow your money</h3><p>Get updates as your transfer progresses.</p></div></div></section>
    </main>

    <footer className="footer"><div className="footer-main"><a className="brand footer-brand" href="#"><span className="brand-mark">DX</span><span>DUBAI<span className="brand-gold"> EXCHANGE</span><small>MOVE MONEY WITH CONFIDENCE</small></span></a><p>Connecting people and possibilities, one transfer at a time.</p><div className="footer-links"><button onClick={() => setModal('help')}>Help & support</button><button onClick={() => setModal('privacy')}>Privacy</button><button onClick={() => setModal('terms')}>Terms</button><button onClick={() => setModal('admin')}>Admin preview</button></div></div><div className="footer-bottom"><span>© 2026 Dubai Exchange. All rights reserved.</span><span>Website concept preview · Not a live remittance service</span></div></footer>

    {modal && <div className="modal-backdrop" onMouseDown={e => {if(e.target === e.currentTarget) setModal('');}}><div className="modal"><button className="modal-close" onClick={() => setModal('')} aria-label="Close"><X/></button>{(modal === 'login' || modal === 'register') ? <><div className="modal-symbol"><LockKeyhole/></div><div className="eyebrow">{modal === 'register' ? 'CREATE YOUR ACCOUNT' : 'WELCOME BACK'}</div><h2>{modal === 'register' ? 'Register with Dubai Exchange' : 'Log in to your account'}</h2><p>{modal === 'register' ? 'Create your customer account using your email and a password.' : 'Sign in to access your account.'}</p><label>Email address</label><input className="modal-input" type="email" autoComplete="email" placeholder="Enter email" value={loginEmail} onChange={e => setLoginEmail(e.target.value)}/><label>Password</label><input className="modal-input" type="password" autoComplete={modal === 'register' ? 'new-password' : 'current-password'} placeholder="At least 6 characters" value={loginPassword} onChange={e => setLoginPassword(e.target.value)}/><button className="gold-btn full" onClick={handleAuth}>{modal === 'register' ? 'Create account' : 'Continue'} <ArrowRight size={16}/></button>{authMessage && <p role="status">{authMessage}</p>}<p className="auth-switch">{modal === 'register' ? 'Already registered?' : 'New to Dubai Exchange?'} <button className="text-link" onClick={() => {setAuthMessage('');setModal(modal === 'register' ? 'login' : 'register');}}>{modal === 'register' ? 'Log in' : 'Create an account'}</button></p></> : modal === 'send' ? <><div className="modal-symbol"><Send/></div><div className="eyebrow">START A TRANSFER</div><h2>Let's get you moving.</h2><p>You're viewing a website preview. No payment or money transfer can be submitted from this page.</p><div className="modal-summary"><span>Sending from</span><b>🇦🇪 United Arab Emirates · AED</b><span>Destination</span><b>{selected.flag} {selected.name} · {currency}</b><span>Estimated recipient amount</span><b>{converted} {currency}</b></div><button className="gold-btn full" onClick={() => setModal('login')}>Continue to sign in <ArrowRight size={16}/></button></> : modal === 'admin' ? <><div className="modal-symbol"><ShieldCheck/></div><div className="eyebrow">ADMIN CONSOLE PREVIEW</div><h2>Operations overview</h2><p>Sample dashboard metrics for design review only. No customer or transaction records are connected.</p><div className="admin-stats"><div><small>Transfers today</small><b>—</b></div><div><small>Pending review</small><b>—</b></div><div><small>Volume (AED)</small><b>—</b></div></div><div className="demo-warning">Demo interface · Secure admin authentication and backend required.</div></> : <><div className="modal-symbol"><CircleHelp/></div><div className="eyebrow">DUBAI EXCHANGE</div><h2>{modal === 'rates' ? 'Currency list' : modal === 'help' ? 'How can we help?' : modal === 'privacy' ? 'Privacy information' : 'Terms of use'}</h2><p>{modal === 'rates' ? ''Live indicative rates are available for ' + currencies.length + ' supported currencies. Last data update: ' + (ratesUpdatedAt ? new Date(ratesUpdatedAt).toLocaleString() : 'not available yet') + '.' : modal === 'help' ? 'Customer support channels will be added before launch. Please do not submit personal or financial information through this demo.' : 'This is a website concept preview. Privacy, terms and regulatory disclosures must be reviewed and published by the operating business before launch.'}</p><button className="gold-btn full" onClick={() => setModal('')}>Got it <Check size={16}/></button></>}</div></div>}
  </div>;
}
export default App;