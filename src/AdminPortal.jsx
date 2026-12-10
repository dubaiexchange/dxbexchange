import React,{useEffect,useMemo,useState} from 'react';
import {supabase} from './lib/supabase';
import {RefreshCw,Search,LogOut,ArrowLeft,CheckCircle2,AlertTriangle,ClipboardList,Wallet,Users,ShieldCheck,FileText,Copy,TrendingUp} from 'lucide-react';

const payoutCurrencies=[['India','INR'],['Pakistan','PKR'],['Nepal','NPR'],['Bangladesh','BDT'],['Egypt','EGP'],['Philippines','PHP'],['Sri Lanka','LKR'],['Indonesia','IDR'],['Thailand','THB'],['Vietnam','VND'],['Uganda','UGX'],['Ghana','GHS'],['Kenya','KES'],['Morocco','MAD']];
import './admin.css';

const money=v=>'AED '+Number(v||0).toLocaleString('en-AE',{minimumFractionDigits:2,maximumFractionDigits:2});
const date=v=>v?new Date(v).toLocaleString():'—';
const statusLabel=s=>(s||'pending').replaceAll('_',' ');

function EmergencyAedAdmin({user}){
 const [settings,setSettings]=useState(null),[rate,setRate]=useState(''),[accounts,setAccounts]=useState([]),[orders,setOrders]=useState([]),[orderProfiles,setOrderProfiles]=useState({}),[form,setForm]=useState({bank_name:'',account_holder_name:'',account_number:'',ifsc_code:'',upi_id:'',branch_name:'',instructions:''}),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const load=async()=>{const [a,b,c]=await Promise.all([supabase.from('emergency_aed_settings').select('*').eq('id',1).maybeSingle(),supabase.from('emergency_aed_collection_accounts').select('*').order('display_order').order('created_at',{ascending:false}),supabase.from('emergency_aed_orders').select('*').order('created_at',{ascending:false}).limit(200)]);setSettings(a.data||null);setRate(a.data?.price_inr_per_aed?String(a.data.price_inr_per_aed):'');setAccounts(b.data||[]);setOrders(c.data||[]);const ids=[...new Set((c.data||[]).map(o=>o.user_id))];const p=ids.length?await supabase.from('profiles').select('id,full_name,phone,email').in('id',ids):{data:[]};setOrderProfiles(Object.fromEntries((p.data||[]).map(x=>[x.id,x])));if(a.error||b.error||c.error||p.error)setMessage(a.error?.message||b.error?.message||c.error?.message);};
 useEffect(()=>{load();},[]);
 const saveRate=async()=>{const n=Number(rate);if(!Number.isFinite(n)||n<=0){setMessage('Enter a valid INR per AED price.');return;}setBusy(true);const {error}=await supabase.from('emergency_aed_settings').upsert({id:1,price_inr_per_aed:n,is_enabled:true,updated_by:user.id,updated_at:new Date().toISOString()},{onConflict:'id'});setMessage(error?.message||'Emergency AED price saved and enabled.');await load();setBusy(false);};
 const addAccount=async e=>{e.preventDefault();setBusy(true);const {error}=await supabase.from('emergency_aed_collection_accounts').insert({...form,created_by:user.id});setMessage(error?.message||'INR receiving bank account added.');if(!error)setForm({bank_name:'',account_holder_name:'',account_number:'',ifsc_code:'',upi_id:'',branch_name:'',instructions:''});await load();setBusy(false);};
 const setOrderStatus=async(o,status)=>{if(busy)return;setBusy(true);try{if(status==='delivered'){const {data,error}=await supabase.rpc('admin_deliver_emergency_aed_order',{p_order_id:o.id});setMessage(error?.message||(data?.credited?'AED '+Number(data.credited_amount).toFixed(2)+' credited to the customer main wallet.':'This order was already credited; no duplicate credit was made.'));}else{const {error}=await supabase.from('emergency_aed_orders').update({status,reviewed_by:user.id,updated_at:new Date().toISOString()}).eq('id',o.id);setMessage(error?.message||'Order status updated.');}await load();}finally{setBusy(false);}};
 return <section className="dx-fx-panel"><div className="dx-fx-heading"><div><div className="dx-crumb">INDIAN NATIONALITY · APPROVED KYC ONLY</div><h2>Emergency AED buy orders</h2><p>Set a separate fixed INR price for one AED and manage the INR accounts customers can pay into.</p></div><span>{orders.filter(o=>!['delivered','rejected','cancelled'].includes(o.status)).length} open</span></div>
 <div className="dx-info-grid"><label>INR price for 1 AED<input type="number" min="0.0001" step="0.0001" value={rate} onChange={e=>setRate(e.target.value)} placeholder="Admin fixed AED selling price"/></label><div><small>Emergency AED service</small><b>{settings?.is_enabled?'Enabled':'Disabled'}</b></div><button disabled={busy} onClick={saveRate}>Save price & enable</button><button disabled={!settings} onClick={async()=>{const {error}=await supabase.from('emergency_aed_settings').update({is_enabled:!settings.is_enabled,updated_by:user.id,updated_at:new Date().toISOString()}).eq('id',1);setMessage(error?.message||'Service setting updated.');await load();}}>{settings?.is_enabled?'Disable service':'Enable service'}</button></div>
 <form className="dx-section" onSubmit={addAccount}><h3>Add INR receiving account</h3><p>Add more than one bank account. Customers will choose an active account when creating an order.</p><div className="dx-info-grid">{Object.entries({bank_name:'Bank name',account_holder_name:'Account holder name',account_number:'Account number',ifsc_code:'IFSC code',upi_id:'UPI ID (optional)',branch_name:'Branch (optional)',instructions:'Payment instructions (optional)'}).map(([k,label])=><label key={k}>{label}<input required={['bank_name','account_holder_name','account_number'].includes(k)} value={form[k]} onChange={e=>setForm(v=>({...v,[k]:e.target.value}))}/></label>)}</div><button disabled={busy}>Add bank account</button></form>
 <div className="dx-section"><h3>INR receiving accounts</h3>{accounts.map(a=><div className="dx-row" key={a.id}><div><b>{a.bank_name}</b><small>{a.account_holder_name} · {a.account_number}</small><small>{a.ifsc_code||''} {a.upi_id||''}</small></div><div className="dx-row-right"><span className={'dx-status '+(a.is_active?'paid':'rejected')}>{a.is_active?'Active':'Inactive'}</span><button onClick={async()=>{await supabase.from('emergency_aed_collection_accounts').update({is_active:!a.is_active,updated_at:new Date().toISOString()}).eq('id',a.id);await load();}}>{a.is_active?'Deactivate':'Activate'}</button></div></div>)}{!accounts.length&&<div className="dx-empty">No receiving accounts configured.</div>}</div>
 <div className="dx-section"><h3>Customer emergency orders</h3>{orders.map(o=><div className="dx-row" key={o.id}><div><b>{o.reference}</b><small>{orderProfiles[o.user_id]?.full_name||orderProfiles[o.user_id]?.email||o.user_id} · {orderProfiles[o.user_id]?.phone||''}</small><small>INR {Number(o.inr_amount).toLocaleString('en-IN')} ÷ {o.price_inr_per_aed} = AED {Number(o.aed_amount).toFixed(2)}</small><small>{date(o.created_at)} · Payment ref: {o.payment_reference||'Not submitted'} · {statusLabel(o.status)}</small></div><div className="dx-row-right">{o.status==='payment_submitted'&&<><button disabled={busy} onClick={()=>setOrderStatus(o,'under_review')}>Review</button><button disabled={busy} onClick={()=>setOrderStatus(o,'aed_ready')}>Payment verified</button></>}{o.status==='aed_ready'&&<button disabled={busy} onClick={()=>setOrderStatus(o,'delivered')}>{busy?'Processing…':'AED delivered'}</button>}{!['delivered','rejected','cancelled'].includes(o.status)&&<button className="danger" disabled={busy} onClick={()=>setOrderStatus(o,'rejected')}>Reject</button>}</div></div>)}{!orders.length&&<div className="dx-empty">No emergency AED orders yet.</div>}</div>{message&&<div className="dx-message">{message}</div>}</section>;
}

export default function AdminPortal({user,onBack,onSignOut}){
 const [rows,setRows]=useState([]),[fundRequests,setFundRequests]=useState([]),[fundProfiles,setFundProfiles]=useState({}),[selected,setSelected]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[search,setSearch]=useState(''),[filter,setFilter]=useState('all'),[profiles,setProfiles]=useState({}),[beneficiaries,setBeneficiaries]=useState({}),[wallets,setWallets]=useState({}),[reviews,setReviews]=useState({}),[payouts,setPayouts]=useState({});
 const [review,setReview]=useState({identity_verified:false,beneficiary_details_verified:false,source_of_funds_verified:false,transfer_purpose_verified:false,sanctions_result:'not_checked',pep_result:'not_checked',adverse_media_result:'not_checked',risk_rating:'unassessed',decision:'pending',review_notes:''});
 const [payout,setPayout]=useState({payout_channel:'bank_transfer',payout_reference:'',evidence_note:''});
 const [kyc,setKyc]=useState({}),[fundProofUrls,setFundProofUrls]=useState({}),[kycDocumentUrls,setKycDocumentUrls]=useState({});
 const [fxRates,setFxRates]=useState([]),[fxCurrency,setFxCurrency]=useState('INR'),[fxValue,setFxValue]=useState(''),[fxBusy,setFxBusy]=useState(false);
 const [activeSection,setActiveSection]=useState('transfers'),[kycRows,setKycRows]=useState([]),[kycNotes,setKycNotes]=useState({});
 const load=async()=>{
  if(!supabase)return;
  setBusy(true);setMessage('');
  // Load wallet deposits independently so a transfer-queue error cannot hide customer deposits.
  const [fr,fx,kr]=await Promise.all([
   supabase.from('fund_requests').select('*').order('created_at',{ascending:false}),
   supabase.from('fx_rates').select('*').eq('from_currency','AED').order('to_currency'),
   supabase.from('kyc_submissions').select('*').order('submitted_at',{ascending:false})
  ]);
  if(kr.error){setKycRows([]);setMessage('KYC submissions could not be loaded: '+kr.error.message);}else setKycRows(kr.data||[]);
  if(fx.error){setFxRates([]);setMessage('FX rates could not be loaded: '+fx.error.message);}else setFxRates(fx.data||[]);
  if(fr.error){setFundRequests([]);setMessage('Deposits could not be loaded: '+fr.error.message);}
  else {setFundRequests(fr.data||[]);}
  const depositRows=fr.data||[];
  const t=await supabase.from('remittance_transfers').select('*').order('created_at',{ascending:false});
  if(t.error){setRows([]);setMessage('Deposits loaded. Transfer queue error: '+t.error.message);setBusy(false);return;}
  const list=t.data||[];setRows(list);
  const ids=[...new Set([...list.map(x=>x.user_id),...depositRows.map(x=>x.user_id)])];
  const beneIds=[...new Set(list.map(x=>x.beneficiary_id).filter(Boolean))];
  const [p,b,w,c,m,k]=await Promise.all([
   ids.length?supabase.from('profiles').select('*').in('id',ids):Promise.resolve({data:[]}),
   beneIds.length?supabase.from('beneficiaries').select('*').in('id',beneIds):Promise.resolve({data:[]}),
   ids.length?supabase.from('wallet_accounts').select('*').in('user_id',ids):Promise.resolve({data:[]}),
   list.length?supabase.from('compliance_reviews').select('*').in('transfer_id',list.map(x=>x.id)):Promise.resolve({data:[]}),
   list.length?supabase.from('manual_payout_records').select('*').in('transfer_id',list.map(x=>x.id)):Promise.resolve({data:[]}),
   ids.length?supabase.from('kyc_submissions').select('*').in('user_id',ids):Promise.resolve({data:[]})
  ]);
  setProfiles(Object.fromEntries((p.data||[]).map(x=>[x.id,x])));
  setFundProfiles(Object.fromEntries((p.data||[]).map(x=>[x.id,x])));
  const [fundProofPairs,kycDocumentPairs]=await Promise.all([
   Promise.all(depositRows.filter(x=>x.proof_path).map(async x=>{
    const {data,error}=await supabase.storage.from('funding-proofs').createSignedUrl(x.proof_path,900);
    return [x.id,error?null:data?.signedUrl||null];
   })),
   Promise.all((kr.data||[]).filter(x=>x.document_path).map(async x=>{
    const {data,error}=await supabase.storage.from('customer-kyc').createSignedUrl(x.document_path,900);
    return [x.id,error?null:data?.signedUrl||null];
   }))
  ]);
  setFundProofUrls(Object.fromEntries(fundProofPairs.filter(x=>x[1])));
  setKycDocumentUrls(Object.fromEntries(kycDocumentPairs.filter(x=>x[1])));
  setBeneficiaries(Object.fromEntries((b.data||[]).map(x=>[x.id,x])));
  setWallets(Object.fromEntries((w.data||[]).map(x=>[x.user_id,x])));
  setReviews(Object.fromEntries((c.data||[]).map(x=>[x.transfer_id,x])));
  setPayouts(Object.fromEntries((m.data||[]).map(x=>[x.transfer_id,x])));
  setKyc(Object.fromEntries((k.data||[]).map(x=>[x.user_id,x])));
  setBusy(false);
 };
 useEffect(()=>{load();},[]);
 const updateKycDecision=async(row,status)=>{
  const notes=(kycNotes[row.id]??row.review_notes??'').trim();
  if(status==='rejected'&&notes.length<10){setMessage('Add at least 10 characters explaining the KYC rejection.');return;}
  if(!window.confirm('Save KYC status as '+status.replaceAll('_',' ')+' for '+row.full_name+'?'))return;
  setBusy(true);setMessage('');
  const {error}=await supabase.from('kyc_submissions').update({status,review_notes:notes,reviewed_at:new Date().toISOString()}).eq('id',row.id);
  if(error){setMessage('KYC update failed: '+error.message);setBusy(false);return;}
  setMessage('KYC status updated to '+status.replaceAll('_',' ')+'.');await load();setBusy(false);
 };
 const saveFxRate=async()=>{
  const rate=Number(fxValue);
  if(!Number.isFinite(rate)||rate<=0){setMessage('Enter a valid rate greater than zero.');return;}
  if(!window.confirm('Save the approved payout rate 1 AED = '+rate+' '+fxCurrency+'? This rate will be used for new customer transfer quotes.'))return;
  setFxBusy(true);setMessage('');
  const {error}=await supabase.rpc('admin_upsert_fx_rate',{p_to_currency:fxCurrency,p_rate:rate});
  if(error){setMessage('FX rate was not saved: '+error.message);setFxBusy(false);return;}
  setMessage('Payout rate saved: 1 AED = '+rate+' '+fxCurrency+'.');setFxValue('');
  const {data, error:reloadError}=await supabase.from('fx_rates').select('*').eq('from_currency','AED').order('to_currency');
  if(reloadError)setMessage('Rate saved, but refresh failed: '+reloadError.message);else setFxRates(data||[]);
  setFxBusy(false);
 };
 const choose=row=>{
  setSelected(row);
  const r=reviews[row.id];
  setReview(r?{identity_verified:r.identity_verified,beneficiary_details_verified:r.beneficiary_details_verified,source_of_funds_verified:r.source_of_funds_verified,transfer_purpose_verified:r.transfer_purpose_verified,sanctions_result:r.sanctions_result,pep_result:r.pep_result,adverse_media_result:r.adverse_media_result,risk_rating:r.risk_rating,decision:r.decision,review_notes:r.review_notes}:{identity_verified:false,beneficiary_details_verified:false,source_of_funds_verified:false,transfer_purpose_verified:false,sanctions_result:'not_checked',pep_result:'not_checked',adverse_media_result:'not_checked',risk_rating:'unassessed',decision:'pending',review_notes:''});
  setPayout({payout_channel:'bank_transfer',payout_reference:'',evidence_note:''});setMessage('');
 };
 const screened=review.sanctions_result==='clear'&&review.pep_result==='clear'&&review.adverse_media_result==='clear';
 const checks=review.identity_verified&&review.beneficiary_details_verified&&review.source_of_funds_verified&&review.transfer_purpose_verified;
 const canClear=screened&&checks&&['low','medium'].includes(review.risk_rating)&&review.review_notes.trim().length>=10;
 const currentReview=selected?reviews[selected.id]:null;
 const isCleared=currentReview?.decision==='cleared';
 const saveReview=async(decision)=>{
  if(!selected)return;
  if(decision==='cleared'&&!canClear){setMessage('Cannot clear: complete all four verification checks, record all three screening results as Clear, assign Low or Medium risk, and enter at least 10 characters of notes.');return;}
  if(decision==='rejected'&&review.review_notes.trim().length<10){setMessage('Enter at least 10 characters explaining the rejection.');return;}
  setBusy(true);
  const payload={transfer_id:selected.id,customer_user_id:selected.user_id,...review,decision,screened_by:user.id,screened_at:new Date().toISOString(),updated_at:new Date().toISOString()};
  const {error}=await supabase.from('compliance_reviews').upsert(payload,{onConflict:'transfer_id'});
  if(error){setMessage(error.message);setBusy(false);return;}
  if(decision==='rejected'){
   const r=await supabase.rpc('admin_process_remittance_transfer',{p_transfer_id:selected.id,p_status:'rejected',p_admin_notes:'Rejected after verification review. '+review.review_notes});
   if(r.error){setMessage('Review saved, but transfer rejection failed: '+r.error.message);setBusy(false);await load();return;}
  }else if(selected.status==='pending'||selected.status==='under_review'){
   const r=await supabase.rpc('admin_process_remittance_transfer',{p_transfer_id:selected.id,p_status:'under_review',p_admin_notes:'Verification cleared. '+review.review_notes});
   if(r.error){setMessage('Review saved, but status update failed: '+r.error.message);setBusy(false);await load();return;}
  }
  setMessage(decision==='cleared'?'Verification cleared. Transfer may now proceed to manual payout.':'Transfer rejected and wallet hold release requested.');
  await load();setBusy(false);
 };
 const reviewFundRequest=async(request,status)=>{
  if(!request)return;
  const note=status==='accepted'?'Deposit verified by administrator; wallet credit approved.':status==='rejected'?'Deposit rejected after administrator review.':'Deposit moved to administrator review.';
  if(status==='accepted'&&!window.confirm('Confirm the deposit has been independently verified and credit AED '+Number(request.amount).toFixed(2)+' to the customer wallet?'))return;
  if(status==='rejected'&&!window.confirm('Reject deposit '+request.reference_code+'?'))return;
  setBusy(true);setMessage('');
  const {data,error}=await supabase.rpc('admin_process_fund_request',{p_request_id:request.id,p_status:status,p_verified_amount:status==='accepted'?Number(request.amount):null,p_admin_notes:note});
  if(error){setMessage('Deposit review failed: '+error.message);setBusy(false);return;}
  setMessage(status==='accepted'?'Deposit approved; AED '+Number(data?.credited_amount||request.amount).toFixed(2)+' credited to wallet.':status==='rejected'?'Deposit rejected.':'Deposit marked under review.');
  await load();setBusy(false);
 };
 const cancelAndRefund=async()=>{
  if(!selected||!['pending','under_review','processing'].includes(selected.status)){setMessage('Only an open transfer can be cancelled and refunded.');return;}
  const amount=Number(selected.total_debit??selected.send_amount??0);
  if(!window.confirm('Cancel '+selected.reference+' and release AED '+amount.toFixed(2)+' back to the customer wallet? This records a wallet credit and cannot be undone here.'))return;
  setBusy(true);
  const {data,error}=await supabase.rpc('admin_process_remittance_transfer',{p_transfer_id:selected.id,p_status:'cancelled',p_admin_notes:'Cancelled by authorised administrator. Wallet hold released to customer.'});
  if(error){setMessage(error.message);setBusy(false);return;}
  setMessage(data?.wallet_hold_released?'Transfer cancelled. AED '+Number(data.released_amount||amount).toFixed(2)+' released to the customer wallet.':'Transfer cancelled. No wallet hold was found to release; reconcile the wallet ledger.');
  await load();setBusy(false);
 };
 const startPayout=async()=>{
  if(!selected||!isCleared){setMessage('A saved cleared review is required before payout processing.');return;}
  if(!window.confirm('Confirm that the manual payout is now being processed?'))return;
  setBusy(true);
  const {error}=await supabase.rpc('admin_process_remittance_transfer',{p_transfer_id:selected.id,p_status:'processing',p_admin_notes:'Manual beneficiary payout processing started.'});
  setMessage(error?error.message:'Transfer moved to manual payout processing.');await load();setBusy(false);
 };
 const confirmPaid=async()=>{
  if(!selected||!isCleared||selected.status!=='processing'){setMessage('Only a compliance-cleared transfer in processing can be confirmed as paid.');return;}
  if(payout.payout_reference.trim().length<4||payout.evidence_note.trim().length<10){setMessage('Enter a payout reference (at least 4 characters) and delivery evidence (at least 10 characters).');return;}
  if(!window.confirm('Confirm the beneficiary has actually received the funds and the proof is accurate?'))return;
  setBusy(true);
  const {error}=await supabase.rpc('admin_confirm_manual_payout',{p_transfer_id:selected.id,p_payout_channel:payout.payout_channel,p_payout_reference:payout.payout_reference.trim(),p_evidence_note:payout.evidence_note.trim()});
  setMessage(error?error.message:'Payout recorded and transfer marked paid.');await load();setBusy(false);
 };
 const visible=useMemo(()=>rows.filter(r=>{
  const q=search.toLowerCase(),p=profiles[r.user_id]||{},b=beneficiaries[r.beneficiary_id]||{};
  const matches=!q||[r.reference,p.full_name,p.phone,p.email,b.full_name,r.receive_currency].some(x=>String(x||'').toLowerCase().includes(q));
  return matches&&(filter==='all'||(filter==='open'&&!['paid','rejected','cancelled','refunded'].includes(r.status))||r.status===filter);
 }),[rows,search,filter,profiles,beneficiaries]);
 const counts={open:rows.filter(r=>!['paid','rejected','cancelled','refunded'].includes(r.status)).length,processing:rows.filter(r=>r.status==='processing').length,paid:rows.filter(r=>r.status==='paid').length,rejected:rows.filter(r=>r.status==='rejected').length};
 return <div className="dx-admin">
  <aside className="dx-side"><div className="dx-logo"><span>DX</span><b>DUBAI EXCHANGE<small>OPERATIONS PORTAL</small></b></div><div className="dx-side-caption">WORKSPACE</div>{[{id:"transfers",label:"Transfers",icon:ClipboardList},{id:"deposits",label:"Customer deposits",icon:Wallet},{id:"kyc",label:"KYC verification",icon:ShieldCheck},{id:"rates",label:"Automated FX rates",icon:TrendingUp},{id:"emergency",label:"Emergency AED buy orders",icon:Wallet}].map(item=><button key={item.id} type="button" onClick={()=>{setActiveSection(item.id);setSelected(null);}} className="dx-side-item" style={{width:"100%",border:0,background:activeSection===item.id?"rgba(255,255,255,.13)":"transparent",color:"inherit",display:"flex",alignItems:"center",gap:10,textAlign:"left",cursor:"pointer"}}><item.icon size={18}/>{item.label}</button>)}<div className="dx-side-foot"><ShieldCheck/> Restricted administrator access</div></aside>
  <main className="dx-main"><header className="dx-top"><div><div className="dx-crumb">ADMINISTRATION / {activeSection.toUpperCase()}</div><h1>{{transfers:"Transfer operations",deposits:"Customer deposits",kyc:"KYC verification",rates:"Payout exchange rates",emergency:"Emergency AED service"}[activeSection]}</h1></div><div className="dx-top-actions"><span>{user.email}</span><button onClick={load}><RefreshCw size={16}/> Refresh</button><button onClick={onBack}><ArrowLeft size={16}/> Portal</button><button onClick={onSignOut}><LogOut size={16}/> Sign out</button></div></header>
  <section className="dx-admin-profile" aria-label="Administrator profile">
   <div className="dx-admin-avatar">{(user.email||'A').slice(0,1).toUpperCase()}</div>
   <div className="dx-admin-profile-copy"><small>ADMINISTRATOR PROFILE · RESTRICTED ACCESS</small><b>{user.email}</b><span>Authorised administrator · Operational permissions</span></div>
   <div className="dx-admin-profile-badge"><ShieldCheck size={15}/> ADMIN</div>
   <div className="dx-admin-profile-scope"><b>ADMIN FUNCTIONS</b><span>Review transfers and deposits · Verify KYC · Manage payout rates · Record payout references</span></div>
  </section>
  <section className="dx-stats"><div><small>Open transfers</small><b>{counts.open}</b></div><div><small>Manual payout processing</small><b>{counts.processing}</b></div><div><small>Paid</small><b>{counts.paid}</b></div><div><small>Rejected</small><b>{counts.rejected}</b></div></section>
  {message&&<div className="dx-message" role="status">{message}</div>}
  {activeSection==='emergency'&&<EmergencyAedAdmin user={user}/>}
  {activeSection==='rates'&&<section className="dx-fx-panel">
   <div className="dx-fx-heading"><div><div className="dx-crumb">FREE HOURLY REFERENCE FEED · CUSTOMER PRICES</div><h2><TrendingUp size={18}/> Automated reference rates</h2><p>Rates are fetched hourly from the free ExchangeRate.fun reference feed and shared with the website, mobile app and new transfer quotes. Admins do not manually edit these reference prices.</p></div><span>{fxRates.filter(x=>x.is_active).length} active</span></div>
   <div className="dx-fx-list">{payoutCurrencies.map(([country,code])=>{const row=fxRates.find(x=>x.to_currency===code&&x.is_active);return <div key={code} className="dx-fx-rate-row"><span>{country} · {code}</span><b>{row?Number(row.rate).toLocaleString('en-US',{maximumSignificantDigits:10}):'Unavailable'}</b><small>{row?.provider_updated_at?'Provider updated '+date(row.provider_updated_at):row?.fetched_at?'Fetched '+date(row.fetched_at):'Waiting for automated refresh'}</small></div>})}</div>
   <small className="dx-hint">These are mid-market reference prices, not guaranteed Remitly payout quotes. The actual payout is completed manually by Dubai Exchange operations. The provider timestamp shows when its underlying data was last updated.</small>
  </section>}
  {activeSection==='deposits'&&<section className="dx-queue dx-deposit-queue" style={{marginBottom:22}}>
   <div className="dx-queue-head"><div><h2>Customer deposits</h2><p>Pending wallet top-ups submitted from the mobile app.</p></div><span>{fundRequests.filter(x=>['pending','under_review'].includes(x.status)).length} awaiting review</span></div>
   {!fundRequests.length?<div className="dx-empty">No deposit requests found.</div>:fundRequests.map(r=><div key={r.id} className="dx-row" style={{alignItems:'center'}}>
    <div><b>{r.reference_code}</b><small>{fundProfiles[r.user_id]?.full_name||fundProfiles[r.user_id]?.email||r.user_id}</small><small>{String(r.funding_method||'').replaceAll('_',' ')} · {date(r.created_at)}</small><small>Reference: {r.reference_note||'Not supplied'} · Proof: {r.proof_path?'Uploaded':'Not attached'}</small>{fundProofUrls[r.id]&&<a href={fundProofUrls[r.id]} target="_blank" rel="noreferrer">View payment receipt</a>}</div>
    <div className="dx-row-right"><b>{money(r.amount)}</b><span className={'dx-status '+r.status}>{statusLabel(r.status)}</span>
    {['pending','under_review'].includes(r.status)&&<div style={{display:'flex',gap:6,flexWrap:'wrap',justifyContent:'flex-end'}}>
     {r.status==='pending'&&<button disabled={busy} onClick={()=>reviewFundRequest(r,'under_review')}>Review</button>}
     <button disabled={busy} onClick={()=>reviewFundRequest(r,'accepted')}>Verify & credit</button>
     <button className="danger" disabled={busy} onClick={()=>reviewFundRequest(r,'rejected')}>Reject</button>
    </div>}</div>
   </div>)}
   <small className="dx-hint">Only approve after independently confirming the payment. Approval credits the verified amount once through the protected database function.</small>
  </section>}
  {activeSection==='kyc'&&<section className="dx-queue">
   <div className="dx-queue-head"><div><h2>KYC submissions</h2><p>Review customer identity submissions and record a decision.</p></div><span>{kycRows.filter(x=>["pending","under_review"].includes(x.status)).length} awaiting review</span></div>
   {!kycRows.length?<div className="dx-empty">No KYC submissions found.</div>:kycRows.map(row=><article key={row.id} className="dx-row" style={{display:"block",padding:18}}>
    <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><div><b>{row.full_name||"Unnamed customer"}</b><small>{row.nationality||"Nationality not supplied"} · {row.id_type||"ID type not supplied"} · Submitted {date(row.submitted_at)}</small></div><span className={"dx-status "+row.status}>{statusLabel(row.status)}</span></div>
    <div className="dx-info-grid" style={{marginTop:12}}><div><small>Date of birth</small><b>{row.date_of_birth||"—"}</b></div><div><small>ID number</small><b>{row.id_number||"—"}</b></div><div><small>Mobile</small><b>{[row.mobile_country_code,row.mobile_number].filter(Boolean).join(" ")||"—"}</b></div><div><small>Emirates ID expiry</small><b>{row.emirates_id_expiry_date||"—"}</b></div><div><small>Employer</small><b>{row.employer_name||"—"}</b></div><div><small>Monthly salary</small><b>{row.monthly_salary?money(row.monthly_salary):"—"}</b></div><div><small>Monthly remittance</small><b>{row.monthly_remittance_amount||"—"}</b></div><div><small>Identity document</small>{kycDocumentUrls[row.id]?<a href={kycDocumentUrls[row.id]} target="_blank" rel="noreferrer">Open secure document</a>:<b>Not available</b>}</div></div>
    <label className="dx-full-label" style={{display:"block",marginTop:12}}>Review notes<textarea rows="2" value={kycNotes[row.id]??row.review_notes??""} onChange={e=>setKycNotes(v=>({...v,[row.id]:e.target.value}))} placeholder="Record checks performed or reason for rejection."/></label>
    <div className="dx-actions" style={{marginTop:10}}><button disabled={busy} onClick={()=>updateKycDecision(row,"under_review")}>Mark under review</button><button disabled={busy} onClick={()=>updateKycDecision(row,"approved")}>Approve KYC</button><button className="danger" disabled={busy} onClick={()=>updateKycDecision(row,"rejected")}>Reject KYC</button></div>
   </article>)}
  </section>}
  {activeSection==='transfers'&&<section className="dx-layout"><div className="dx-queue"><div className="dx-queue-head"><div><h2>Transfer queue</h2><p>Search by reference, customer or beneficiary.</p></div><span>{visible.length} records</span></div><div className="dx-filters"><div className="dx-search"><Search size={16}/><input placeholder="Search transfers…" value={search} onChange={e=>setSearch(e.target.value)}/></div><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All statuses</option><option value="open">Open transfers</option><option value="pending">Pending</option><option value="under_review">Under review</option><option value="processing">Processing</option><option value="paid">Paid</option><option value="rejected">Rejected</option></select></div>
  {visible.map(r=>{const p=profiles[r.user_id]||{},b=beneficiaries[r.beneficiary_id]||{};return <button key={r.id} className={'dx-row '+(selected?.id===r.id?'selected':'')} onClick={()=>choose(r)}><div><b>{r.reference}</b><small>{p.full_name||p.email||r.user_id}</small><small>Beneficiary: {b.full_name||'Details unavailable'}</small></div><div className="dx-row-right"><b>{money(r.total_debit??(Number(r.send_amount)+Number(r.fee)))}</b><span className={'dx-status '+r.status}>{statusLabel(r.status)}</span></div></button>})}
  {!visible.length&&<div className="dx-empty">No transfers match this filter.</div>}</div>
  <div className="dx-detail">{!selected?<div className="dx-empty dx-empty-large"><ClipboardList size={34}/><h3>Select a transfer</h3><p>Customer, beneficiary, compliance and payout details will appear here.</p></div>:<><div className="dx-detail-head"><div><div className="dx-crumb">TRANSFER REFERENCE</div><h2>{selected.reference}</h2></div><span className={'dx-status '+selected.status}>{statusLabel(selected.status)}</span></div>
  <div className="dx-amount"><small>CUSTOMER SENDS</small><b>{money(selected.send_amount)}</b><span>Recipient gets {Number(selected.receive_amount).toLocaleString()} {selected.receive_currency}</span></div>
  <div className="dx-info-grid"><div><small>Customer</small><b>{profiles[selected.user_id]?.full_name||'—'}</b><span>{profiles[selected.user_id]?.phone||profiles[selected.user_id]?.email||selected.user_id}</span></div><div><small>Beneficiary</small><b>{beneficiaries[selected.beneficiary_id]?.full_name||'—'}</b><span>{beneficiaries[selected.beneficiary_id]?.country||''}</span></div><div><small>Bank / method</small><b>{beneficiaries[selected.beneficiary_id]?.bank_name||'—'}</b><span>{beneficiaries[selected.beneficiary_id]?.payout_method||''}</span></div><div><small>Account / wallet</small><b>{beneficiaries[selected.beneficiary_id]?.account_or_wallet||'—'}</b><button className="dx-copy" onClick={()=>navigator.clipboard?.writeText(beneficiaries[selected.beneficiary_id]?.account_or_wallet||'')}><Copy size={13}/> Copy</button></div><div><small>Exchange rate</small><b>1 AED = {selected.exchange_rate} {selected.receive_currency}</b></div><div><small>Total fee (incl. VAT)</small><b>{money(selected.fee)}</b><span>Service fee {money(selected.service_fee)} + VAT {money(selected.vat_amount)}</span></div><div><small>Total debit</small><b>{money(selected.total_debit)}</b></div><div><small>Wallet available</small><b>{money(wallets[selected.user_id]?.balance)}</b></div><div><small>Submitted</small><b>{date(selected.created_at)}</b></div><div><small>KYC</small><b>{kyc[selected.user_id]?.status||'Not found'}</b></div></div>
  <div className="dx-section"><h3>Stage 2 · Amount and beneficiary check</h3><p>Confirm the AED debit, beneficiary bank/account details and exact local-currency payout amount before authorising settlement.</p><div className="dx-amount dx-local-amount"><small>EXACT BENEFICIARY PAYOUT</small><b>{Number(selected.receive_amount||0).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})} {selected.receive_currency}</b><span>Calculated at 1 AED = {selected.exchange_rate} {selected.receive_currency}. Pay this exact amount; do not substitute an estimate.</span></div><div className="dx-note">Transfer notes: {selected.notes||'No notes recorded.'}</div>{['pending','under_review','processing'].includes(selected.status)&&<button className="danger" disabled={busy} onClick={cancelAndRefund}>Cancel transfer & refund wallet hold</button>}</div>
  <div className="dx-section"><h3>Stage 3 · Verification review</h3><p>Save the findings and decision. A cleared decision requires every verification and screening condition below.</p>
   {['identity_verified','beneficiary_details_verified','source_of_funds_verified','transfer_purpose_verified'].map((key,i)=><label className="dx-check" key={key}><input type="checkbox" checked={review[key]} onChange={e=>setReview({...review,[key]:e.target.checked})}/>{['Customer identity verified','Beneficiary details verified','Source of funds verified','Transfer purpose verified'][i]}</label>)}
   <div className="dx-form-grid">{[['sanctions_result','Sanctions screening'],['pep_result','PEP screening'],['adverse_media_result','Adverse media']].map(([key,label])=><label key={key}>{label}<select value={review[key]} onChange={e=>setReview({...review,[key]:e.target.value})}><option value="not_checked">Not checked</option><option value="clear">Clear</option><option value="potential_match">Potential match</option><option value="confirmed_match">Confirmed match</option><option value="unable_to_check">Unable to check</option></select></label>)}<label>Risk rating<select value={review.risk_rating} onChange={e=>setReview({...review,risk_rating:e.target.value})}><option value="unassessed">Unassessed</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label></div>
   <label className="dx-full-label">Review notes<textarea rows="3" value={review.review_notes} onChange={e=>setReview({...review,review_notes:e.target.value})} placeholder="Record the actual checks performed and findings (minimum 10 characters)."/></label>
   <div className="dx-actions"><button disabled={busy} onClick={()=>saveReview('cleared')}><CheckCircle2 size={16}/> Save & clear</button><button className="danger" disabled={busy} onClick={()=>saveReview('rejected')}><AlertTriangle size={16}/> Reject transfer</button></div>
   {!canClear&&<small className="dx-hint">Clearance unavailable until all checks pass, risk is Low/Medium and notes are complete.</small>}
  </div>
  <div className="dx-section"><h3>Stage 4 · Manual payout processing</h3><p>After a saved cleared review, the administrator makes the payout manually outside this portal.</p><button disabled={busy||!isCleared||selected.status==='processing'||selected.status==='paid'||selected.status==='rejected'} onClick={startPayout}>Start manual payout processing</button>{!isCleared&&<small className="dx-hint">Requires saved verification clearance.</small>}</div>
  <div className="dx-section"><h3>Stage 5 · Settle exact local amount and record UTR</h3><p>Pay the exact local-currency amount shown above to the beneficiary bank account, then enter the actual UTR/reference. Recording a UTR does not itself send the money.</p><div className="dx-form-grid"><label>Payout channel<select value={payout.payout_channel} onChange={e=>setPayout({...payout,payout_channel:e.target.value})}><option value="bank_transfer">Bank transfer</option><option value="cash_payout">Cash payout</option><option value="wallet_payout">Wallet payout</option><option value="other_manual">Other manual</option></select></label><label>UTR / bank reference<input value={payout.payout_reference} onChange={e=>setPayout({...payout,payout_reference:e.target.value})} placeholder="Enter bank UTR / payout reference"/></label></div><label className="dx-full-label">Delivery evidence<textarea rows="3" value={payout.evidence_note} onChange={e=>setPayout({...payout,evidence_note:e.target.value})} placeholder="Record how delivery was verified and proof details (minimum 10 characters)."/></label><button disabled={busy||!isCleared||selected.status!=='processing'||payout.payout_reference.trim().length<4||payout.evidence_note.trim().length<10} onClick={confirmPaid}>Verify delivery & mark paid</button>{payouts[selected.id]&&<div className="dx-note">Payout recorded: {payouts[selected.id].payout_reference} · {payouts[selected.id].payout_channel} · {date(payouts[selected.id].confirmed_at)}</div>}</div>
  <div className="dx-section"><h3>Stage 6 · Customer confirmation</h3><p>Paid status is visible in the customer's transfer history. A separate email/SMS notification integration is not configured in this build.</p></div>
  </>}</div></section>}
  <footer className="dx-footer">Dubai Exchange · Restricted administrator workspace · All actions are recorded against the signed-in administrator.</footer>
  </main></div>
}
