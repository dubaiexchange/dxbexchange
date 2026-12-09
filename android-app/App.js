import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Linking, Modal, KeyboardAvoidingView, Platform, Pressable, RefreshControl, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
import { supabase } from './src/lib/supabase';

const GOLD = '#D7B56D';
const NAVY = '#101A18';
const MUTED = '#77827D';
const CURRENCIES = [
  { country:'India', code:'INR', flag:'🇮🇳' },
  { country:'Pakistan', code:'PKR', flag:'🇵🇰' },
  { country:'Philippines', code:'PHP', flag:'🇵🇭' },
  { country:'Bangladesh', code:'BDT', flag:'🇧🇩' },
  { country:'Nepal', code:'NPR', flag:'🇳🇵' },
  { country:'Sri Lanka', code:'LKR', flag:'🇱🇰' },
  { country:'Egypt', code:'EGP', flag:'🇪🇬' },
  { country:'Indonesia', code:'IDR', flag:'🇮🇩' },
  { country:'Thailand', code:'THB', flag:'🇹🇭' },
  { country:'Vietnam', code:'VND', flag:'🇻🇳' },
  { country:'Uganda', code:'UGX', flag:'🇺🇬' },
  { country:'Ghana', code:'GHS', flag:'🇬🇭' },
  { country:'Kenya', code:'KES', flag:'🇰🇪' },
  { country:'Morocco', code:'MAD', flag:'🇲🇦' },
];

function Button({ title, onPress, secondary=false, disabled=false }) {
  return <Pressable disabled={disabled} onPress={onPress} style={[styles.button, secondary && styles.buttonSecondary, disabled && {opacity:.45}]}><Text style={[styles.buttonText, secondary && {color:NAVY}]}>{title}</Text></Pressable>;
}
function Field({ label, value, onChangeText, placeholder, keyboardType='default', secureTextEntry=false, multiline=false }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput value={value} onChangeText={onChangeText} placeholder={placeholder || label} placeholderTextColor="#9AA39F" keyboardType={keyboardType} secureTextEntry={secureTextEntry} multiline={multiline} style={[styles.input,multiline && {height:90,textAlignVertical:'top'}]}/></View>;
}
function Card({ children, style }) { return <View style={[styles.card,style]}>{children}</View>; }
function Heading({ eyebrow, title, subtitle }) { return <View style={{marginBottom:18}}>{eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}<Text style={styles.heading}>{title}</Text>{subtitle ? <Text style={styles.subheading}>{subtitle}</Text> : null}</View>; }
function Money({ value }) { return <Text style={styles.money}>AED {Number(value || 0).toLocaleString('en-AE',{minimumFractionDigits:2,maximumFractionDigits:2})}</Text>; }

export default function App() {
  const [session,setSession] = useState(null);
  const [authMode,setAuthMode] = useState('login');
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [authBusy,setAuthBusy] = useState(false);
  const [tab,setTab] = useState('Home');
  const [loading,setLoading] = useState(false);
  const [refreshing,setRefreshing] = useState(false);
  const [message,setMessage] = useState('');
  const [profile,setProfile] = useState(null);
  const [wallet,setWallet] = useState(null);
  const [kyc,setKyc] = useState(null);
  const [beneficiaries,setBeneficiaries] = useState([]);
  const [transfers,setTransfers] = useState([]);
  const [walletHistory,setWalletHistory] = useState([]);
  const [fundRequests,setFundRequests] = useState([]);
  const [isAdmin,setIsAdmin] = useState(false);
  const [adminFunds,setAdminFunds] = useState([]);
  const [adminTransfers,setAdminTransfers] = useState([]);
  const [payoutRefs,setPayoutRefs] = useState({});
  const [payoutEvidence,setPayoutEvidence] = useState({});
  const [payoutChannels,setPayoutChannels] = useState({});
  const [rates,setRates] = useState([]);
  const [tickerRates,setTickerRates] = useState({});
  const [tickerUpdatedAt,setTickerUpdatedAt] = useState(null);
  const tickerAnim = useRef(new Animated.Value(0)).current;
  const [selectedCountry,setSelectedCountry] = useState('India');
  const [selectedBeneficiary,setSelectedBeneficiary] = useState('');
  const [selectedTransfer,setSelectedTransfer] = useState(null);
  const [sendAmount,setSendAmount] = useState('200');
  const [fundAmount,setFundAmount] = useState('');
  const [fundMethod,setFundMethod] = useState('bank_transfer');
  const [fundReference,setFundReference] = useState('');
  const [kycName,setKycName] = useState('');
  const [kycDob,setKycDob] = useState('');
  const [kycNationality,setKycNationality] = useState('');
  const [kycId,setKycId] = useState('');
  const [kycAddress,setKycAddress] = useState('');
  const [kycDocument,setKycDocument] = useState(null);
  const [beneName,setBeneName] = useState('');
  const [beneAccount,setBeneAccount] = useState('');
  const [beneBank,setBeneBank] = useState('');

  const loadData = useCallback(async () => {
    if (!supabase || !session?.user) return;
    setLoading(true);
    try {
      const uid = session.user.id;
      const [p,w,k,b,t,wh,f,r,admin] = await Promise.all([
        supabase.from('profiles').select('*').eq('id',uid).maybeSingle(),
        supabase.from('wallet_accounts').select('*').eq('user_id',uid).maybeSingle(),
        supabase.from('kyc_submissions').select('*').eq('user_id',uid).maybeSingle(),
        supabase.from('beneficiaries').select('*').eq('user_id',uid).order('created_at',{ascending:false}),
        supabase.from('remittance_transfers').select('*').eq('user_id',uid).order('created_at',{ascending:false}).limit(30),
        supabase.from('wallet_transactions').select('*').eq('user_id',uid).order('created_at',{ascending:false}).limit(30),
        supabase.from('fund_requests').select('*').eq('user_id',uid).order('created_at',{ascending:false}).limit(20),
        supabase.from('fx_rates').select('*').eq('from_currency','AED').eq('is_active',true).order('to_currency'),
        supabase.from('admin_users').select('user_id').eq('user_id',uid).maybeSingle()
      ]);
      const error = [p,w,k,b,t,wh,f,r].find(x=>x.error);
      if (error) setMessage(error.error.message);
      setProfile(p.data || null); setWallet(w.data || null); setKyc(k.data || null);
      setBeneficiaries(b.data || []); setTransfers(t.data || []); setWalletHistory(wh.data || []);
      setFundRequests(f.data || []); setRates(r.data || []); setIsAdmin(Boolean(admin.data));
      if (p.data?.full_name) setKycName(p.data.full_name);
    } catch(e) { setMessage(e.message || 'Unable to refresh account data.'); }
    finally { setLoading(false); setRefreshing(false); }
  },[session]);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({data})=>setSession(data.session));
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event,next)=>setSession(next));
    return () => subscription.unsubscribe();
  },[]);
  useEffect(() => { if (session) loadData(); },[session,loadData]);

  useEffect(() => {
    let active = true;
    const loadTickerRates = async () => {
      try {
        const response = await fetch('https://api.exchangerate.dev/v1/latest/AED');
        if (!response.ok) throw new Error('Rate provider unavailable');
        const payload = await response.json();
        const values = payload.rates || payload.data?.rates || {};
        const supported = ['INR','PKR','NPR','BDT','EGP','PHP','LKR','IDR','THB','VND','UGX','GHS','KES','MAD'];
        const next = Object.fromEntries(supported.filter(code => Number(values[code]) > 0).map(code => [code,Number(values[code])]));
        if (active) { setTickerRates(next); setTickerUpdatedAt(new Date()); }
      } catch (e) { if (active) setMessage('Live exchange rates are temporarily unavailable.'); }
    };
    loadTickerRates();
    const timer = setInterval(loadTickerRates, 15 * 60 * 1000);
    return () => { active = false; clearInterval(timer); };
  },[]);

  useEffect(() => {
    tickerAnim.setValue(0);
    const loop = Animated.loop(Animated.timing(tickerAnim,{toValue:1,duration:42000,useNativeDriver:true}));
    loop.start();
    return () => loop.stop();
  },[tickerAnim]);

  const loadAdminFunds = async () => {
    if (!isAdmin) return;
    const {data,error} = await supabase.from('fund_requests').select('*').order('created_at',{ascending:false}).limit(100);
    if (error) { setMessage('Admin deposits: '+error.message); return; }
    setAdminFunds(data||[]);
  };
  useEffect(()=>{ if(isAdmin) { loadAdminFunds(); loadAdminTransfers(); } },[isAdmin]);
  const loadAdminTransfers = async () => {
    if (!isAdmin) return;
    const {data,error}=await supabase.from('remittance_transfers').select('*').order('created_at',{ascending:false}).limit(100);
    if(error){setMessage('Admin transfers: '+error.message);return;}
    setAdminTransfers(data||[]);
  };
  const updateAdminTransfer = async (item,status) => {
    Alert.alert('Update transfer',`Change ${item.reference} to ${status.replaceAll('_',' ')}?`,[{text:'Cancel',style:'cancel'},{text:'Confirm',onPress:async()=>{
      const {error}=await supabase.rpc('admin_process_remittance_transfer',{p_transfer_id:item.id,p_status:status,p_admin_notes:'Updated from authorised admin mobile mode.'});
      if(error){Alert.alert('Update failed',error.message);return;} await loadAdminTransfers();
    }}]);
  };
  const confirmAdminPayout = async item => {
    const reference=(payoutRefs[item.id]||'').trim(); const evidence=(payoutEvidence[item.id]||'').trim();
    if(reference.length<4||evidence.length<5){Alert.alert('Payout evidence required','Enter the actual bank/payout reference and evidence note after sending funds through your authorised payout channel.');return;}
    Alert.alert('Confirm beneficiary payout',`Confirm that ${Number(item.receive_amount).toLocaleString()} ${item.receive_currency} was actually delivered to the beneficiary?`,[{text:'Cancel',style:'cancel'},{text:'Confirm paid',onPress:async()=>{
      const {error}=await supabase.rpc('admin_confirm_manual_payout',{p_transfer_id:item.id,p_payout_channel:payoutChannels[item.id]||'bank_transfer',p_payout_reference:reference,p_evidence_note:evidence});
      if(error){Alert.alert('Payout confirmation failed',error.message);return;} Alert.alert('Recorded','Manual payout confirmation recorded.'); await loadAdminTransfers();
    }}]);
  };
  const reviewFund = async (request,status) => {
    if (!isAdmin) return;
    if (status==='accepted') { Alert.alert('Verify payment','Only approve after independently confirming the customer payment.',[{text:'Cancel',style:'cancel'},{text:'Confirm & credit',onPress:async()=>{ await processFundReview(request,status); }}]); return; }
    if (status==='rejected') { Alert.alert('Reject deposit','Reject this deposit request?', [{text:'Cancel',style:'cancel'},{text:'Reject',style:'destructive',onPress:async()=>{ await processFundReview(request,status); }}]); return; }
    await processFundReview(request,status);
  };
  const processFundReview = async (request,status) => {
    setLoading(true);
    const {data,error}=await supabase.rpc('admin_process_fund_request',{p_request_id:request.id,p_status:status,p_verified_amount:status==='accepted'?Number(request.amount):null,p_admin_notes:status==='accepted'?'Payment verified by administrator.':status==='rejected'?'Deposit rejected by administrator.':'Moved to review.'});
    setLoading(false);
    if(error){Alert.alert('Review failed',error.message);return;}
    Alert.alert('Updated',status==='accepted'?'Deposit approved and wallet credited.':status==='rejected'?'Deposit rejected.':'Deposit moved to review.');
    await loadAdminFunds(); await loadData();
  };

  const authenticate = async () => {
    if (!supabase) { Alert.alert('Setup required','Add your Supabase URL and publishable key to the app environment.'); return; }
    if (!email.trim() || password.length < 6) { Alert.alert('Check details','Enter a valid email and a password with at least 6 characters.'); return; }
    setAuthBusy(true);
    const result = authMode === 'login'
      ? await supabase.auth.signInWithPassword({email:email.trim(),password})
      : await supabase.auth.signUp({email:email.trim(),password});
    setAuthBusy(false);
    if (result.error) Alert.alert('Account error',result.error.message);
    else if (authMode === 'register' && !result.data.session) Alert.alert('Verify your email','Your account has been created. Confirm your email, then log in.');
  };

  const uploadKyc = async () => {
    if (!kycDocument) { Alert.alert('Document required','Choose your Emirates ID or passport file.'); return; }
    if (!session?.user?.id) { Alert.alert('Login required','Please log in again before uploading your document.'); return; }
    setAuthBusy(true);
    try {
      const fileName = kycDocument.name || 'identity-document';
      const ext = fileName.includes('.') ? fileName.split('.').pop().toLowerCase() : 'jpg';
      const mimeType = kycDocument.mimeType || (ext === 'pdf' ? 'application/pdf' : ext === 'png' ? 'image/png' : 'image/jpeg');
      if (!['image/jpeg','image/png','application/pdf'].includes(mimeType)) {
        Alert.alert('Unsupported document','Please upload a JPG, PNG or PDF document.');
        return;
      }
      const localFile = new File(kycDocument.uri);
      const bytes = await localFile.bytes();
      if (!bytes || bytes.byteLength === 0) throw new Error('The selected document is empty or cannot be read.');
      if (bytes.byteLength > 10 * 1024 * 1024) throw new Error('The document must be smaller than 10 MB.');
      const body = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      const path = session.user.id + '/' + Date.now() + '.' + ext;
      const { error: uploadError } = await supabase.storage.from('customer-kyc').upload(path, body, {
        contentType: mimeType,
        upsert: false,
        cacheControl: '3600'
      });
      if (uploadError) throw uploadError;
      const { error } = await supabase.from('kyc_submissions').insert({
        user_id:session.user.id,full_name:kycName,date_of_birth:kycDob,nationality:kycNationality,
        residential_address:kycAddress,id_type:'emirates_id',id_number:kycId,document_path:path,status:'pending'
      });
      if (error) {
        await supabase.storage.from('customer-kyc').remove([path]);
        throw error;
      }
      Alert.alert('Submitted','Your KYC document was uploaded successfully and is waiting for administrator review.');
      setKycDocument(null);
      await loadData();
    } catch (error) {
      Alert.alert('KYC upload failed', error?.message || 'The document could not be uploaded. Check your connection and try again.');
    } finally {
      setAuthBusy(false);
    }
  };

  const addBeneficiary = async () => {
    const country = selectedCountry;
    if (!beneName.trim() || !beneAccount.trim()) { Alert.alert('Missing details','Enter the beneficiary name and account or wallet number.'); return; }
    const {error} = await supabase.from('beneficiaries').insert({
      user_id:session.user.id,full_name:beneName.trim(),country,payout_method:'bank_transfer',
      account_or_wallet:beneAccount.trim(),bank_name:beneBank.trim() || null
    });
    if (error) Alert.alert('Could not save beneficiary',error.message);
    else { setBeneName('');setBeneAccount('');setBeneBank('');Alert.alert('Saved','Beneficiary added.');loadData(); }
  };

  const rate = rates.find(x=>x.to_currency === (CURRENCIES.find(c=>c.country===selectedCountry)?.code));
  const amountNum = Math.max(0,Number(sendAmount)||0);
  const fee = amountNum >= 200 && amountNum < 800 ? 10 : 0;
  const promoEligible = amountNum >= 800 && amountNum <= 5000 && ['INR','PKR'].includes(rate?.to_currency);
  const effectiveRate = rate ? Number(rate.rate) + (promoEligible ? 1 : 0) : 0;
  const receive = rate ? amountNum * effectiveRate : 0;

  const submitTransfer = async () => {
    if (kyc?.status !== 'approved') { Alert.alert('KYC required','Your identity verification must be approved before creating a transfer.'); return; }
    if (!selectedBeneficiary) { Alert.alert('Choose beneficiary','Select a saved beneficiary first.'); return; }
    if (amountNum < 200 || amountNum > 5000) { Alert.alert('Transfer limit','Transfers must be between AED 200 and AED 5,000.'); return; }
    if (!rate) { Alert.alert('Rate unavailable','There is no active approved rate for this currency. Please contact support.'); return; }
    const bene = beneficiaries.find(x=>x.id===selectedBeneficiary);
    if (!bene || bene.country !== selectedCountry) { Alert.alert('Beneficiary mismatch','Select a beneficiary in the selected destination country.'); return; }
    const {data,error} = await supabase.from('remittance_transfers').insert({
      user_id:session.user.id,beneficiary_id:bene.id,send_amount:amountNum,send_currency:'AED',
      receive_amount:receive,receive_currency:rate.to_currency,exchange_rate:effectiveRate,
      fee,service_fee:fee > 0 ? 9.52 : 0,vat_amount:fee > 0 ? 0.48 : 0,total_debit:amountNum+fee,
      status:'pending',payment_method:'wallet'
    }).select('reference').single();
    if (error) Alert.alert('Transfer request failed',error.message);
    else { Alert.alert('Request submitted','Reference: '+data.reference+'\nYour request is pending administrator review. No funds have been deducted yet.');setTab('Activity');loadData(); }
  };

  const submitFunds = async () => {
    const n = Number(fundAmount);
    if (!Number.isFinite(n) || n < 200 || n > 5000) { Alert.alert('Deposit limit','Deposits must be between AED 200 and AED 5,000.'); return; }
    const {data,error} = await supabase.from('fund_requests').insert({
      user_id:session.user.id,amount:n,currency:'AED',funding_method:fundMethod,
      reference_note:fundReference.trim() || null
    }).select('reference_code').single();
    if (error) Alert.alert('Request failed',error.message);
    else { Alert.alert('Request submitted','Reference: '+data.reference_code+'\nYour funds will only be credited after administrator verification.');setFundAmount('');setFundReference('');loadData(); }
  };

  const chooseDocument = async () => {
    const result = await DocumentPicker.getDocumentAsync({type:['image/*','application/pdf'],copyToCacheDirectory:true});
    if (!result.canceled) setKycDocument(result.assets[0]);
  };

  const logout = async () => { await supabase.auth.signOut(); setTab('Home'); };

  if (!session) return <SafeAreaView style={styles.safe}><ExpoStatusBar style="light"/><KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={styles.authWrap}>
    <View style={styles.brandMark}><Text style={styles.brandText}>DX</Text></View>
    <Text style={styles.brandTitle}>DUBAI <Text style={{color:GOLD}}>EXCHANGE</Text></Text>
    <Text style={styles.authSub}>Move money with confidence.</Text>
    <Card style={{marginTop:30}}><Heading eyebrow="YOUR ACCOUNT" title={authMode==='login'?'Welcome back':'Create your account'} subtitle="Secure access to your remittance account."/>
      <Field label="Email address" value={email} onChangeText={setEmail} keyboardType="email-address"/>
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry/>
      <Button title={authBusy?'Please wait…':authMode==='login'?'Log in':'Create account'} onPress={authenticate} disabled={authBusy}/>
      <Pressable onPress={()=>setAuthMode(authMode==='login'?'register':'login')} style={{padding:15}}><Text style={styles.switchText}>{authMode==='login'?"New here? Create an account":"Already registered? Log in"}</Text></Pressable>
    </Card>
    <Text style={styles.authFoot}>Your security matters. Never share your password or one-time verification code.</Text>
  </KeyboardAvoidingView></SafeAreaView>;

  const tabs = ['Home','Send','Wallet','Activity','Profile',...(isAdmin?['Admin']:[])];
  return <SafeAreaView style={styles.safe}><ExpoStatusBar style="light"/>
    <View style={styles.topHeader}><View><Text style={styles.headerEyebrow}>DUBAI EXCHANGE</Text><Text style={styles.headerTitle}>{tab}</Text></View><View style={styles.headerAvatar}><Text style={{color:GOLD,fontWeight:'900'}}>{(profile?.full_name || session.user.email || 'D').slice(0,1).toUpperCase()}</Text></View></View>
    {message ? <Pressable onPress={()=>setMessage('')} style={styles.message}><Text style={styles.messageText}>{message}</Text></Pressable> : null}
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>{setRefreshing(true);loadData();}} tintColor={GOLD}/>}>
      {tab==='Admin' && isAdmin && <>
        <Heading eyebrow="ADMINISTRATION" title="Customer deposits" subtitle="Review wallet top-up requests submitted from customer accounts."/>
        <Heading eyebrow="REMITTANCE OPERATIONS" title="Transfer queue" subtitle="Review customer transfers and record verified manual payouts."/>
        <Button title="Refresh transfers" secondary onPress={loadAdminTransfers}/>
        {adminTransfers.length===0?<Empty text="No transfers found."/>:adminTransfers.map(item=><Card key={item.id}>
          <View style={styles.transferTop}><Text style={styles.rowTitle}>{item.reference}</Text><StatusPill status={item.status}/></View>
          <Text style={styles.rowSub}>{new Date(item.created_at).toLocaleString()} · Customer {item.user_id}</Text>
          <View style={styles.transferBottom}><Text style={styles.transferSend}>AED {Number(item.send_amount).toFixed(2)}</Text><Text style={styles.transferReceive}>{Number(item.receive_amount).toLocaleString()} {item.receive_currency}</Text></View>
          <Text style={styles.body}>Beneficiary ID: {item.beneficiary_id}</Text><Text style={styles.body}>Rate: 1 AED = {item.exchange_rate} {item.receive_currency} · Fee AED {Number(item.fee||0).toFixed(2)}</Text>
          {['pending','under_review'].includes(item.status)&&<Button title="Move to processing" onPress={()=>updateAdminTransfer(item,'processing')}/>}
          {['pending','under_review','processing'].includes(item.status)&&<>
            <Text style={styles.label}>PAYOUT CHANNEL</Text><View style={styles.countryGrid}>{[['bank_transfer','Bank transfer'],['cash_payout','Cash payout'],['wallet_payout','Wallet payout'],['other_manual','Other manual']].map(([v,l])=><Pressable key={v} onPress={()=>setPayoutChannels(p=>({...p,[item.id]:v}))} style={[styles.countryPill,(payoutChannels[item.id]||'bank_transfer')===v&&styles.countryPillActive]}><Text>{l}</Text></Pressable>)}</View>
            <Field label="Actual payout reference / UTR" value={payoutRefs[item.id]||''} onChangeText={v=>setPayoutRefs(p=>({...p,[item.id]:v}))}/>
            <Field label="Payout evidence note" value={payoutEvidence[item.id]||''} onChangeText={v=>setPayoutEvidence(p=>({...p,[item.id]:v}))} multiline/>
            <Button title="Confirm payout delivered" onPress={()=>confirmAdminPayout(item)}/>
            <Button title="Reject & release wallet hold" secondary onPress={()=>updateAdminTransfer(item,'rejected')}/>
            <Button title="Cancel & release wallet hold" secondary onPress={()=>updateAdminTransfer(item,'cancelled')}/>
          </>}
        </Card>)}
        <Button title="Refresh deposit requests" secondary onPress={loadAdminFunds}/>
        {adminFunds.length===0?<Empty text="No deposit requests found."/>:adminFunds.map(item=><Card key={item.id}>
          <View style={styles.transferTop}><Text style={styles.rowTitle}>{item.reference_code||item.id}</Text><StatusPill status={item.status}/></View>
          <Text style={styles.rowSub}>{String(item.funding_method||'').replaceAll('_',' ')} · {new Date(item.created_at).toLocaleString()}</Text>
          <View style={styles.transferBottom}><Text style={styles.transferSend}>AED {Number(item.amount).toFixed(2)}</Text><Text style={styles.rowSub}>{item.currency||'AED'}</Text></View>
          <Text style={styles.body}>Customer ID: {item.user_id}</Text>
          {item.reference_note?<Text style={styles.body}>Reference: {item.reference_note}</Text>:null}
          {['pending','under_review'].includes(item.status)&&<View style={{gap:4}}>
            {item.status==='pending'&&<Button title="Mark under review" secondary onPress={()=>reviewFund(item,'under_review')}/>}
            <Button title="Verify payment & credit wallet" onPress={()=>reviewFund(item,'accepted')}/>
            <Button title="Reject request" secondary onPress={()=>reviewFund(item,'rejected')}/>
          </View>}
        </Card>)}
        <Text style={styles.disclaimer}>Approval credits the wallet. Verify the actual payment independently before approving. Admin actions are restricted by the database function.</Text>
      </>}
      {tab==='Home' && <>
        <View style={styles.heroCard}><Text style={styles.eyebrow}>AVAILABLE WALLET BALANCE</Text><Text style={styles.heroBalance}>AED {Number(wallet?.balance || 0).toLocaleString('en-AE',{minimumFractionDigits:2,maximumFractionDigits:2})}</Text><Text style={styles.heroCaption}>Your AED wallet</Text><View style={styles.heroActions}><Pressable style={styles.heroAction} onPress={()=>setTab('Send')}><Text style={styles.heroActionText}>↗  Send money</Text></Pressable><Pressable style={styles.heroAction} onPress={()=>setTab('Wallet')}><Text style={styles.heroActionText}>＋  Add funds</Text></Pressable></View></View>
        <View style={{backgroundColor:'#1D2B27',borderColor:'#80683D',borderWidth:1,borderRadius:12,overflow:'hidden',paddingVertical:11,marginBottom:18}}><Animated.View style={{flexDirection:'row',width:1900,transform:[{translateX:tickerAnim.interpolate({inputRange:[0,1],outputRange:[360,-1500]})}]}}>{[0,1].map(copy=><View key={copy} style={{flexDirection:'row'}}>{['INR','PKR','NPR','BDT','EGP','PHP','LKR','IDR','THB','VND','UGX','GHS','KES','MAD'].map(code=><Text key={code} style={{color:'#F4E5C3',fontSize:12,fontWeight:'800',marginRight:22}}>{'AED → '+code+'  '+(tickerRates[code] ? tickerRates[code].toFixed(4) : 'Loading…')}</Text>)}</View>)}</Animated.View></View><Text style={{color:'#9DA9A2',fontSize:10,marginTop:-10,marginBottom:14}}>LIVE AED rates · {tickerUpdatedAt ? 'Updated '+tickerUpdatedAt.toLocaleTimeString() : 'Waiting for rate feed'}</Text><Heading eyebrow="YOUR ACCOUNT" title={'Hello, '+(profile?.full_name?.split(' ')[0] || 'there')} subtitle="Here is your account at a glance."/>
        <View style={styles.statRow}><Card style={styles.statCard}><Text style={styles.statLabel}>KYC STATUS</Text><Text style={styles.statValue}>{(kyc?.status || 'Not submitted').replace('_',' ')}</Text></Card><Card style={styles.statCard}><Text style={styles.statLabel}>BENEFICIARIES</Text><Text style={styles.statValue}>{beneficiaries.length}</Text></Card></View>
        <Heading eyebrow="RECENT ACTIVITY" title="Latest transfers"/>
        {transfers.slice(0,3).length ? transfers.slice(0,3).map(t=><TransferRow key={t.id} item={t} onPress={()=>setSelectedTransfer(t)}/>) : <Empty text="Your transfer history will appear here."/>}
        <Button title="View all activity" secondary onPress={()=>setTab('Activity')}/>
      </>}
      {tab==='Send' && <>
        <Card style={{backgroundColor:'#F7F1E5'}}><Text style={{color:'#916D31',fontWeight:'900'}}>SPECIAL TRANSFER OFFER</Text><Text style={{color:'#26352E',fontSize:13,marginTop:5}}>Get +₹1 per AED for India or +PKR 1 per AED for Pakistan on every transfer of AED 800–5,000.</Text></Card><Heading eyebrow="NEW REMITTANCE" title="Send money" subtitle="Choose a destination and a saved beneficiary."/>
        {kyc?.status!=='approved' ? <Card><Text style={styles.cardTitle}>Identity verification required</Text><Text style={styles.body}>Complete KYC and wait for approval before creating a transfer.</Text><Button title="Complete KYC" onPress={()=>setTab('Profile')}/></Card> : <>
          <Card><Text style={styles.label}>DESTINATION COUNTRY</Text><View style={styles.countryGrid}>{CURRENCIES.map(c=><Pressable key={c.code} onPress={()=>{setSelectedCountry(c.country);setSelectedBeneficiary('');}} style={[styles.countryPill,selectedCountry===c.country && styles.countryPillActive]}><Text>{c.flag} {c.country}</Text></Pressable>)}</View>
          <Text style={styles.label}>BENEFICIARY</Text>{beneficiaries.filter(b=>b.country===selectedCountry).map(b=><Pressable key={b.id} onPress={()=>setSelectedBeneficiary(b.id)} style={[styles.beneficiary,selectedBeneficiary===b.id && styles.beneficiaryActive]}><Text style={styles.beneName}>{b.full_name}</Text><Text style={styles.beneMeta}>{b.bank_name || b.account_or_wallet}</Text></Pressable>)}
          {!beneficiaries.some(b=>b.country===selectedCountry) ? <Text style={styles.body}>No saved beneficiary for {selectedCountry}. Add one in your Profile.</Text> : null}
          <Field label="YOU SEND (AED)" value={sendAmount} onChangeText={setSendAmount} keyboardType="decimal-pad"/>
          <View style={styles.summary}><Text style={styles.summaryLine}>Exchange rate <Text style={styles.summaryBold}>{rate ? '1 AED = '+Number(rate.rate).toLocaleString()+' '+rate.to_currency : 'Unavailable'}</Text></Text><Text style={styles.summaryLine}>Transfer fee <Text style={styles.summaryBold}>AED {fee.toFixed(2)}</Text></Text><Text style={styles.summaryLine}>Recipient gets <Text style={styles.summaryBold}>{receive.toLocaleString('en-AE',{maximumFractionDigits:2})} {rate?.to_currency || ''}</Text></Text><View style={styles.summaryDivider}/><Text style={styles.summaryTotal}>Total request: AED {(amountNum+fee).toFixed(2)}</Text></View>
          <Button title="Submit transfer request" onPress={submitTransfer}/>
          <Text style={styles.disclaimer}>Your transfer is submitted for administrator review. This does not deduct wallet funds. Final rate and payout are confirmed by operations.</Text></Card>
        </>}
        <Card><Text style={styles.cardTitle}>Need a recipient?</Text><Text style={styles.body}>You can add a beneficiary in your Profile once your KYC is approved.</Text><Button title="Manage beneficiaries" secondary onPress={()=>setTab('Profile')}/></Card>
      </>}
      {tab==='Wallet' && <>
        <Heading eyebrow="YOUR MONEY" title="Wallet & deposits" subtitle="Review your balance and submit a deposit for manual verification."/>
        <View style={styles.heroCard}><Text style={styles.eyebrow}>WALLET BALANCE</Text><Text style={styles.heroBalance}>AED {Number(wallet?.balance || 0).toLocaleString('en-AE',{minimumFractionDigits:2,maximumFractionDigits:2})}</Text><Text style={styles.heroCaption}>Available wallet balance</Text></View>
        <Card><Text style={styles.cardTitle}>Add funds request</Text><Field label="Amount (AED)" value={fundAmount} onChangeText={setFundAmount} keyboardType="decimal-pad"/><Text style={styles.label}>PAYMENT METHOD</Text><View style={styles.countryGrid}>{[['botim_pay','BOTIM PAY'],['enbd_cash','Emirates NBD Bank Cash Deposit'],['eib_cash','Emirates Islamic Bank Cash Deposit'],['adib_cash','ADIB Cash Deposit'],['adcb_cash','ADCB Cash Deposit'],['mbank_fab_cash','MBank Cash Deposit via FAB ATM'],['botim_p2p','BOTIM P2P'],['tabby_cash_p2p','TABBY CASH P2P']].map(([v,l])=><Pressable key={v} onPress={()=>setFundMethod(v)} style={[styles.countryPill,fundMethod===v && styles.countryPillActive]}><Text>{l}</Text></Pressable>)}</View><Field label="Payment reference (optional)" value={fundReference} onChangeText={setFundReference}/><Button title="Submit deposit request" onPress={submitFunds}/><Text style={styles.disclaimer}>Do not send money to an unverified account. Funds are not credited until an administrator checks your payment.</Text></Card>
        <Heading eyebrow="DEPOSIT TRACKING" title="Your deposit requests"/>{fundRequests.length ? fundRequests.map(f=><View key={f.id} style={styles.listRow}><View style={{flex:1}}><Text style={styles.rowTitle}>AED {Number(f.amount).toFixed(2)}</Text><Text style={styles.rowSub}>{f.reference_code} · {new Date(f.created_at).toLocaleDateString()}</Text></View><StatusPill status={f.status}/></View>) : <Empty text="No deposit requests yet."/>}
        <Heading eyebrow="WALLET LEDGER" title="Recent wallet history"/>{walletHistory.length ? walletHistory.map(x=><View key={x.id} style={styles.listRow}><View style={{flex:1}}><Text style={styles.rowTitle}>{x.description || x.transaction_type}</Text><Text style={styles.rowSub}>{x.reference_code || '—'} · {new Date(x.created_at).toLocaleDateString()}</Text></View><Text style={[styles.ledgerAmount,{color:x.transaction_type==='credit'?'#247A55':'#A94D42'}]}>{x.transaction_type==='credit'?'+':'−'} AED {Number(x.amount).toFixed(2)}</Text></View>) : <Empty text="Wallet entries will appear here."/>}
      </>}
      {tab==='Activity' && <>
        <Heading eyebrow="TRANSFER HISTORY" title="Your activity" subtitle="Follow your remittance requests and their current status."/>
        {transfers.length ? transfers.map(t=><TransferRow key={t.id} item={t} onPress={()=>setSelectedTransfer(t)}/>) : <Empty text="You have not created any transfers yet."/>}
      </>}
      {tab==='Profile' && <>
        <Heading eyebrow="PERSONAL DETAILS" title="Your profile" subtitle={session.user.email}/>
        <Card><Text style={styles.cardTitle}>Identity verification</Text>{kyc ? <><StatusPill status={kyc.status}/><Text style={styles.body}>Your KYC submission is {kyc.status.replace('_',' ')}.</Text>{kyc.review_notes ? <Text style={styles.body}>Admin note: {kyc.review_notes}</Text> : null}</> : <>
          <Field label="Full legal name" value={kycName} onChangeText={setKycName}/>
          <Field label="Date of birth (YYYY-MM-DD)" value={kycDob} onChangeText={setKycDob} placeholder="1999-01-31"/>
          <Field label="Nationality" value={kycNationality} onChangeText={setKycNationality}/>
          <Field label="Emirates ID number" value={kycId} onChangeText={setKycId}/>
          <Field label="Residential address" value={kycAddress} onChangeText={setKycAddress} multiline/>
          <Button title={kycDocument ? 'Document: '+kycDocument.name : 'Choose ID document'} secondary onPress={chooseDocument}/>
          <Button title="Submit KYC" onPress={uploadKyc}/>
        </>}</Card>
        <Card><Text style={styles.cardTitle}>Beneficiary management</Text>{kyc?.status==='approved' ? <>
          <Field label="Beneficiary full name" value={beneName} onChangeText={setBeneName}/>
          <Text style={styles.label}>COUNTRY</Text><View style={styles.countryGrid}>{CURRENCIES.map(c=><Pressable key={c.code} onPress={()=>setSelectedCountry(c.country)} style={[styles.countryPill,selectedCountry===c.country && styles.countryPillActive]}><Text>{c.flag} {c.country}</Text></Pressable>)}</View>
          <Field label="Bank / wallet account number" value={beneAccount} onChangeText={setBeneAccount}/>
          <Field label="Bank name (if applicable)" value={beneBank} onChangeText={setBeneBank}/>
          <Button title="Save beneficiary" onPress={addBeneficiary}/>
        </> : <Text style={styles.body}>Beneficiary management unlocks after KYC approval.</Text>}
        {beneficiaries.map(b=><View key={b.id} style={styles.listRow}><View style={{flex:1}}><Text style={styles.rowTitle}>{b.full_name}</Text><Text style={styles.rowSub}>{b.country} · {b.bank_name || b.account_or_wallet}</Text></View></View>)}</Card>
        <Card><Text style={styles.cardTitle}>Contact support</Text><Text style={styles.body}>Need help with deposits, transfers or your account? Chat with the Dubai Exchange Team on WhatsApp.</Text><Button title="WhatsApp Dubai Exchange Team" onPress={()=>Linking.openURL('https://wa.me/971541797541?text='+encodeURIComponent('Hello Dubai Exchange Team, I need assistance.'))}/><Text style={styles.rowSub}>WhatsApp: +971 54 179 7541</Text></Card>
        <Card><Text style={styles.cardTitle}>Account security</Text><Text style={styles.body}>Signed in as {session.user.email}</Text><Button title="Log out" secondary onPress={logout}/></Card>
      </>}
      {loading ? <View style={{padding:12,alignItems:'center'}}><ActivityIndicator color={GOLD}/></View> : null}
      <Text style={styles.footerNote}>Dubai Exchange · Secure customer application</Text>
    </ScrollView>
    <Modal visible={!!selectedTransfer} transparent animationType="slide" onRequestClose={()=>setSelectedTransfer(null)}>
      <View style={styles.detailBackdrop}><View style={styles.detailSheet}>
        <View style={styles.detailHeader}><View><Text style={styles.eyebrow}>TRANSFER DETAILS</Text><Text style={styles.detailTitle}>{selectedTransfer?.reference}</Text></View><Pressable onPress={()=>setSelectedTransfer(null)} style={styles.detailClose}><Text style={{fontSize:20,fontWeight:'900'}}>×</Text></Pressable></View>
        {selectedTransfer&&<ScrollView showsVerticalScrollIndicator={false}>
          <View style={styles.detailStatus}><Text style={styles.detailLabel}>CURRENT STATUS</Text><StatusPill status={selectedTransfer.status}/></View>
          <DetailLine label="Date submitted" value={selectedTransfer.created_at?new Date(selectedTransfer.created_at).toLocaleString():'—'}/>
          <DetailLine label="You sent" value={'AED '+Number(selectedTransfer.send_amount||0).toFixed(2)}/>
          <DetailLine label="Recipient receives" value={Number(selectedTransfer.receive_amount||0).toLocaleString()+' '+(selectedTransfer.receive_currency||'')}/>
          <DetailLine label="Exchange rate" value={'1 AED = '+Number(selectedTransfer.exchange_rate||0).toLocaleString()+' '+(selectedTransfer.receive_currency||'')}/>
          <DetailLine label="Transfer fee" value={'AED '+Number(selectedTransfer.fee||0).toFixed(2)}/>
          <DetailLine label="Total debit" value={'AED '+Number(selectedTransfer.total_debit??selectedTransfer.send_amount??0).toFixed(2)}/>
          <Text style={styles.detailSection}>BENEFICIARY DETAILS</Text>
          <DetailLine label="Name" value={beneficiaries.find(b=>b.id===selectedTransfer.beneficiary_id)?.full_name||'—'}/>
          <DetailLine label="Country" value={beneficiaries.find(b=>b.id===selectedTransfer.beneficiary_id)?.country||'—'}/>
          <DetailLine label="Bank / wallet" value={beneficiaries.find(b=>b.id===selectedTransfer.beneficiary_id)?.bank_name||'—'}/>
          <DetailLine label="Account / wallet ID" value={beneficiaries.find(b=>b.id===selectedTransfer.beneficiary_id)?.account_or_wallet||'—'}/>
          <Text style={styles.detailSection}>PAYOUT & TRACKING</Text>
          <DetailLine label="Payout reference / UTR" value={selectedTransfer.payout_reference||selectedTransfer.utr_number||'Not recorded yet'}/>
          <DetailLine label="Payment method" value={selectedTransfer.payment_method||'—'}/>
          <DetailLine label="Last updated" value={selectedTransfer.updated_at?new Date(selectedTransfer.updated_at).toLocaleString():'—'}/>
          <DetailLine label="Admin notes" value={selectedTransfer.admin_notes||selectedTransfer.review_notes||'No update provided'}/>
          <Text style={styles.detailHint}>Status and payout reference are refreshed when operations records a decision or settlement.</Text>
          <Button title="Close details" secondary onPress={()=>setSelectedTransfer(null)}/>
        </ScrollView>}
      </View></View>
    </Modal>
    <View style={styles.tabBar}>{tabs.map(t=><Pressable key={t} onPress={()=>setTab(t)} style={styles.tabItem}><Text style={[styles.tabIcon,tab===t && {color:GOLD}]}>{({Home:'⌂',Send:'↗',Wallet:'▣',Activity:'◷',Profile:'◉'})[t]}</Text><Text style={[styles.tabLabel,tab===t && {color:GOLD}]}>{t}</Text></Pressable>)}</View>
  </SafeAreaView>;
}

function StatusPill({status}) {
  const color = ['approved','paid','accepted','credit','completed'].includes(status) ? '#247A55' : ['rejected','cancelled'].includes(status) ? '#B54C43' : '#9B742B';
  return <View style={[styles.statusPill,{backgroundColor:color+'18'}]}><Text style={{color,fontWeight:'800',fontSize:11,textTransform:'capitalize'}}>{String(status||'pending').replaceAll('_',' ')}</Text></View>;
}
function TransferRow({item,onPress}) {
  return <Pressable onPress={onPress} style={styles.transferCard}><View style={styles.transferTop}><Text style={styles.rowTitle}>{item.reference}</Text><StatusPill status={item.status}/></View><Text style={styles.rowSub}>{item.receive_currency} · {new Date(item.created_at).toLocaleDateString()} · Tap to view details</Text><View style={styles.transferBottom}><Text style={styles.transferSend}>AED {Number(item.send_amount).toFixed(2)}</Text><Text style={styles.transferReceive}>→ {Number(item.receive_amount).toLocaleString()} {item.receive_currency}</Text></View></Pressable>;
}
function DetailLine({label,value}) { return <View style={styles.detailLine}><Text style={styles.detailLabel}>{label}</Text><Text style={styles.detailValue}>{String(value??'—')}</Text></View>; }
function Empty({text}) { return <View style={styles.empty}><Text style={styles.emptyText}>{text}</Text></View>; }

const styles = StyleSheet.create({
  detailBackdrop:{flex:1,backgroundColor:'#0009',justifyContent:'flex-end'},detailSheet:{maxHeight:'92%',backgroundColor:'#fff',borderTopLeftRadius:24,borderTopRightRadius:24,padding:20},detailHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:16},detailTitle:{fontSize:19,fontWeight:'900',color:NAVY},detailClose:{width:36,height:36,borderRadius:18,backgroundColor:'#F1F2EF',alignItems:'center',justifyContent:'center'},detailStatus:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',padding:13,backgroundColor:'#F7F4EC',borderRadius:12,marginBottom:12},detailSection:{fontSize:10,fontWeight:'900',letterSpacing:1.2,color:'#A07B3C',marginTop:18,marginBottom:7},detailLine:{paddingVertical:10,borderBottomWidth:1,borderBottomColor:'#ECEEEA'},detailLabel:{fontSize:10,color:MUTED,fontWeight:'800',marginBottom:4},detailValue:{fontSize:13,color:NAVY,fontWeight:'800'},detailHint:{fontSize:11,color:MUTED,lineHeight:17,marginTop:14,marginBottom:4},
  safe:{flex:1,backgroundColor:NAVY},authWrap:{flex:1,justifyContent:'center',padding:22,backgroundColor:NAVY},
  brandMark:{width:56,height:56,borderRadius:18,backgroundColor:'#1D2B27',borderWidth:1,borderColor:GOLD,alignItems:'center',justifyContent:'center',alignSelf:'center'},
  brandText:{color:GOLD,fontSize:22,fontWeight:'900'},brandTitle:{textAlign:'center',color:'#fff',fontSize:22,fontWeight:'900',letterSpacing:1,marginTop:14},
  authSub:{textAlign:'center',color:'#AEB8B3',marginTop:8},authFoot:{textAlign:'center',color:'#82908A',fontSize:11,lineHeight:17,marginTop:22},
  card:{backgroundColor:'#fff',borderRadius:20,padding:18,marginBottom:16},eyebrow:{color:'#A07B3C',fontSize:10,fontWeight:'900',letterSpacing:1.5,marginBottom:8},
  heading:{fontSize:25,fontWeight:'900',color:'#15211D',letterSpacing:-.6},subheading:{fontSize:13,color:MUTED,marginTop:6,lineHeight:19},
  field:{marginTop:13},label:{fontSize:10,fontWeight:'900',color:'#66736D',letterSpacing:1,marginBottom:7},
  input:{backgroundColor:'#F5F6F3',borderWidth:1,borderColor:'#E7EAE5',borderRadius:12,paddingHorizontal:13,paddingVertical:13,color:'#15211D',fontSize:14},
  button:{backgroundColor:NAVY,borderRadius:13,paddingVertical:15,paddingHorizontal:16,alignItems:'center',marginTop:14},
  buttonSecondary:{backgroundColor:'#F4F1E9',borderWidth:1,borderColor:'#E9DFC9'},buttonText:{color:'#fff',fontSize:13,fontWeight:'900'},
  switchText:{color:'#8B682F',fontSize:13,fontWeight:'800',textAlign:'center'},
  topHeader:{height:72,paddingHorizontal:20,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,borderColor:'#293630'},
  headerEyebrow:{color:GOLD,fontSize:9,fontWeight:'900',letterSpacing:2},headerTitle:{color:'#fff',fontSize:20,fontWeight:'900',marginTop:2},
  headerAvatar:{width:38,height:38,borderRadius:13,backgroundColor:'#263630',alignItems:'center',justifyContent:'center'},
  scroll:{flex:1,backgroundColor:'#F5F6F3'},content:{padding:18,paddingBottom:28},
  heroCard:{backgroundColor:NAVY,borderRadius:22,padding:21,marginBottom:24},
  heroBalance:{fontSize:32,color:'#fff',fontWeight:'900',letterSpacing:-1},heroCaption:{color:'#AEB8B3',fontSize:12,marginTop:4},
  heroActions:{flexDirection:'row',gap:9,marginTop:20},heroAction:{backgroundColor:'#293A33',paddingVertical:11,paddingHorizontal:13,borderRadius:12},
  heroActionText:{color:'#fff',fontSize:12,fontWeight:'800'},statRow:{flexDirection:'row',gap:10,marginBottom:23},
  statCard:{flex:1,marginBottom:0},statLabel:{fontSize:9,color:MUTED,fontWeight:'900',letterSpacing:1},statValue:{fontSize:17,fontWeight:'900',color:NAVY,marginTop:9,textTransform:'capitalize'},
  cardTitle:{fontSize:16,fontWeight:'900',color:NAVY,marginBottom:10},body:{fontSize:13,color:MUTED,lineHeight:20,marginTop:8},
  countryGrid:{flexDirection:'row',flexWrap:'wrap',gap:8,marginVertical:10},countryPill:{paddingVertical:9,paddingHorizontal:10,borderRadius:20,backgroundColor:'#F1F3EF',borderWidth:1,borderColor:'#E6EAE4'},
  countryPillActive:{backgroundColor:'#F6EEDC',borderColor:GOLD},beneficiary:{padding:12,borderWidth:1,borderColor:'#E6EAE4',borderRadius:12,marginTop:8},
  beneficiaryActive:{borderColor:GOLD,backgroundColor:'#FBF7ED'},beneName:{fontWeight:'900',color:NAVY},beneMeta:{fontSize:11,color:MUTED,marginTop:4},
  summary:{backgroundColor:'#F6F7F4',borderRadius:14,padding:14,marginTop:16},summaryLine:{fontSize:12,color:MUTED,marginVertical:5},
  summaryBold:{color:NAVY,fontWeight:'800'},summaryDivider:{height:1,backgroundColor:'#E1E5DF',marginVertical:8},summaryTotal:{fontSize:15,fontWeight:'900',color:NAVY},
  disclaimer:{fontSize:10,color:'#89938E',lineHeight:15,marginTop:12},statusPill:{alignSelf:'flex-start',paddingHorizontal:9,paddingVertical:6,borderRadius:30},
  listRow:{flexDirection:'row',alignItems:'center',paddingVertical:13,borderBottomWidth:1,borderBottomColor:'#E8EBE6'},
  rowTitle:{fontSize:13,fontWeight:'900',color:NAVY},rowSub:{fontSize:10,color:MUTED,marginTop:4},ledgerAmount:{fontSize:12,fontWeight:'900'},
  transferCard:{backgroundColor:'#fff',borderRadius:16,padding:15,marginBottom:10},transferTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8},
  transferBottom:{flexDirection:'row',justifyContent:'space-between',marginTop:14,alignItems:'center'},transferSend:{fontWeight:'900',color:NAVY,fontSize:13},transferReceive:{fontWeight:'900',color:'#2E7056',fontSize:12},
  empty:{backgroundColor:'#fff',padding:18,borderRadius:14,marginBottom:12},emptyText:{fontSize:12,color:MUTED},
  tabBar:{height:68,backgroundColor:NAVY,flexDirection:'row',alignItems:'center',justifyContent:'space-around',paddingBottom:5},
  tabItem:{alignItems:'center',justifyContent:'center',minWidth:55},tabIcon:{fontSize:20,color:'#819089'},tabLabel:{fontSize:9,color:'#819089',marginTop:3,fontWeight:'700'},
  footerNote:{textAlign:'center',color:'#929B96',fontSize:10,marginVertical:20},message:{backgroundColor:'#FBEED2',padding:10},messageText:{color:'#7B5C21',fontSize:11},
});
