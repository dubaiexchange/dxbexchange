import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from './lib/supabase';
import AdminPortal from './AdminPortal.jsx';
import { beneficiaryDirectory, supportedBeneficiaryCountries } from './lib/beneficiaryDirectory';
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
  const [walletBalance, setWalletBalance] = useState(null);
  const [walletTransactions, setWalletTransactions] = useState([]);
  const [customerNotifications, setCustomerNotifications] = useState([]);
  const [supportComplaints, setSupportComplaints] = useState([]);
  const [transferServiceRequests, setTransferServiceRequests] = useState([]);
  const [supportForm, setSupportForm] = useState({subject:'',category:'Transfer',message:''});
  const [serviceForm, setServiceForm] = useState({transfer_id:'',request_type:'cancellation',details:''});
  const [transferRates, setTransferRates] = useState([]);
  const [transferHistory, setTransferHistory] = useState([]);
  const [selectedTransferDetails,setSelectedTransferDetails]=useState(null);
  const [transferForm, setTransferForm] = useState({ beneficiary_id:'', send_amount:'500' });
  const [fundRequests, setFundRequests] = useState([]);
  const [busy, setBusy] = useState(false);
  const [formMessage, setFormMessage] = useState('');
  const [kycForm, setKycForm] = useState({ full_name:'', date_of_birth:'', nationality:'', residential_address:'', id_type:'emirates_id', id_number:'' });
  const [kycFile, setKycFile] = useState(null);
  const [beneficiaryForm, setBeneficiaryForm] = useState({ full_name:'', country:'India', payout_method:'bank_transfer', account_or_wallet:'', bank_name:'', account_holder_name:'', iban:'', mobile_number:'', wallet_id:'', institution_type:'bank', branch_name:'', routing_code:'' });
  const [emergencyAedSettings,setEmergencyAedSettings]=useState(null);
  const [emergencyAedAccounts,setEmergencyAedAccounts]=useState([]);
  const [emergencyAedOrders,setEmergencyAedOrders]=useState([]);
  const [emergencyInrAmount,setEmergencyInrAmount]=useState('');
  const [emergencyAccountId,setEmergencyAccountId]=useState('');
  const [emergencyPaymentRefs,setEmergencyPaymentRefs]=useState({});
  const [fundForm, setFundForm] = useState({ amount:'', funding_method:'botim_pay', reference_note:'' });
  const [fundProof, setFundProof] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminKyc, setAdminKyc] = useState([]);
  const [adminFunds, setAdminFunds] = useState([]);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installAvailable, setInstallAvailable] = useState(false);
  const loadTransferData = async (user) => {
    if (!supabase || !user) return;
    const [wallet, rates, transfers, ledger] = await Promise.all([
      supabase.from('wallet_accounts').select('balance,currency').eq('user_id', user.id).maybeSingle(),
      supabase.from('fx_rates').select('from_currency,to_currency,rate,is_active,updated_at').eq('from_currency','AED').eq('is_active',true).order('updated_at',{ascending:false}),
      supabase.from('remittance_transfers').select('*').eq('user_id',user.id).order('created_at',{ascending:false}).limit(25),
      supabase.from('wallet_transactions').select('id,transaction_type,amount,currency,reference_code,description,created_at').eq('user_id',user.id).order('created_at',{ascending:false}).limit(40)
    ]);
    setWalletBalance(wallet.data?.balance ?? null);
    setTransferRates(rates.data || []);
    setTransferHistory(transfers.data || []);
    setWalletTransactions(ledger.data || []);
    if (wallet.error || rates.error || transfers.error || ledger.error) setFormMessage(wallet.error?.message || rates.error?.message || transfers.error?.message || ledger.error?.message);
  };
  const loadCustomerData = async (user) => {
    if (!supabase || !user) return;

    // Resolve the signed-in user's admin membership directly before rendering
    // any customer workspace. The admin_users table has an own-membership RLS
    // policy, so this check is scoped to the authenticated user.
    const membership = await supabase
      .from('admin_users')
      .select('user_id')
      .eq('user_id', user.id)
      .maybeSingle();

    if (membership.error) {
      const fallback = await supabase.rpc('is_current_user_admin');
      if (fallback.error) {
        setFormMessage('Administrator access check failed: ' + fallback.error.message);
        setIsAdmin(false);
      } else if (fallback.data === true) {
        setIsAdmin(true);
        setPage('admin');
        return { isAdmin: true };
      } else {
        setIsAdmin(false);
      }
    } else if (membership.data?.user_id === user.id) {
      setIsAdmin(true);
      setPage('admin');
      return { isAdmin: true };
    } else {
      setIsAdmin(false);
    }

    const [kyc, bene, funds, notices, complaints, serviceRequests, emergencySettings, emergencyAccounts, emergencyOrders] = await Promise.all([
      supabase.from('kyc_submissions').select('*').eq('user_id', user.id).maybeSingle(),
      supabase.from('beneficiaries').select('*').eq('user_id', user.id).order('created_at', { ascending:false }),
      supabase.from('fund_requests').select('*').eq('user_id', user.id).order('created_at', { ascending:false }),
      supabase.from('app_notifications').select('*').eq('recipient_user_id',user.id).order('created_at',{ascending:false}).limit(50),
      supabase.from('support_complaints').select('*').eq('user_id',user.id).order('created_at',{ascending:false}).limit(30),
      supabase.from('transfer_service_requests').select('*').eq('user_id',user.id).order('created_at',{ascending:false}).limit(30),
      supabase.from('emergency_aed_settings').select('*').eq('id',1).maybeSingle(),
      supabase.from('emergency_aed_collection_accounts').select('*').eq('is_active',true).order('display_order').order('created_at',{ascending:false}),
      supabase.from('emergency_aed_orders').select('*').eq('user_id',user.id).order('created_at',{ascending:false}).limit(30)
    ]);
    if (kyc.error || bene.error || funds.error || notices.error || complaints.error || serviceRequests.error) setFormMessage(kyc.error?.message || bene.error?.message || funds.error?.message || notices.error?.message || complaints.error?.message || serviceRequests.error?.message);
    setKycRecord(kyc.data || null);
    setBeneficiaries(bene.data || []);
    setFundRequests(funds.data || []);
    setCustomerNotifications(notices.data || []);
    setSupportComplaints(complaints.data || []);
    setTransferServiceRequests(serviceRequests.data || []);
     setEmergencyAedSettings(emergencySettings.data||null);setEmergencyAedAccounts(emergencyAccounts.data||[]);setEmergencyAedOrders(emergencyOrders.data||[]);
    if (kyc.data?.status === 'approved') setKycForm(v => ({...v, full_name:kyc.data.full_name}));
    await loadTransferData(user);
    return { isAdmin: false, kycStatus: kyc.data?.status || null };
  };
  const openTransfer = async () => {
    if (!supabase) { setAuthMessage('Sign-in is temporarily unavailable. Please try again.'); setModal('login'); return; }
    setBusy(true);
    setFormMessage('');
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const user = data.session?.user || null;
      setCurrentUser(user);
      if (!user) { setAuthMessage(''); setModal('login'); return; }
      // Render the account workspace immediately. A slow or unavailable
      // profile query must never leave the transfer action on a blank screen.
      setModal('');
      setPage('account');
      setFormMessage('Your account is loading…');
      const access = await loadCustomerData(user);
      if (access?.isAdmin) return;
      setFormMessage('');
      window.setTimeout(() => {
        const target = access?.kycStatus === 'approved' ? 'customer-transfers' : 'customer-kyc';
        document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 250);
    } catch (error) {
      setModal('');
      setPage('account');
      setFormMessage('We could not load your transfer workspace. Please refresh and try again. ' + (error.message || ''));
    } finally {
      setBusy(false);
    }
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
        loadCustomerData(data.session.user);
      }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setCurrentUser(session.user);
        setModal('');
        // Run Supabase data queries after the auth callback releases its lock.
        window.setTimeout(() => { void loadCustomerData(session.user); }, 0);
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
          setModal('');
          const access = await loadCustomerData(data.session.user);
          if (!access?.isAdmin) setPage('account');
        } else {
          setAuthMessage('Account created. Check your email to confirm your address, then log in.');
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email: loginEmail, password: loginPassword });
        if (error) throw error;
        setCurrentUser(data.user);
        setModal('');
        // Navigate as soon as Supabase confirms the credentials. Loading the
        // customer's profile and dashboard data must not make the login button
        // appear unresponsive while multiple database queries are running.
        setPage('account');
        setFormMessage('Signed in. Loading your account…');
        try {
          const access = await loadCustomerData(data.user);
          if (access?.isAdmin) return;
          setFormMessage('');
        } catch (loadError) {
          setFormMessage('You are signed in, but your account data could not be loaded. Please refresh and try again. ' + (loadError.message || ''));
        }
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
    const { error } = await supabase.from('beneficiaries').insert({ user_id:currentUser.id, ...beneficiaryForm, institution_type:beneficiaryForm.bank_name==='UPI (VPA)'?'upi':beneficiaryForm.payout_method==='wallet'?'wallet':'bank' });
    if (error) setFormMessage(error.message);
    else { setFormMessage('Beneficiary added successfully.'); setBeneficiaryForm({ full_name:'', country:'India', payout_method:'bank_transfer', account_or_wallet:'', bank_name:'', account_holder_name:'', iban:'', mobile_number:'', wallet_id:'', institution_type:'bank_transfer', branch_name:'', routing_code:'' }); await loadCustomerData(currentUser); }
    setBusy(false);
  };
  const submitCustomerTransfer = async (e) => {
    e.preventDefault();
    const rawSendAmount = String(transferForm.send_amount ?? '').replace(/,/g, '').trim();
    if (!/^\d+(\.\d{1,2})?$/.test(rawSendAmount)) {
      setFormMessage('Enter a valid transfer amount using up to 2 decimal places.');
      return;
    }
    const requestedAmount = Number(rawSendAmount);
    if (!Number.isFinite(requestedAmount) || requestedAmount < 200 || requestedAmount > 5000) {
      setFormMessage('Send amount must be between AED 200 and AED 5,000.');
      return;
    }
    const sendAmount = Number(requestedAmount.toFixed(2));
    const beneficiary = beneficiaries.find(item => item.id === transferForm.beneficiary_id);
    if (!currentUser || kycRecord?.status !== 'approved') { setFormMessage('Approved KYC is required before initiating a transfer.'); return; }
    if (!beneficiary) { setFormMessage('Please select a saved beneficiary.'); return; }
    const receiveCurrency = beneficiaryDirectory[beneficiary.country]?.currency;
    const rateRow = transferRates.find(item => item.to_currency === receiveCurrency);
    if (!receiveCurrency || !rateRow || Number(rateRow.rate) <= 0) { setFormMessage('No approved live payout rate is available for this destination yet. Please try again later.'); return; }
    const exchangeRate = Number(rateRow.rate) + (sendAmount >= 800 && ['INR','PKR'].includes(receiveCurrency) ? 1 : 0);
    const receiveAmount = Number((sendAmount * exchangeRate).toFixed(2));
    const fee = sendAmount < 800 ? 10 : 0;
    const debit = Number((sendAmount + fee).toFixed(2));
    if (walletBalance === null || Number(walletBalance) < debit) {
      setFormMessage('Insufficient available wallet balance. Send AED '+sendAmount.toFixed(2)+' plus fee AED '+fee.toFixed(2)+'; total required AED '+debit.toFixed(2)+'.');
      return;
    }
    const confirmation = window.confirm('Confirm transfer to '+beneficiary.full_name+'?\\nSend: AED '+sendAmount.toFixed(2)+'\\nReceive: '+receiveAmount.toFixed(2)+' '+receiveCurrency+'\\nFee including VAT: AED '+fee.toFixed(2)+'\\nTotal wallet hold: AED '+debit.toFixed(2)+'\\n\\nThis will submit a real transfer request and reserve wallet funds.');
    if (!confirmation) return;
    setBusy(true); setFormMessage('');
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || authData.user?.id !== currentUser.id) {
        throw new Error('Your sign-in session has expired. Please sign in again before submitting the transfer.');
      }
      const { data, error } = await supabase.rpc('customer_submit_remittance_transfer', {
        p_beneficiary_id: beneficiary.id,
        p_send_amount: sendAmount,
        p_receive_amount: receiveAmount,
        p_receive_currency: receiveCurrency,
        p_exchange_rate: exchangeRate
      });
      if (error) throw error;
      setFormMessage('Transfer request submitted. Reference: '+(data?.reference || 'pending')+'. AED '+Number(data?.held_amount || debit).toFixed(2)+' has been reserved pending operations review.');
      setTransferForm(v => ({...v, send_amount:'500'}));
      await loadTransferData(currentUser);
    } catch (error) { setFormMessage(error.message || 'Unable to submit transfer.'); }
    finally { setBusy(false); }
  };
  const bankCashMethods = ['enbd_cash_deposit','emirates_islamic_cash_deposit','adib_cash_deposit','adcb_cash_deposit','mbank_cash_deposit_fab_atm'];
  const submitFundRequest = async (e) => {
    e.preventDefault();
    const amount = Number(fundForm.amount);
    const bankReceiptRequired = bankCashMethods.includes(fundForm.funding_method);
    if (!currentUser || kycRecord?.status !== 'approved') { setFormMessage('Approved KYC is required before requesting a wallet deposit.'); return; }
    if (beneficiaries.length === 0) { setFormMessage('Please add at least one beneficiary before requesting wallet funds.'); return; }
    if (!Number.isFinite(amount) || amount < 200 || amount > 5000) { setFormMessage('Deposit amount must be between AED 200 and AED 5,000.'); return; }
    if (!fundForm.reference_note.trim()) { setFormMessage('Enter the payment reference or transaction details.'); return; }
    if (bankReceiptRequired && !fundProof) { setFormMessage('Upload the bank deposit receipt to continue.'); return; }
    if (fundProof && fundProof.size > 8 * 1024 * 1024) { setFormMessage('The receipt must be 8 MB or smaller.'); return; }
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
        user_id:currentUser.id, amount, currency:'AED',
        funding_method:fundForm.funding_method, reference_note:fundForm.reference_note.trim(), proof_path:proofPath
      });
      if (error) throw error;
      setFormMessage('Deposit request submitted. Your wallet will be credited only after the payment is verified by operations.');
      setFundForm({ amount:'', funding_method:'botim_pay', reference_note:'' }); setFundProof(null);
      await loadCustomerData(currentUser);
    } catch (error) { setFormMessage(error.message || 'Unable to submit deposit request.'); }
    finally { setBusy(false); }
  };
  const submitSupportComplaint = async (e) => {
    e.preventDefault();
    if (!currentUser || supportForm.subject.trim().length < 4 || supportForm.message.trim().length < 10) { setFormMessage('Enter a subject and at least 10 characters describing the issue.'); return; }
    setBusy(true); setFormMessage('');
    try {
      const { error } = await supabase.from('support_complaints').insert({user_id:currentUser.id,subject:supportForm.subject.trim(),category:supportForm.category,message:supportForm.message.trim()});
      if (error) throw error;
      setSupportForm({subject:'',category:'Transfer',message:''});
      setFormMessage('Support request submitted. You can follow the response in this workspace.');
      await loadCustomerData(currentUser);
    } catch(error) { setFormMessage(error.message || 'Unable to submit support request.'); }
    finally { setBusy(false); }
  };
  const submitTransferServiceRequest = async (e) => {
    e.preventDefault();
    if (!currentUser || !serviceForm.transfer_id || serviceForm.details.trim().length < 10) { setFormMessage('Select a transfer and provide at least 10 characters of detail.'); return; }
    setBusy(true); setFormMessage('');
    try {
      const { error } = await supabase.from('transfer_service_requests').insert({user_id:currentUser.id,transfer_id:serviceForm.transfer_id,request_type:serviceForm.request_type,details:serviceForm.details.trim()});
      if (error) throw error;
      setServiceForm({transfer_id:'',request_type:'cancellation',details:''});
      setFormMessage('Transfer service request submitted. Operations will review it; this does not cancel or change the transfer automatically.');
      await loadCustomerData(currentUser);
    } catch(error) { setFormMessage(error.message || 'Unable to submit transfer service request.'); }
    finally { setBusy(false); }
  };
  const markNotificationRead = async (notice) => {
    if (!notice.read_at) {
      const {error}=await supabase.from('app_notifications').update({read_at:new Date().toISOString()}).eq('id',notice.id);
      if(error){setFormMessage(error.message);return;}
      setCustomerNotifications(rows=>rows.map(row=>row.id===notice.id?{...row,read_at:new Date().toISOString()}:row));
    }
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
        if (!supabase) throw new Error('Exchange-rate service is not configured.');
        const { data, error } = await supabase
          .from('fx_rates')
          .select('to_currency,rate,provider_updated_at,fetched_at')
          .eq('from_currency','AED')
          .eq('is_active',true)
          .order('to_currency');
        if (error) throw error;
        const rows = data || [];
        if (!rows.length) throw new Error('Automated reference rates are temporarily unavailable.');
        const rateMap = Object.fromEntries(rows.map(row => [row.to_currency, Number(row.rate)]));
        const supported = [
          ['INR','Indian Rupee'],['PKR','Pakistani Rupee'],['NPR','Nepalese Rupee'],['BDT','Bangladeshi Taka'],
          ['EGP','Egyptian Pound'],['PHP','Philippine Peso'],['LKR','Sri Lankan Rupee'],['IDR','Indonesian Rupiah'],
          ['THB','Thai Baht'],['VND','Vietnamese Dong'],['UGX','Ugandan Shilling'],['GHS','Ghanaian Cedi'],
          ['KES','Kenyan Shilling'],['MAD','Moroccan Dirham']
        ];
        const list = supported.filter(([code]) => rateMap[code] > 0)
          .map(([code,name]) => ({code,name,flag:currencyFlags[code]||'🌐'}));
        const latest = rows.map(row => row.provider_updated_at).filter(Boolean).sort().at(-1);
        if (!cancelled) {
          setLiveRates({AED:1,...rateMap});
          setCurrencies(list.length ? list : initialCurrencies);
          setRatesUpdatedAt(latest || rows[0]?.fetched_at || '');
          setRatesError('');
        }
      } catch (error) {
        if (!cancelled) setRatesError(error.message || 'Could not load reference exchange rates.');
      } finally {
        if (!cancelled) setRatesLoading(false);
      }
    };
    loadRates();
    const refresh = setInterval(loadRates, 5 * 60 * 1000);
    return () => { cancelled = true; clearInterval(refresh); };
  }, []);
  const selected = currencies.find(c => c.code === currency) || currencies[0];
  const selectedRate = liveRates[currency];
  const converted = useMemo(() => Number.isFinite(selectedRate) ? (Math.max(0, Number(amount) || 0) * selectedRate).toLocaleString('en-US', { maximumFractionDigits: 2 }) : '—', [amount, selectedRate]);
  const nav = ['Home', 'Exchange Rates', 'Track Transfer'];
  const go = (item) => { setActive(item); setMobileMenu(false); if (item === 'Send Money') void openTransfer(); if (item === 'Track Transfer') document.getElementById('track')?.scrollIntoView({ behavior: 'smooth' }); else if (item === 'Exchange Rates') document.getElementById('rates')?.scrollIntoView({ behavior: 'smooth' }); else window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const submitTrack = (e) => { e.preventDefault(); setTracked(Boolean(tracking.trim())); };
  if (page === 'admin' && currentUser && isAdmin) return <AdminPortal user={currentUser} onBack={()=>setPage('account')} onSignOut={signOut}/>;
  if (page === 'account' && currentUser) return <div className="app-shell customer-shell">
    <header className="header customer-header"><a className="brand" href="#" onClick={(e)=>{e.preventDefault();setPage('home');}}><span className="brand-mark">DX</span><span>DUBAI<span className="brand-gold"> EXCHANGE</span><small>CUSTOMER PORTAL</small></span></a><div className="customer-user"><span>{currentUser.email}</span>{isAdmin && <button className="outline-btn" onClick={()=>{setPage("admin");loadAdminData();}}>Admin dashboard</button>}<button className="outline-btn" onClick={()=>setPage("home")}>Browse website</button><button className="outline-btn" onClick={installApp}>{installAvailable ? "Install app" : "Install"}</button><button className="outline-btn" onClick={signOut}>Sign out</button></div></header>
    <nav className="customer-work-nav" aria-label="Customer services">{[['Overview','overview'],['Add funds','deposits'],['Send transfer','transfers'],['Payout tracking','payouts'],['Beneficiaries','beneficiaries'],['KYC','kyc'],['Wallet activity','activity'],['Notifications','notifications'],['Support','support']].map(([label,id])=><button key={id} onClick={()=>document.getElementById('customer-'+id)?.scrollIntoView({behavior:'smooth',block:'start'})}>{label}</button>)}</nav>
    <main className="customer-main">
      <div className="customer-welcome" id="customer-overview">
        <div className="eyebrow">DUBAI EXCHANGE · CUSTOMER WORKSPACE</div>
        <h1>Your money, in one place.</h1>
        <p>Use the website for deposits, transfers and payout tracking whenever the mobile app is unavailable.</p>
      </div>
      <section className="customer-profile-panel" aria-label="Customer account profile">
        <div className="customer-profile-avatar">{(currentUser.email||'C').slice(0,1).toUpperCase()}</div>
        <div className="customer-profile-main">
          <div className="profile-eyebrow">CUSTOMER PROFILE <span>· STANDARD ACCESS</span></div>
          <h2>{currentUser.email}</h2>
          <p>Customer account · Your own wallet, beneficiaries, deposits, transfers and support requests.</p>
          <small>Account ID: {currentUser.id}</small>
        </div>
        <div className="customer-profile-actions"><span className="profile-role-chip">CUSTOMER</span><button type="button" onClick={()=>document.getElementById('customer-support')?.scrollIntoView({behavior:'smooth'})}>Account help</button></div>
      </section>
      <section className="portal-overview-grid">
        <article><small>AVAILABLE WALLET</small><b>{walletBalance === null ? '—' : 'AED '+Number(walletBalance).toLocaleString('en-AE',{minimumFractionDigits:2,maximumFractionDigits:2})}</b><span>Verified funds only</span></article>
        <article><small>KYC STATUS</small><b className="overview-status">{(kycRecord?.status || 'Not submitted').replaceAll('_',' ')}</b><span>Required for financial requests</span></article>
        <article><small>DEPOSIT REQUESTS</small><b>{fundRequests.length}</b><span>{fundRequests.filter(x=>['pending','under_review'].includes(x.status)).length} awaiting review</span></article>
        <article><small>TRANSFERS / PAYOUTS</small><b>{transferHistory.length}</b><span>{transferHistory.filter(x=>!['paid','rejected','cancelled','refunded'].includes(x.status)).length} in progress</span></article>
      </section>
      <div className="customer-quick-actions"><button onClick={()=>document.getElementById('customer-deposits')?.scrollIntoView({behavior:'smooth'})}>+ Add funds</button><button onClick={()=>document.getElementById('customer-transfers')?.scrollIntoView({behavior:'smooth'})}>Send a transfer</button><button onClick={()=>document.getElementById('customer-payouts')?.scrollIntoView({behavior:'smooth'})}>Track payout</button><button onClick={()=>document.getElementById('customer-notifications')?.scrollIntoView({behavior:'smooth'})}>Notifications · {customerNotifications.filter(x=>!x.read_at).length} new</button></div>
      {formMessage && <div className="portal-message" role="status">{formMessage}</div>}
      <section className="portal-card" id="customer-kyc">
        <div className="portal-card-heading">
          <div><div className="eyebrow">CUSTOMER IDENTITY</div><h2>KYC verification</h2></div>
          <span className={'status-pill '+(kycRecord?.status || 'not_submitted')}>{(kycRecord?.status || 'not submitted').replace('_',' ')}</span>
        </div>
        {!kycRecord ? <form className="portal-form" onSubmit={submitKyc}>
          <p>KYC is optional for browsing the public website. If you wish to request identity verification, submit your details and a clear image or PDF of your Emirates ID or passport.</p>
          <div className="portal-grid">
            <label>Full legal name<input required value={kycForm.full_name} onChange={e=>setKycForm({...kycForm,full_name:e.target.value})}/></label>
            <label>Date of birth<input required type="date" value={kycForm.date_of_birth} onChange={e=>setKycForm({...kycForm,date_of_birth:e.target.value})}/></label>
            <label>Nationality<input required value={kycForm.nationality} onChange={e=>setKycForm({...kycForm,nationality:e.target.value})}/></label>
            <label>Identification type<select value={kycForm.id_type} onChange={e=>setKycForm({...kycForm,id_type:e.target.value})}><option value="emirates_id">Emirates ID</option><option value="passport">Passport</option></select></label>
            <label>ID / passport number<input required value={kycForm.id_number} onChange={e=>setKycForm({...kycForm,id_number:e.target.value})}/></label>
            <label className="wide-field">Residential address<input required value={kycForm.residential_address} onChange={e=>setKycForm({...kycForm,residential_address:e.target.value})}/></label>
            <label className="wide-field">Upload ID document (JPG, PNG or PDF)<input required type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={e=>setKycFile(e.target.files?.[0] || null)}/></label>
          </div>
          <button className="gold-btn" disabled={busy}>{busy?'Submitting…':'Submit KYC for review'} <ArrowRight size={16}/></button>
        </form> : <div className="portal-status-copy">
          <p>{kycRecord.status === 'approved' ? 'Your identity verification has been approved.' : kycRecord.status === 'rejected' ? 'Your KYC was not approved. Please contact support if you would like to try again.' : 'Your documents have been received and are awaiting review.'}</p>
          {kycRecord.review_notes && <p><b>Reviewer note:</b> {kycRecord.review_notes}</p>}
        </div>}
      </section>
      {kycRecord?.status === 'approved' && <section className="portal-card" id="customer-beneficiaries">
        <div className="portal-card-heading"><div><div className="eyebrow">RECIPIENT DETAILS</div><h2>Add a beneficiary</h2></div></div>
        <form className="portal-form" onSubmit={submitBeneficiary}>
          <p>Choose the recipient country first. The bank and wallet lists, currency and account format update automatically for that destination.</p>
          <div className="portal-grid">
            <label>Beneficiary full name<input required value={beneficiaryForm.full_name} onChange={e=>setBeneficiaryForm({...beneficiaryForm,full_name:e.target.value})} placeholder="Name exactly as on bank account"/></label>
            <label>Recipient country<select required value={beneficiaryForm.country} onChange={e=>setBeneficiaryForm({...beneficiaryForm,country:e.target.value,bank_name:'',account_or_wallet:''})}>{supportedBeneficiaryCountries.map(country=><option key={country} value={country}>{country}</option>)}</select></label>
            <label>Receiving method<select value={beneficiaryForm.payout_method} onChange={e=>setBeneficiaryForm({...beneficiaryForm,payout_method:e.target.value,institution_type:e.target.value==='wallet'?'wallet':'bank',bank_name:'',account_or_wallet:''})}><option value="bank_transfer">Bank account</option><option value="wallet">Mobile wallet</option></select></label>
            <label>{beneficiaryForm.payout_method==='wallet'?'Wallet provider':'Bank name'}<select required value={beneficiaryForm.bank_name} onChange={e=>setBeneficiaryForm({...beneficiaryForm,bank_name:e.target.value})}><option value="">Select {beneficiaryForm.payout_method==='wallet'?'wallet':'bank'}</option>{(beneficiaryForm.payout_method==='wallet'?beneficiaryDirectory[beneficiaryForm.country].wallets:beneficiaryDirectory[beneficiaryForm.country].banks).map(name=><option key={name} value={name}>{name}</option>)}</select></label>
            <label>Account holder name<input required value={beneficiaryForm.account_holder_name} onChange={e=>setBeneficiaryForm({...beneficiaryForm,account_holder_name:e.target.value})} placeholder="Name exactly as registered"/></label>
            {beneficiaryForm.payout_method==='wallet'?<>
              <label>Registered mobile number<input value={beneficiaryForm.mobile_number} onChange={e=>setBeneficiaryForm({...beneficiaryForm,mobile_number:e.target.value})} placeholder="Wallet-linked phone number"/></label>
              <label>Wallet ID / UPI ID<input value={beneficiaryForm.wallet_id} onChange={e=>setBeneficiaryForm({...beneficiaryForm,wallet_id:e.target.value})} placeholder="Wallet ID or UPI VPA"/></label>
              <label className="wide-field">Mobile number / wallet identifier<input required value={beneficiaryForm.account_or_wallet} onChange={e=>setBeneficiaryForm({...beneficiaryForm,account_or_wallet:e.target.value})} placeholder="Registered mobile number or wallet ID"/></label>
            </>:<>
              <label>Account number<input required value={beneficiaryForm.account_or_wallet} onChange={e=>setBeneficiaryForm({...beneficiaryForm,account_or_wallet:e.target.value})} placeholder="Bank account number"/></label>
              <label>IBAN (where applicable)<input value={beneficiaryForm.iban} onChange={e=>setBeneficiaryForm({...beneficiaryForm,iban:e.target.value})} placeholder="IBAN"/></label>
              <label>Recipient mobile number (optional)<input value={beneficiaryForm.mobile_number} onChange={e=>setBeneficiaryForm({...beneficiaryForm,mobile_number:e.target.value})}/></label>
              <label>Branch name (optional)<input value={beneficiaryForm.branch_name} onChange={e=>setBeneficiaryForm({...beneficiaryForm,branch_name:e.target.value})}/></label>
              <label>IFSC / routing / branch code<input value={beneficiaryForm.routing_code} onChange={e=>setBeneficiaryForm({...beneficiaryForm,routing_code:e.target.value})}/></label>
            </>}
          </div>
          <div className="portal-note"><b>{beneficiaryForm.country} · {beneficiaryDirectory[beneficiaryForm.country].currency}</b><br/>{beneficiaryDirectory[beneficiaryForm.country].format}<br/><small>Wallet and bank availability depends on the active payout corridor and partner coverage. Confirm the details with the recipient before saving.</small></div>
          <button className="gold-btn" disabled={busy}>{busy?'Saving…':'Save beneficiary'} <ArrowRight size={16}/></button>
        </form>
        {beneficiaries.length>0&&<div className="portal-status-copy"><h3>Saved beneficiaries</h3>{beneficiaries.map(b=><p key={b.id}><b>{b.full_name}</b> · {b.country} · {b.bank_name} · {b.payout_method==='wallet'?'Wallet':'Bank'} · {b.account_or_wallet}</p>)}</div>}
      </section>}
      {kycRecord?.status === 'approved' && <>
        <section className="portal-card" id="customer-wallet">
          <div className="portal-card-heading"><div><div className="eyebrow">YOUR WALLET</div><h2>Available balance</h2></div></div>
          <div className="portal-status-copy"><h2>{walletBalance === null ? 'Wallet not available' : 'AED '+Number(walletBalance).toLocaleString('en-AE',{minimumFractionDigits:2,maximumFractionDigits:2})}</h2><p>Only verified wallet funds can be reserved for a transfer. A submitted transfer is sent to operations for review.</p></div>
        </section>
        <section className="portal-card" id="customer-deposits">
          <div className="portal-card-heading"><div><div className="eyebrow">WALLET TOP-UP</div><h2>Request a deposit</h2></div><span className="status-pill">AED 200–5,000</span></div>
          {kycRecord?.status !== 'approved' ? <p className="locked-copy">Complete KYC approval before submitting a deposit request.</p> : beneficiaries.length === 0 ? <p className="locked-copy">Add at least one beneficiary before requesting a wallet deposit.</p> : <>
            <p className="portal-intro-copy">Choose how you paid, enter the transaction reference and submit the request. BOTIM payments may reflect within minutes and can take up to 1 hour. Bank cash deposits require a receipt upload.</p>
            <form className="portal-form" onSubmit={submitFundRequest}>
              <div className="portal-grid">
                <label>Deposit amount (AED)<input required type="number" min="200" max="5000" step="0.01" value={fundForm.amount} onChange={e=>setFundForm({...fundForm,amount:e.target.value})}/></label>
                <label>Payment method<select required value={fundForm.funding_method} onChange={e=>{setFundForm({...fundForm,funding_method:e.target.value});setFundProof(null);}}><option value="botim_pay">BOTIM Pay</option><option value="botim_machine">BOTIM machine</option><option value="enbd_cash_deposit">Emirates NBD cash deposit</option><option value="emirates_islamic_cash_deposit">Emirates Islamic cash deposit</option><option value="adib_cash_deposit">ADIB cash deposit</option><option value="adcb_cash_deposit">ADCB cash deposit</option><option value="mbank_cash_deposit_fab_atm">MBank cash deposit via FAB ATM</option><option value="botim_p2p">BOTIM P2P</option><option value="tabby_cash_p2p">TABBY CASH P2P</option></select></label>
                <label className="wide-field">Payment reference / transaction details<input required value={fundForm.reference_note} onChange={e=>setFundForm({...fundForm,reference_note:e.target.value})} placeholder="Enter the payment reference or deposit details"/></label>
                <label className="wide-field">Upload receipt {bankCashMethods.includes(fundForm.funding_method)?'(required)':'(optional)'}<input type="file" accept=".jpg,.jpeg,.png,.pdf" required={bankCashMethods.includes(fundForm.funding_method)} onChange={e=>setFundProof(e.target.files?.[0]||null)}/></label>
              </div>
              <div className="portal-note"><b>{bankCashMethods.includes(fundForm.funding_method)?'Bank deposit verification':'Payment verification'}</b><br/>{bankCashMethods.includes(fundForm.funding_method)?'Attach the bank receipt. Operations will verify the deposit before crediting your wallet.':'Enter the payment reference after completing payment. BOTIM payments may take minutes and up to 1 hour to reflect.'}<br/><small>Use only the payment instructions officially provided by Dubai Exchange. Never send money to an unverified personal account. A submitted request does not credit your wallet immediately.</small></div>
              <button className="gold-btn" disabled={busy}>{busy?'Submitting…':'Submit deposit request'} <ArrowRight size={16}/></button>
            </form>
          </>}
          <div className="saved-list"><h3>Your deposit requests</h3>{fundRequests.length?fundRequests.map(r=><div className="saved-row" key={r.id}><span><b>{r.reference_code||'Deposit request'}</b><small>{String(r.funding_method||'').replaceAll('_',' ')} · {new Date(r.created_at).toLocaleString()}</small></span><span><b>AED {Number(r.amount).toFixed(2)}</b><small className={'status-pill '+r.status}>{String(r.status||'pending').replaceAll('_',' ')}</small></span></div>):<p className="portal-intro-copy">No deposit requests yet.</p>}</div>
        </section>
        <section className="portal-card" id="customer-transfers">
          <div className="portal-card-heading"><div><div className="eyebrow">SECURE TRANSFER REQUEST</div><h2>Send money</h2></div></div>
          <form className="portal-form" onSubmit={submitCustomerTransfer}>
            <div className="portal-grid">
              <label className="wide-field">Saved beneficiary<select required value={transferForm.beneficiary_id} onChange={e=>setTransferForm({...transferForm,beneficiary_id:e.target.value})}><option value="">Select recipient</option>{beneficiaries.map(b=><option key={b.id} value={b.id}>{b.full_name} · {b.country} · {beneficiaryDirectory[b.country]?.currency || '—'}</option>)}</select></label>
              <label>Send amount (AED · 200–5,000)<input required type="text" inputMode="decimal" autoComplete="off" placeholder="e.g. 500" value={transferForm.send_amount} onChange={e=>{const value=e.target.value.replace(/,/g,'');if(value===''||/^\d{0,5}(\.\d{0,2})?$/.test(value))setTransferForm({...transferForm,send_amount:value});}}/></label>
            </div>
            {(() => { const b=beneficiaries.find(item=>item.id===transferForm.beneficiary_id); const curr=b?beneficiaryDirectory[b.country]?.currency:null; const row=transferRates.find(item=>item.to_currency===curr); const requested=Number(transferForm.send_amount); const amt=Number.isFinite(requested)?requested:0; const bal=Number(walletBalance||0); const cap=Math.min(5000,bal>=800?bal:Math.max(0,bal-10)); const promo=amt>=800&&['INR','PKR'].includes(curr); const rate=row?Number(row.rate)+(promo?1:0):null; const fee=amt>=200&&amt<800?10:0; const debit=amt+fee; return <div className="portal-note">Available wallet: AED {bal.toFixed(2)} · Maximum send: AED {cap.toFixed(2)} · Send limits: AED 200–5,000 · AED 10 fee on AED 200–799; no fee on AED 800–5,000.<br/>{curr && row && Number.isFinite(rate) ? <>Live reference rate: 1 AED = {rate.toLocaleString('en-US',{maximumSignificantDigits:8})} {curr}<br/>Recipient gets: {(amt*rate).toLocaleString('en-US',{maximumFractionDigits:2})} {curr}<br/>Fee incl. VAT: AED {fee.toFixed(2)} · Total wallet deduction: AED {debit.toFixed(2)}</> : 'A verified active payout rate for the selected beneficiary currency is required before transfer submission.'}</div>; })()}
            <button className="gold-btn" disabled={busy || !beneficiaries.length || !transferForm.beneficiary_id || !transferRates.some(r=>r.to_currency===beneficiaryDirectory[beneficiaries.find(b=>b.id===transferForm.beneficiary_id)?.country]?.currency)}>{busy?'Submitting…':'Review and submit transfer'} <ArrowRight size={16}/></button>
          </form>
        </section>
        {kycRecord?.status==='approved'&&['india','indian'].includes(String(kycRecord?.nationality||'').trim().toLowerCase())&&<section className="portal-card" id="emergency-aed-orders">
          <div className="portal-card-heading"><div><div className="eyebrow">SPECIAL UAE EMERGENCY SERVICE</div><h2>Buy AED with INR</h2></div><span className="status-pill">{emergencyAedSettings?.is_enabled?'Available':'Currently unavailable'}</span></div>
          <p className="portal-intro-copy">For Indian-nationality customers with approved KYC. The admin-set price is locked when you create an order. Pay INR to one of the listed Dubai Exchange accounts; AED is delivered after payment verification.</p>
          {emergencyAedSettings?.is_enabled&&<form className="portal-form" onSubmit={submitEmergencyAedOrder}>
            <div className="portal-note"><b>Admin fixed price</b><br/>1 AED = ₹{Number(emergencyAedSettings.price_inr_per_aed).toLocaleString('en-IN',{maximumFractionDigits:4})}</div>
            <label>Amount to pay (INR)<input required type="number" min="1" step="0.01" value={emergencyInrAmount} onChange={e=>setEmergencyInrAmount(e.target.value)}/></label>
            <div className="portal-note">Estimated AED: {Number(emergencyInrAmount)>0?(Number(emergencyInrAmount)/Number(emergencyAedSettings.price_inr_per_aed)).toFixed(2):'—'}</div>
            <label>Choose Dubai Exchange INR receiving account<select required value={emergencyAccountId} onChange={e=>setEmergencyAccountId(e.target.value)}><option value="">Select bank account</option>{emergencyAedAccounts.map(a=><option key={a.id} value={a.id}>{a.bank_name} · {a.account_number}</option>)}</select></label>
            {emergencyAedAccounts.filter(a=>a.id===emergencyAccountId).map(a=><div className="portal-note" key={a.id}><b>{a.bank_name}</b><br/>Account holder: {a.account_holder_name}<br/>Account number: {a.account_number}<br/>IFSC: {a.ifsc_code||'—'}<br/>UPI: {a.upi_id||'—'}<br/>{a.instructions||''}</div>)}
            <button className="gold-btn" disabled={busy||!emergencyAedAccounts.length}>Create AED buy order <ArrowRight size={16}/></button>
          </form>}
          <div className="saved-list"><h3>Your emergency AED orders</h3>{emergencyAedOrders.length?emergencyAedOrders.map(o=>{const a=emergencyAedAccounts.find(x=>x.id===o.collection_account_id);return <div className="saved-row" key={o.id}><span><b>{o.reference}</b><small>INR {Number(o.inr_amount).toLocaleString('en-IN')} at {o.price_inr_per_aed} = AED {Number(o.aed_amount).toFixed(2)}</small><small>Status: {String(o.status).replaceAll('_',' ')}</small>{o.collection_bank_name&&<small>Pay to: {o.collection_bank_name} · {o.collection_account_holder_name} · {o.collection_account_number} · IFSC {o.collection_ifsc_code||'—'} · UPI {o.collection_upi_id||'—'}</small>}{o.status==='awaiting_payment'&&<><input placeholder="UPI / bank transfer reference" value={emergencyPaymentRefs[o.id]||''} onChange={e=>setEmergencyPaymentRefs(v=>({...v,[o.id]:e.target.value}))}/><button type="button" className="outline-btn" onClick={()=>submitEmergencyPayment(o)} disabled={busy}>I have paid INR</button></>}</span></div>}) : <p>No emergency AED orders yet.</p>}</div>
        </section>}
        <section className="portal-card" id="customer-payouts">
          <div className="portal-card-heading"><div><div className="eyebrow">PAYOUT STATUS</div><h2>Transfers and beneficiary payouts</h2></div><button className="outline-btn" onClick={()=>loadTransferData(currentUser)}>Refresh</button></div>
          {transferHistory.length ? transferHistory.map(t=>{const b=beneficiaries.find(x=>x.id===t.beneficiary_id);return <button type="button" className="saved-row" style={{width:'100%',textAlign:'left',cursor:'pointer'}} onClick={()=>setSelectedTransferDetails(t)} key={t.id}><span><b>{t.reference}</b><small>{b?.full_name||'Beneficiary'} · {b?.country||t.receive_currency} · {new Date(t.created_at).toLocaleString()}</small><small>Send AED {Number(t.send_amount).toFixed(2)} · Payout {Number(t.receive_amount).toLocaleString('en-US',{maximumFractionDigits:2})} {t.receive_currency}</small><small>Expected completion: within 4 hours · By {new Date(t.expected_completion_at||new Date(new Date(t.created_at).getTime()+4*60*60*1000)).toLocaleString()}</small></span><span><b className={'status-pill '+t.status}>{String(t.status||'pending').replaceAll('_',' ')}</b></span></button>}) : <div className="portal-status-copy"><p>No payout requests yet. Submit a transfer to start a beneficiary payout.</p></div>}
          {transferHistory.length>0&&<form className="portal-form service-request-form" onSubmit={submitTransferServiceRequest}>
            <h3>Request a transfer change or cancellation</h3>
            <div className="portal-grid">
              <label>Transfer<select required value={serviceForm.transfer_id} onChange={e=>setServiceForm({...serviceForm,transfer_id:e.target.value})}><option value="">Select transfer</option>{transferHistory.filter(t=>!['paid','completed','cancelled','rejected','refunded'].includes(t.status)).map(t=><option key={t.id} value={t.id}>{t.reference} · AED {Number(t.send_amount).toFixed(2)} · {t.status}</option>)}</select></label>
              <label>Request type<select value={serviceForm.request_type} onChange={e=>setServiceForm({...serviceForm,request_type:e.target.value})}><option value="cancellation">Cancellation request</option><option value="change">Change request</option></select></label>
              <label className="wide-field">Details<textarea required minLength="10" maxLength="3000" rows="3" value={serviceForm.details} onChange={e=>setServiceForm({...serviceForm,details:e.target.value})} placeholder="Explain what you want operations to review"/></label>
            </div>
            <button className="gold-btn" disabled={busy||!serviceForm.transfer_id}>{busy?'Submitting…':'Submit service request'} <ArrowRight size={16}/></button>
            <p className="portal-intro-copy">This creates a request for operations review. It does not automatically stop a payout or release wallet funds.</p>
          </form>}
          {transferServiceRequests.length>0&&<div className="saved-list"><h3>Transfer service requests</h3>{transferServiceRequests.map(row=><div className="saved-row" key={row.id}><span><b>{row.request_type==='cancellation'?'Cancellation':'Change'} request</b><small>{row.details}</small><small>{row.admin_response||'Awaiting operations response'}</small></span><span><b className={'status-pill '+row.status}>{String(row.status).replaceAll('_',' ')}</b></span></div>)}</div>}
        </section>
      {selectedTransferDetails&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSelectedTransferDetails(null);}}><div className="modal"><button className="modal-close" onClick={()=>setSelectedTransferDetails(null)} aria-label="Close">×</button><div className="eyebrow">TRANSFER DETAILS</div><h2>{selectedTransferDetails.reference}</h2><p><b>Status:</b> {String(selectedTransferDetails.status||'pending').replaceAll('_',' ')}</p><p><b>Submitted:</b> {new Date(selectedTransferDetails.created_at).toLocaleString()}</p><p><b>Expected completion:</b> within 4 hours, by {new Date(selectedTransferDetails.expected_completion_at||new Date(new Date(selectedTransferDetails.created_at).getTime()+4*60*60*1000)).toLocaleString()}</p><p><b>Send amount:</b> AED {Number(selectedTransferDetails.send_amount).toFixed(2)}</p><p><b>Recipient receives:</b> {Number(selectedTransferDetails.receive_amount).toLocaleString()} {selectedTransferDetails.receive_currency}</p><p><b>Exchange rate:</b> 1 AED = {selectedTransferDetails.exchange_rate} {selectedTransferDetails.receive_currency}</p><p><b>Fee:</b> AED {Number(selectedTransferDetails.fee||0).toFixed(2)}</p><p><b>Payout reference:</b> {selectedTransferDetails.payout_reference||selectedTransferDetails.utr_number||'Not recorded yet'}</p><p><b>Last update:</b> {new Date(selectedTransferDetails.updated_at||selectedTransferDetails.created_at).toLocaleString()}</p><p>Dubai Exchange aims to complete transfers within a maximum of four hours from submission, subject to receiving-country bank and payout network availability.</p></div></div>}
        <section className="portal-card" id="customer-activity">
          <div className="portal-card-heading"><div><div className="eyebrow">ACCOUNT LEDGER</div><h2>Wallet activity</h2></div><button className="outline-btn" onClick={()=>loadTransferData(currentUser)}>Refresh</button></div>
          {walletTransactions.length?walletTransactions.map(tx=><div className="saved-row" key={tx.id}><span><b>{tx.description||String(tx.transaction_type||'wallet activity').replaceAll('_',' ')}</b><small>{tx.reference_code||'—'} · {new Date(tx.created_at).toLocaleString()}</small></span><span><b>{tx.transaction_type==='credit'?'+':'−'} AED {Number(tx.amount).toFixed(2)}</b><small>{tx.transaction_type}</small></span></div>):<p className="portal-intro-copy">No wallet activity recorded yet.</p>}
        </section>
      </>}
      <section className="portal-card" id="customer-notifications">
        <div className="portal-card-heading"><div><div className="eyebrow">ACCOUNT UPDATES</div><h2>Notifications</h2></div><button className="outline-btn" onClick={()=>loadCustomerData(currentUser)}>Refresh</button></div>
        {customerNotifications.length?customerNotifications.map(n=><button type="button" className={'customer-notice '+(n.read_at?'read':'unread')} key={n.id} onClick={()=>markNotificationRead(n)}><span><b>{n.title}</b><small>{n.body}</small><small>{new Date(n.created_at).toLocaleString()}</small></span>{!n.read_at&&<i>NEW</i>}</button>):<p className="portal-intro-copy">No notifications yet. Transfer, deposit and KYC updates will appear here when operations records them.</p>}
      </section>
      <section className="portal-card" id="customer-support">
        <div className="portal-card-heading"><div><div className="eyebrow">CUSTOMER CARE</div><h2>Help and support</h2></div></div>
        <form className="portal-form" onSubmit={submitSupportComplaint}>
          <div className="portal-grid">
            <label>Category<select value={supportForm.category} onChange={e=>setSupportForm({...supportForm,category:e.target.value})}><option>Transfer</option><option>Deposit</option><option>KYC</option><option>Beneficiary</option><option>Account</option><option>Other</option></select></label>
            <label>Subject<input required minLength="4" maxLength="160" value={supportForm.subject} onChange={e=>setSupportForm({...supportForm,subject:e.target.value})} placeholder="Brief subject"/></label>
            <label className="wide-field">Message<textarea required minLength="10" maxLength="5000" rows="4" value={supportForm.message} onChange={e=>setSupportForm({...supportForm,message:e.target.value})} placeholder="Describe how we can help"/></label>
          </div>
          <button className="gold-btn" disabled={busy}>{busy?'Submitting…':'Submit support request'} <ArrowRight size={16}/></button>
        </form>
        <div className="saved-list"><h3>Your support requests</h3>{supportComplaints.length?supportComplaints.map(row=><div className="saved-row" key={row.id}><span><b>{row.subject}</b><small>{row.category} · {new Date(row.created_at).toLocaleString()}</small><small>{row.admin_response||'Awaiting support response'}</small></span><span><b className={'status-pill '+row.status}>{String(row.status).replaceAll('_',' ')}</b></span></div>):<p className="portal-intro-copy">No support requests submitted.</p>}</div>
      </section>
      <p className="portal-footnote">KYC is not required to browse public exchange rates and destination information. Only upload your own valid identity document. Never upload card PINs, passwords or one-time codes.</p>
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
          <div className="hero-buttons"><button className="outline-btn large" onClick={() => go('Exchange Rates')}>Explore exchange rates</button><button className="gold-btn" onClick={() => void openTransfer()}>{currentUser ? 'Continue to transfer' : 'Sign in to transfer'} <ArrowRight size={16}/></button></div>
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
          <button className="gold-btn full" onClick={() => void openTransfer()}>Send money <ArrowRight size={17}/></button>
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
        <div className="journey-copy"><div className="eyebrow">MADE TO FEEL EFFORTLESS</div><h2>Every transfer has<br/>a <em>reason.</em></h2><p>Family, new beginnings, opportunities across the world. Whatever brings you here, we believe sending money should feel straightforward.</p><button className="gold-btn" onClick={() => void openTransfer()}>Make your next move <ArrowRight size={16}/></button></div>
        <div className="journey-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="globe">◎</div><div className="float-card float-one"><span>🇦🇪</span><b>Dubai</b><small>Sending hub</small></div><div className="float-card float-two"><span>🇮🇳</span><b>India</b><small>Across borders</small></div><div className="route route-one"/><div className="route route-two"/></div>
      </section>

      <section className="section track-section" id="track">
        <div className="track-panel"><div className="track-icon"><Send size={22}/></div><div className="track-copy"><div className="eyebrow">STAY IN THE LOOP</div><h2>Your transfer, <em>kept in view.</em></h2><p>Enter your reference number to check a transfer status. Tracking is a demo interface until connected to a live transfer system.</p></div><form className="track-form" onSubmit={submitTrack}><label htmlFor="tracking">TRANSFER REFERENCE</label><div className="track-input"><input id="tracking" placeholder="e.g. DX-2026-000123" value={tracking} onChange={e => {setTracking(e.target.value);setTracked(false);}}/><button type="submit" aria-label="Check transfer"><ArrowRight/></button></div>{tracked && <div className="track-result"><Clock3 size={15}/> Demo mode: no live transfer found for “{tracking}”.</div>}</form></div>
      </section>

      <section className="section steps-section"><div className="section-heading centered"><div className="eyebrow">A CLEARER WAY FORWARD</div><h2>Three steps. One simpler journey.</h2></div><div className="steps-grid"><div className="step"><span>01</span><div className="step-icon"><Wallet/></div><h3>Plan your transfer</h3><p>Choose a destination and see an indicative conversion.</p></div><div className="step"><span>02</span><div className="step-icon"><LockKeyhole/></div><h3>Confirm your details</h3><p>Review the final rate, fees and recipient information.</p></div><div className="step"><span>03</span><div className="step-icon"><Check/></div><h3>Follow your money</h3><p>Get updates as your transfer progresses.</p></div></div></section>
    </main>

    <footer className="footer"><div className="footer-main"><a className="brand footer-brand" href="#"><span className="brand-mark">DX</span><span>DUBAI<span className="brand-gold"> EXCHANGE</span><small>MOVE MONEY WITH CONFIDENCE</small></span></a><p>Connecting people and possibilities, one transfer at a time.</p><div className="footer-links"><button onClick={() => setModal('help')}>Help & support</button><button onClick={() => setModal('privacy')}>Privacy</button><button onClick={() => setModal('terms')}>Terms</button></div></div><div className="footer-bottom"><span>© 2026 Dubai Exchange. All rights reserved.</span><span>Customer and administrator portals · Transfers subject to verification and service availability</span></div></footer>

    {modal && <div className="modal-backdrop" onMouseDown={e => {if(e.target === e.currentTarget) setModal('');}}><div className="modal"><button className="modal-close" onClick={() => setModal('')} aria-label="Close"><X/></button>{(modal === 'login' || modal === 'register') ? <><div className="modal-symbol"><LockKeyhole/></div><div className="eyebrow">{modal === 'register' ? 'CREATE YOUR ACCOUNT' : 'WELCOME BACK'}</div><h2>{modal === 'register' ? 'Register with Dubai Exchange' : 'Log in to your account'}</h2><p>{modal === 'register' ? 'Create your customer account using your email and a password.' : 'Sign in to access your account.'}</p><label>Email address</label><input className="modal-input" type="email" autoComplete="email" placeholder="Enter email" value={loginEmail} onChange={e => setLoginEmail(e.target.value)}/><label>Password</label><input className="modal-input" type="password" autoComplete={modal === 'register' ? 'new-password' : 'current-password'} placeholder="At least 6 characters" value={loginPassword} onChange={e => setLoginPassword(e.target.value)}/><button className="gold-btn full" onClick={handleAuth}>{modal === 'register' ? 'Create account' : 'Continue'} <ArrowRight size={16}/></button>{authMessage && <p role="status">{authMessage}</p>}<p className="auth-switch">{modal === 'register' ? 'Already registered?' : 'New to Dubai Exchange?'} <button className="text-link" onClick={() => {setAuthMessage('');setModal(modal === 'register' ? 'login' : 'register');}}>{modal === 'register' ? 'Log in' : 'Create an account'}</button></p></> : modal === 'send' ? <><div className="modal-symbol"><Send/></div><div className="eyebrow">START A TRANSFER</div><h2>Let's get you moving.</h2><p>Sign in to your customer account to review your KYC, wallet balance, saved beneficiaries and available transfer corridors. Transfer submission is subject to approved KYC, available wallet funds and an active payout rate.</p><div className="modal-summary"><span>Sending from</span><b>🇦🇪 United Arab Emirates · AED</b><span>Destination</span><b>{selected.flag} {selected.name} · {currency}</b><span>Estimated recipient amount</span><b>{converted} {currency}</b></div><button className="gold-btn full" onClick={() => void openTransfer()}>{currentUser ? 'Continue to transfer' : 'Continue to sign in'} <ArrowRight size={16}/></button></> : modal === 'admin' ? <><div className="modal-symbol"><ShieldCheck/></div><div className="eyebrow">ADMIN CONSOLE PREVIEW</div><h2>Operations overview</h2><p>Sample dashboard metrics for design review only. No customer or transaction records are connected.</p><div className="admin-stats"><div><small>Transfers today</small><b>—</b></div><div><small>Pending review</small><b>—</b></div><div><small>Volume (AED)</small><b>—</b></div></div><div className="demo-warning">Demo interface · Secure admin authentication and backend required.</div></> : <><div className="modal-symbol"><CircleHelp/></div><div className="eyebrow">DUBAI EXCHANGE</div><h2>{modal === 'rates' ? 'Currency list' : modal === 'help' ? 'How can we help?' : modal === 'privacy' ? 'Privacy information' : 'Terms of use'}</h2><p>{modal === 'rates' ? 'Live indicative rates are available for ' + currencies.length + ' supported currencies. Last data update: ' + (ratesUpdatedAt ? new Date(ratesUpdatedAt).toLocaleString() : 'not available yet') + '.' : modal === 'help' ? 'For assistance, contact the Dubai Exchange Team on WhatsApp at +971 54 179 7541.' : 'Transfer requests are subject to verification, available payout channels and the applicable service terms. Review the published privacy and service terms before submitting personal or financial information.'}</p><button className="gold-btn full" onClick={() => setModal('')}>Got it <Check size={16}/></button></>}</div></div>}
  </div>;
}
export default App;