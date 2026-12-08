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
  const [currentUser, setCurrentUser] = useState(null);
  const [page, setPage] = useState('home');
  const [kycRecord, setKycRecord] = useState(null);
  const [beneficiaries, setBeneficiaries] = useState([]);
  const [fundRequests, setFundRequests] = useState([]);
  const [busy, setBusy] = useState(false);
  const [formMessage, setFormMessage] = useState('');
  const [kycForm, setKycForm] = useState({ full_name:'', date_of_birth:'', nationality:'', residential_address:'', id_type:'emirates_id', id_number:'' });
  const [kycFile, setKycFile] = useState(null);
  const [beneficiaryForm, setBeneficiaryForm] = useState({ full_name:'', country:'India', payout_method:'bank_transfer', account_or_wallet:'', bank_name:'' });
  const [fundForm, setFundForm] = useState({ amount:'', funding_method:'bank_transfer', reference_note:'' });
  const [fundProof, setFundProof] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminKyc, setAdminKyc] = useState([]);
  const [adminFunds, setAdminFunds] = useState([]);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installAvailable, setInstallAvailable] = useState(false);
  const loadCustomerData = async (user) => {
    if (!supabase || !user) return;
    const [kyc, bene, funds, admin] = await Promise.all([
      supabase.from('kyc_submissions').select('*').eq('user_id', user.id).maybeSingle(),
      supabase.from('beneficiaries').select('*').eq('user_id', user.id).order('created_at', { ascending:false }),
      supabase.from('fund_requests').select('*').eq('user_id', user.id).order('created_at', { ascending:false }),
      supabase.from('admin_users').select('user_id').eq('user_id', user.id).maybeSingle()
    ]);
    if (kyc.error) setFormMessage(kyc.error.message);
    setKycRecord(kyc.data || null); setBeneficiaries(bene.data || []); setFundRequests(funds.data || []);
    setIsAdmin(Boolean(admin.data));
    if (kyc.data?.status === 'approved') setKycForm(v => ({...v, full_name:kyc.data.full_name}));
  };
  const loadAdminData = async () => {
    if (!supabase || !isAdmin) return;
    const [kyc, funds] = await Promise.all([
      supabase.from('kyc_submissions').select('*').order('submitted_at', { ascending:false }),
      supabase.from('fund_requests').select('*').order('created_at', { ascending:false })
    ]);
    if (kyc.error || funds.error) setFormMessage(kyc.error?.message || funds.error?.message);
    setAdminKyc(kyc.data || []); setAdminFunds(funds.data || []);
  };
  const reviewKyc = async (record, status) => {
    const note = window.prompt(status === 'approved' ? 'Optional approval note:' : 'Reason for rejection:');
    if (status === 'rejected' && note === null) return;
    const { error } = await supabase.from('kyc_submissions').update({status, review_notes:note || null, reviewed_at:new Date().toISOString()}).eq('id', record.id);
    if (error) setFormMessage(error.message); else { setFormMessage('KYC status updated.'); await loadAdminData(); }
  };
  const reviewFunding = async (record, status) => {
    const note = window.prompt('Optional review note:'); if (note === null) return;
    const { error } = await supabase.from('fund_requests').update({status}).eq('id', record.id);
    if (error) setFormMessage(error.message); else { setFormMessage('Funding request status updated.'); await loadAdminData(); }
  };
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        setCurrentUser(data.session.user);
        setPage('account');
        loadCustomerData(data.session.user);
      }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setCurrentUser(session.user);
        setPage('account');
        setModal('');
        loadCustomerData(session.user);
      } else {
        setCurrentUser(null);
        setPage('home');
      }
    });
    return () => listener.subscription.unsubscribe();
  }, []);
  const handleAuth = async () => {
    if (!supabase) { setAuthMessage('Supabase is not configured. Please try again later.'); return; }
    setBusy(true);
    try {
      if (modal === 'register') {
        const { data, error } = await supabase.auth.signUp({ email: loginEmail, password: loginPassword });
        if (error) throw error;
        if (data.session?.user) {
          setCurrentUser(data.session.user);
          setPage('account');
          setModal('');
          await loadCustomerData(data.session.user);
        } else {
          setAuthMessage('Account created. Check your email to confirm your address, then log in.');
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email: loginEmail, password: loginPassword });
        if (error) throw error;
        setCurrentUser(data.user);
        setPage('account');
        setModal('');
        await loadCustomerData(data.user);
      }
    } catch (error) {
      setAuthMessage(error.message || 'Unable to authenticate. Please try again.');
    } finally { setBusy(false); }
  };
  const submitKyc = async (e) => {
    e.preventDefault();
    if (!currentUser || !kycFile) { setFormMessage('Please select a clear ID document.'); return; }
    setBusy(true); setFormMessage('');
    try {
      const ext = kycFile.name.split('.').pop().toLowerCase();
      const path = currentUser.id + '/' + Date.now() + '.' + ext;
      const upload = await supabase.storage.from('customer-kyc').upload(path, kycFile, { upsert:false });
      if (upload.error) throw upload.error;
      const { data, error } = await supabase.from('kyc_submissions').insert({
        user_id:currentUser.id, ...kycForm, document_path:path, status:'pending'
      }).select().single();
      if (error) throw error;
      setKycRecord(data);
      setFormMessage('KYC submitted successfully. Your documents are pending review.');
    } catch (error) { setFormMessage(error.message || 'KYC submission failed.'); }
    finally { setBusy(false); }
  };
  const submitBeneficiary = async (e) => {
    e.preventDefault();
    if (!currentUser || kycRecord?.status !== 'approved') return;
    setBusy(true); setFormMessage('');
    const { error } = await supabase.from('beneficiaries').insert({ user_id:currentUser.id, ...beneficiaryForm });
    if (error) setFormMessage(error.message);
    else { setFormMessage('Beneficiary added. You can now request to add funds.'); setBeneficiaryForm({ full_name:'', country:'India', payout_method:'bank_transfer', account_or_wallet:'', bank_name:'' }); await loadCustomerData(currentUser); }
    setBusy(false);
  };
  const submitFundRequest = async (e) => {
    e.preventDefault();
    if (!currentUser || kycRecord?.status !== 'approved' || beneficiaries.length === 0) return;
    setBusy(true); setFormMessage('');
    try {
      let proofPath = null;
      if (fundProof) {
        const ext = fundProof.name.split('.').pop().toLowerCase();
        proofPath = currentUser.id + '/' + Date.now() + '.' + ext;
        const upload = await supabase.storage.from('funding-proofs').upload(proofPath, fundProof, { upsert:false });
        if (upload.error) throw upload.error;
      }
      const { error } = await supabase.from('fund_requests').insert({
        user_id:currentUser.id, amount:Number(fundForm.amount), currency:'AED',
        funding_method:fundForm.funding_method, reference_note:fundForm.reference_note || null, proof_path:proofPath
      });
      if (error) throw error;
      setFormMessage('Add-funds request submitted for review. Funds are not credited until verified.');
      setFundForm({ amount:'', funding_method:'bank_transfer', reference_note:'' }); setFundProof(null);
      await loadCustomerData(currentUser);
    } catch (error) { setFormMessage(error.message || 'Unable to submit add-funds request.'); }
    finally { setBusy(false); }
  };
  const signOut = async () => { if (supabase) await supabase.auth.signOut(); setPage('home'); setCurrentUser(null); };

  useEffect(() => {
    const handler = (event) => { event.preventDefault(); setInstallPrompt(event); setInstallAvailable(true); };
    const installed = () => { setInstallPrompt(null); setInstallAvailable(false); };
    window.addEventListener('beforeinstallprompt', handler);
    window.addEventListener('appinstalled', installed);
    return () => { window.removeEventListener('beforeinstallprompt', handler); window.removeEventListener('appinstalled', installed); };
  }, []);
  const installApp = async () => {
    if (!installPrompt) { setModal('install'); return; }
    installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null); setInstallAvailable(false);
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
  if (page === 'admin' && currentUser && isAdmin) return <div className="app-shell customer-shell">
    <header className="header customer-header"><a className="brand" href="#" onClick={e=>{e.preventDefault();setPage('account');}}><span className="brand-mark">DX</span><span>DUBAI<span className="brand-gold"> EXCHANGE</span><small>ADMIN OPERATIONS</small></span></a><div className="customer-user"><span>{currentUser.email}</span><button className="outline-btn" onClick={()=>setPage('account')}>Customer portal</button><button className="outline-btn" onClick={signOut}>Sign out</button></div></header>
    <main className="customer-main"><div className="customer-welcome"><div className="eyebrow">RESTRICTED ADMIN AREA</div><h1>Operations dashboard</h1><p>Only accounts assigned admin access can view and action these queues.</p></div>
      <div className="admin-tabs"><button className="gold-btn" onClick={loadAdminData}>Refresh queues</button><span>{adminKyc.filter(x=>['pending','under_review'].includes(x.status)).length} KYC awaiting review · {adminFunds.filter(x=>['pending','under_review'].includes(x.status)).length} funding requests</span></div>
      {formMessage && <div className="portal-message" role="status">{formMessage}</div>}
      <section className="portal-card"><div className="portal-card-heading"><div><div className="eyebrow">IDENTITY VERIFICATION</div><h2>KYC review queue</h2></div><span className="status-pill pending">{adminKyc.length} submissions</span></div>
      {adminKyc.length===0 ? <p className="locked-copy">No KYC submissions found.</p> : adminKyc.map(k=><div className="admin-record" key={k.id}><div className="admin-record-top"><div><b>{k.full_name}</b><small>{k.nationality} · {k.id_type} · {k.id_number}</small><small>User: {k.user_id}</small><small>Submitted: {new Date(k.submitted_at).toLocaleString()}</small></div><span className={'status-pill '+k.status}>{k.status.replace('_',' ')}</span></div><p className="admin-address">{k.residential_address}</p><div className="admin-actions"><button className="outline-btn" onClick={async()=>{const {data,error}=await supabase.storage.from('customer-kyc').createSignedUrl(k.document_path,300);if(error)setFormMessage(error.message);else window.open(data.signedUrl,'_blank','noopener,noreferrer');}}>View ID document</button><button className="gold-btn" disabled={k.status==='approved'} onClick={()=>reviewKyc(k,'approved')}>Approve KYC</button><button className="outline-btn" disabled={k.status==='rejected'} onClick={()=>reviewKyc(k,'rejected')}>Reject</button></div>{k.review_notes && <small className="admin-note">Review note: {k.review_notes}</small>}</div>)}</section>
      <section className="portal-card"><div className="portal-card-heading"><div><div className="eyebrow">DEPOSIT OPERATIONS</div><h2>Add-funds requests</h2></div><span className="status-pill pending">{adminFunds.length} requests</span></div>
      {adminFunds.length===0 ? <p className="locked-copy">No funding requests found.</p> : adminFunds.map(f=><div className="admin-record" key={f.id}><div className="admin-record-top"><div><b>AED {Number(f.amount).toFixed(2)}</b><small>{f.funding_method} · {f.reference_note || 'No reference supplied'}</small><small>User: {f.user_id}</small><small>Submitted: {new Date(f.created_at).toLocaleString()}</small></div><span className={'status-pill '+f.status}>{f.status.replace('_',' ')}</span></div><div className="admin-actions">{f.proof_path && <button className="outline-btn" onClick={async()=>{const {data,error}=await supabase.storage.from('funding-proofs').createSignedUrl(f.proof_path,300);if(error)setFormMessage(error.message);else window.open(data.signedUrl,'_blank','noopener,noreferrer');}}>View payment proof</button>}<button className="outline-btn" disabled={f.status==='under_review'} onClick={()=>reviewFunding(f,'under_review')}>Mark reviewing</button><button className="gold-btn" disabled={f.status==='accepted'} onClick={()=>reviewFunding(f,'accepted')}>Accept</button><button className="outline-btn" disabled={f.status==='rejected'} onClick={()=>reviewFunding(f,'rejected')}>Reject</button></div></div>)}</section>
      <p className="portal-footnote">Accepting a funding request records the review decision only. It does not reconcile a bank deposit, credit customer funds, or initiate a remittance.</p>
    </main></div>;
  if (page === 'account' && currentUser) return <div className="app-shell customer-shell">
    <header className="header customer-header"><a className="brand" href="#" onClick={(e)=>{e.preventDefault();setPage('home');}}><span className="brand-mark">DX</span><span>DUBAI<span className="brand-gold"> EXCHANGE</span><small>CUSTOMER PORTAL</small></span></a><div className="customer-user"><span>{currentUser.email}</span>{isAdmin && <button className="outline-btn" onClick={()=>{setPage("admin");loadAdminData();}}>Admin dashboard</button>}<button className="outline-btn" onClick={installApp}>{installAvailable ? "Install app" : "Install"}</button><button className="outline-btn" onClick={signOut}>Sign out</button></div></header>
    <main className="customer-main"><div className="customer-welcome"><div className="eyebrow">CUSTOMER ACCOUNT</div><h1>Your account</h1><p>Complete each step to prepare your first transfer.</p></div>
      <div className="journey-status"><div className="journey-step done"><b>1</b><span>Account</span></div><div className={kycRecord?.status === 'approved' ? 'journey-step done' : 'journey-step current'}><b>2</b><span>KYC verification</span></div><div className={beneficiaries.length ? 'journey-step done' : 'journey-step'}><b>3</b><span>Beneficiary</span></div><div className={fundRequests.length ? 'journey-step done' : 'journey-step'}><b>4</b><span>Add funds</span></div></div>
      {formMessage && <div className="portal-message" role="status">{formMessage}</div>}
      <section className="portal-card"><div className="portal-card-heading"><div><div className="eyebrow">STEP 1 · IDENTITY CHECK</div><h2>KYC verification</h2></div><span className={'status-pill '+(kycRecord?.status || 'not_submitted')}>{(kycRecord?.status || 'not submitted').replace('_',' ')}</span></div>
      {!kycRecord ? <form className="portal-form" onSubmit={submitKyc}><p>Submit your identity details and a clear image or PDF of your Emirates ID or passport. Your account must be approved before you can add a beneficiary.</p><div className="portal-grid"><label>Full legal name<input required value={kycForm.full_name} onChange={e=>setKycForm({...kycForm,full_name:e.target.value})}/></label><label>Date of birth<input required type="date" value={kycForm.date_of_birth} onChange={e=>setKycForm({...kycForm,date_of_birth:e.target.value})}/></label><label>Nationality<input required value={kycForm.nationality} onChange={e=>setKycForm({...kycForm,nationality:e.target.value})}/></label><label>Identification type<select value={kycForm.id_type} onChange={e=>setKycForm({...kycForm,id_type:e.target.value})}><option value="emirates_id">Emirates ID</option><option value="passport">Passport</option></select></label><label>ID / passport number<input required value={kycForm.id_number} onChange={e=>setKycForm({...kycForm,id_number:e.target.value})}/></label><label className="wide-field">Residential address<input required value={kycForm.residential_address} onChange={e=>setKycForm({...kycForm,residential_address:e.target.value})}/></label><label className="wide-field">Upload ID document (JPG, PNG or PDF)<input required type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={e=>setKycFile(e.target.files?.[0] || null)}/></label></div><button className="gold-btn" disabled={busy}>{busy?'Submitting…':'Submit KYC for review'} <ArrowRight size={16}/></button></form> : <div className="portal-status-copy"><p>{kycRecord.status === 'approved' ? 'Your identity has been approved. You can now add beneficiaries.' : kycRecord.status === 'rejected' ? 'Your KYC was not approved. Please contact support for the next steps.' : 'Your documents have been received. Beneficiary creation will unlock after manual approval.'}</p>{kycRecord.review_notes && <p><b>Reviewer note:</b> {kycRecord.review_notes}</p>}</div>}</section>
      <section className="portal-card"><div className="portal-card-heading"><div><div className="eyebrow">STEP 2 · RECIPIENT DETAILS</div><h2>Add a beneficiary</h2></div><span className={'status-pill '+(kycRecord?.status==='approved'?'approved':'locked')}>{kycRecord?.status==='approved'?'unlocked':'locked'}</span></div>
      {kycRecord?.status === 'approved' ? <><form className="portal-form" onSubmit={submitBeneficiary}><div className="portal-grid"><label>Beneficiary full name<input required value={beneficiaryForm.full_name} onChange={e=>setBeneficiaryForm({...beneficiaryForm,full_name:e.target.value})}/></label><label>Country<select value={beneficiaryForm.country} onChange={e=>setBeneficiaryForm({...beneficiaryForm,country:e.target.value})}><option>India</option><option>Pakistan</option><option>Philippines</option><option>Bangladesh</option><option>Nepal</option><option>Sri Lanka</option><option>Other</option></select></label><label>Payout method<select value={beneficiaryForm.payout_method} onChange={e=>setBeneficiaryForm({...beneficiaryForm,payout_method:e.target.value})}><option value="bank_transfer">Bank transfer</option><option value="wallet">Mobile wallet</option><option value="cash_pickup">Cash pickup</option></select></label><label>Account / wallet number<input required value={beneficiaryForm.account_or_wallet} onChange={e=>setBeneficiaryForm({...beneficiaryForm,account_or_wallet:e.target.value})}/></label><label className="wide-field">Bank name (if applicable)<input value={beneficiaryForm.bank_name} onChange={e=>setBeneficiaryForm({...beneficiaryForm,bank_name:e.target.value})}/></label></div><button className="gold-btn" disabled={busy}>Add beneficiary <ArrowRight size={16}/></button></form>{beneficiaries.length>0 && <div className="saved-list"><h3>Your beneficiaries</h3>{beneficiaries.map(b=><div className="saved-row" key={b.id}><span><b>{b.full_name}</b><small>{b.country} · {b.payout_method}</small></span><span>{b.bank_name || b.account_or_wallet}</span></div>)}</div>}</> : <p className="locked-copy">Complete KYC and wait for approval to unlock beneficiary creation.</p>}</section>
      <section className="portal-card"><div className="portal-card-heading"><div><div className="eyebrow">STEP 3 · WALLET FUNDING</div><h2>Add funds</h2></div><span className={'status-pill '+(kycRecord?.status==='approved'&&beneficiaries.length?'approved':'locked')}>{kycRecord?.status==='approved'&&beneficiaries.length?'unlocked':'locked'}</span></div>
      {kycRecord?.status === 'approved' && beneficiaries.length>0 ? <><form className="portal-form" onSubmit={submitFundRequest}><p>Submit a deposit request. Your request remains pending until your payment is checked by the operations team.</p><div className="portal-grid"><label>Amount (AED)<input required type="number" min="1" step="0.01" value={fundForm.amount} onChange={e=>setFundForm({...fundForm,amount:e.target.value})}/></label><label>Funding method<select value={fundForm.funding_method} onChange={e=>setFundForm({...fundForm,funding_method:e.target.value})}><option value="bank_transfer">Bank transfer</option><option value="cash_deposit">Cash deposit</option><option value="other">Other</option></select></label><label className="wide-field">Payment reference<input value={fundForm.reference_note} onChange={e=>setFundForm({...fundForm,reference_note:e.target.value})}/></label><label className="wide-field">Payment proof (optional)<input type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={e=>setFundProof(e.target.files?.[0] || null)}/></label></div><button className="gold-btn" disabled={busy}>Submit add-funds request <ArrowRight size={16}/></button></form>{fundRequests.length>0 && <div className="saved-list"><h3>Funding requests</h3>{fundRequests.map(f=><div className="saved-row" key={f.id}><span><b>AED {Number(f.amount).toFixed(2)}</b><small>{f.funding_method} · {new Date(f.created_at).toLocaleDateString()}</small></span><span className={'status-pill '+f.status}>{f.status.replace('_',' ')}</span></div>)}</div>}</> : <p className="locked-copy">Add a beneficiary after KYC approval to unlock add-funds requests.</p>}</section>
      <p className="portal-footnote">Security notice: only upload your own valid identity document. Add-funds requests are not automatic wallet credits or completed transfers. Never upload card PINs, passwords or one-time codes.</p>
    </main></div>;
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
          <div className="rate-note"><span>{ratesLoading ? "Loading rates…" : ratesError ? "Rate unavailable" : "Current price"}</span><strong>{Number.isFinite(selectedRate) ? `1 AED = ${selectedRate.toLocaleString("en-US", { maximumSignificantDigits: 7 })} ${currency}` : "—"}</strong></div>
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

    {modal && <div className="modal-backdrop" onMouseDown={e => {if(e.target === e.currentTarget) setModal('');}}><div className="modal"><button className="modal-close" onClick={() => setModal('')} aria-label="Close"><X/></button>{(modal === 'login' || modal === 'register') ? <><div className="modal-symbol"><LockKeyhole/></div><div className="eyebrow">{modal === 'register' ? 'CREATE YOUR ACCOUNT' : 'WELCOME BACK'}</div><h2>{modal === 'register' ? 'Register with Dubai Exchange' : 'Log in to your account'}</h2><p>{modal === 'register' ? 'Create your customer account using your email and a password.' : 'Sign in to access your account.'}</p><label>Email address</label><input className="modal-input" type="email" autoComplete="email" placeholder="Enter email" value={loginEmail} onChange={e => setLoginEmail(e.target.value)}/><label>Password</label><input className="modal-input" type="password" autoComplete={modal === 'register' ? 'new-password' : 'current-password'} placeholder="At least 6 characters" value={loginPassword} onChange={e => setLoginPassword(e.target.value)}/><button className="gold-btn full" onClick={handleAuth}>{modal === 'register' ? 'Create account' : 'Continue'} <ArrowRight size={16}/></button>{authMessage && <p role="status">{authMessage}</p>}<p className="auth-switch">{modal === 'register' ? 'Already registered?' : 'New to Dubai Exchange?'} <button className="text-link" onClick={() => {setAuthMessage('');setModal(modal === 'register' ? 'login' : 'register');}}>{modal === 'register' ? 'Log in' : 'Create an account'}</button></p></> : modal === 'send' ? <><div className="modal-symbol"><Send/></div><div className="eyebrow">START A TRANSFER</div><h2>Let's get you moving.</h2><p>You're viewing a website preview. No payment or money transfer can be submitted from this page.</p><div className="modal-summary"><span>Sending from</span><b>🇦🇪 United Arab Emirates · AED</b><span>Destination</span><b>{selected.flag} {selected.name} · {currency}</b><span>Estimated recipient amount</span><b>{converted} {currency}</b></div><button className="gold-btn full" onClick={() => setModal('login')}>Continue to sign in <ArrowRight size={16}/></button></> : modal === 'admin' ? <><div className="modal-symbol"><ShieldCheck/></div><div className="eyebrow">ADMIN CONSOLE PREVIEW</div><h2>Operations overview</h2><p>Sample dashboard metrics for design review only. No customer or transaction records are connected.</p><div className="admin-stats"><div><small>Transfers today</small><b>—</b></div><div><small>Pending review</small><b>—</b></div><div><small>Volume (AED)</small><b>—</b></div></div><div className="demo-warning">Demo interface · Secure admin authentication and backend required.</div></> : <><div className="modal-symbol"><CircleHelp/></div><div className="eyebrow">DUBAI EXCHANGE</div><h2>{modal === 'rates' ? 'Currency list' : modal === 'help' ? 'How can we help?' : modal === 'privacy' ? 'Privacy information' : 'Terms of use'}</h2><p>{modal === 'rates' ? 'Live indicative rates are available for ' + currencies.length + ' supported currencies. Last data update: ' + (ratesUpdatedAt ? new Date(ratesUpdatedAt).toLocaleString() : 'not available yet') + '.' : modal === 'help' ? 'Customer support channels will be added before launch. Please do not submit personal or financial information through this demo.' : 'This is a website concept preview. Privacy, terms and regulatory disclosures must be reviewed and published by the operating business before launch.'}</p><button className="gold-btn full" onClick={() => setModal('')}>Got it <Check size={16}/></button></>}</div></div>}
  </div>;
}
export default App;