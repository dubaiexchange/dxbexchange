import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Linking, Modal, KeyboardAvoidingView, Platform, Pressable, RefreshControl, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
import { supabase } from './src/lib/supabase';
import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

const GOLD = '#D7B56D';
const NAVY = '#101A18';
const MUTED = '#77827D';
const FUNDING_METHODS = [
  ['botim_pay','BOTIM PAY'],
  ['enbd_cash','Emirates NBD Bank Cash Deposit'],
  ['eib_cash','Emirates Islamic Bank Cash Deposit'],
  ['adib_cash','Abu Dhabi Islamic Bank Cash Deposit'],
  ['adcb_cash','Abu Dhabi Commercial Bank Cash Deposit'],
  ['mbank_fab_cash','MBank Cash Deposit via FAB ATM'],
  ['botim_p2p','BOTIM P2P'],
  ['tabby_cash_p2p','TABBY CASH P2P'],
];
const FUNDING_DETAILS = {
  botim_pay: {
    title:'BOTIM PAY',
    note:'Send using BOTIM Pay. Enter your deposit reference in the payment note when available. BOTIM payments may take a few minutes and up to one hour to reflect.',
    rows:[['Recipient name','Arshdeep Singh Nirmal Singh'],['BOTIM mobile number','056 510 7701']],
  },
  enbd_cash: {
    title:'Emirates NBD · Cash Deposit',
    note:'Deposit in AED. Upload the cash deposit receipt before submitting your request.',
    rows:[['Bank','Emirates NBD PJSC'],['Account number','0999511277701'],['IBAN','AE850260000999511277701'],['Currency','AED'],['SWIFT','EBILAEAD'],['Branch','Al Barsha 2, Dubai']],
  },
  eib_cash: {
    title:'Emirates Islamic · Cash Deposit',
    note:'Deposit in AED. Upload the cash deposit receipt before submitting your request.',
    rows:[['Account name','Arshdeep Singh Nirmal Singh'],['Account number','3608527140002'],['IBAN','AE770340003608527140002'],['Currency','AED'],['SWIFT','MEBLAEAD'],['Routing number','703420114']],
  },
  adib_cash: {
    title:'ADIB · Cash Deposit',
    note:'Deposit in AED. Upload the cash deposit receipt before submitting your request.',
    rows:[['Bank','Abu Dhabi Islamic Bank'],['Account name','Arshdeep Singh Nirmal Singh'],['Account number','29212520'],['IBAN','AE740500000000029212520'],['Currency','AED'],['SWIFT','ABDIAEADXXX']],
  },
  adcb_cash: {
    title:'ADCB · Cash Deposit',
    note:'Deposit in AED. Upload the cash deposit receipt before submitting your request.',
    rows:[['Bank','Abu Dhabi Commercial Bank PJSC'],['Account name','ARSHDEEP SINGH'],['Account number','14423306920001'],['IBAN','AE300030014423306920001'],['Currency','AED'],['SWIFT','ADCBAEAA']],
  },
  mbank_fab_cash: {
    title:'MBank · FAB ATM Cash Deposit',
    note:'Account details are shown below. The exact FAB ATM recipient-selection steps have not been confirmed yet. Please do not deposit until those steps are confirmed.',
    rows:[['Account holder','ARSHDEEP SINGH'],['Bank','Al Maryah Community Bank LLC'],['Account number','5651077010000002'],['IBAN','AE270975651077010000002'],['Currency','AED']],
    warning:true,
  },
  botim_p2p: {
    title:'BOTIM P2P',
    note:'Separate BOTIM P2P recipient instructions have not been provided yet. Do not send money using the BOTIM PAY number unless the correct P2P details are confirmed.',
    rows:[],
    warning:true,
  },
  tabby_cash_p2p: {
    title:'TABBY CASH P2P',
    note:'Tabby Cash P2P recipient and payment instructions have not been provided yet. Do not send money until the instructions are published.',
    rows:[],
    warning:true,
  },
};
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

function parseTransferAmount(value) {
  const normalized = String(value ?? '').replace(/,/g, '').trim();
  if (!normalized || !/^\d+(\.\d{0,2})?$/.test(normalized)) return NaN;
  const amount = Number(normalized);
  return Number.isFinite(amount) ? amount : NaN;
}

export default function App() {
  const [session,setSession] = useState(null);
  const [appReady,setAppReady] = useState(false);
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
  const [payoutInstitutions,setPayoutInstitutions] = useState([]);
  const [emergencySettings,setEmergencySettings] = useState(null);
  const [emergencyAccounts,setEmergencyAccounts] = useState([]);
  const [emergencyOrders,setEmergencyOrders] = useState([]);
  const [emergencyDeliveryBusyId,setEmergencyDeliveryBusyId] = useState(null);
  const [emergencyOrderProfiles,setEmergencyOrderProfiles] = useState({});
  const [emergencyRateInput,setEmergencyRateInput] = useState('');
  const [emergencyBankForm,setEmergencyBankForm] = useState({bank_name:'',account_holder_name:'',account_number:'',ifsc_code:'',upi_id:''});
  const [emergencyInr,setEmergencyInr] = useState('');
  const [emergencyAccountId,setEmergencyAccountId] = useState('');
  const [emergencyPaymentRefs,setEmergencyPaymentRefs] = useState({});
  const [transfers,setTransfers] = useState([]);
  const [walletHistory,setWalletHistory] = useState([]);
  const [fundRequests,setFundRequests] = useState([]);
  const [notifications,setNotifications] = useState([]);
  const [isAdmin,setIsAdmin] = useState(false);
  const [accountResolved,setAccountResolved] = useState(false);
  const [adminTransfers,setAdminTransfers] = useState([]);
  const [adminFunds,setAdminFunds] = useState([]);
  const [adminKycs,setAdminKycs] = useState([]);
  const [adminProfiles,setAdminProfiles] = useState({});
  const [adminBeneficiaries,setAdminBeneficiaries] = useState({});
  const [adminFundProofs,setAdminFundProofs] = useState({});
  const [adminKycDocs,setAdminKycDocs] = useState({});
  const [adminRefs,setAdminRefs] = useState({});
  const [adminNotes,setAdminNotes] = useState({});
  const [adminCompliance,setAdminCompliance] = useState([]);
  const [pushToken,setPushToken] = useState(null);
  const [notificationPermission,setNotificationPermission] = useState('unknown');
  const [complianceNotes,setComplianceNotes] = useState({});
  
  const [rates,setRates] = useState([]);
  const [tickerRates,setTickerRates] = useState({});
  const [tickerUpdatedAt,setTickerUpdatedAt] = useState(null);
  const tickerAnim = useRef(new Animated.Value(0)).current;
  const splashAnim = useRef(new Animated.Value(0)).current;
  const [selectedCountry,setSelectedCountry] = useState('India');
  const [selectedBeneficiary,setSelectedBeneficiary] = useState('');
  const [selectedTransfer,setSelectedTransfer] = useState(null);
  const [sendAmount,setSendAmount] = useState('500');
  const [fundAmount,setFundAmount] = useState('');
  const [fundMethod,setFundMethod] = useState('botim_pay');
  const [fundReference,setFundReference] = useState('');
  const [fundReceipt,setFundReceipt] = useState(null);
  const [busyAction,setBusyAction] = useState(false);
  const [kycName,setKycName] = useState('');
  const [kycDob,setKycDob] = useState('');
  const [kycNationality,setKycNationality] = useState('');
  const [kycId,setKycId] = useState('');
  const [kycAddress,setKycAddress] = useState('');
  const [kycDocument,setKycDocument] = useState(null);
  const [beneName,setBeneName] = useState('');
  const [beneAccount,setBeneAccount] = useState('');
  const [beneBank,setBeneBank] = useState('');
  const [beneAccountHolder,setBeneAccountHolder] = useState('');
  const [beneIban,setBeneIban] = useState('');
  const [beneMobile,setBeneMobile] = useState('');
  const [beneWalletId,setBeneWalletId] = useState('');
  const [beneRouting,setBeneRouting] = useState('');
  const [beneBranch,setBeneBranch] = useState('');
  const [beneType,setBeneType] = useState('bank');

  const loadData = useCallback(async () => {
    if (!supabase || !session?.user) return;
    setLoading(true);
    try {
      const uid = session.user.id;
      const [p,w,k,b,t,wh,f,r,admin,n,tr] = await Promise.all([
        supabase.from('profiles').select('*').eq('id',uid).maybeSingle(),
        supabase.from('wallet_accounts').select('*').eq('user_id',uid).maybeSingle(),
        supabase.from('kyc_submissions').select('*').eq('user_id',uid).maybeSingle(),
        supabase.from('beneficiaries').select('*').eq('user_id',uid).order('created_at',{ascending:false}),
        supabase.from('remittance_transfers').select('*').eq('user_id',uid).order('created_at',{ascending:false}).limit(100),
        supabase.from('wallet_transactions').select('*').eq('user_id',uid).order('created_at',{ascending:false}),
        supabase.from('fund_requests').select('*').eq('user_id',uid).order('created_at',{ascending:false}).limit(20),
        supabase.from('fx_rates').select('*').eq('from_currency','AED').eq('is_active',true).order('to_currency'),
        supabase.from('admin_users').select('user_id').eq('user_id',uid).maybeSingle(),
        supabase.from('app_notifications').select('*').eq('recipient_user_id',uid).order('created_at',{ascending:false}).limit(50),
        supabase.from('fx_rates').select('*').eq('from_currency','AED').eq('is_active',true).order('to_currency')
      ]);
      const error = [p,w,k,b,t,wh,f,r,n,tr].find(x=>x.error);
      if (error) setMessage(error.error.message);
      const [emSettings,emAccounts,emOrders]=await Promise.all([
        supabase.from('emergency_aed_settings').select('*').eq('id',1).maybeSingle(),
        supabase.from('emergency_aed_collection_accounts').select('*').eq('is_active',true).order('display_order'),
        supabase.from('emergency_aed_orders').select('*').eq('user_id',uid).order('created_at',{ascending:false}).limit(50)
      ]);
      setEmergencySettings(emSettings.data||null);setEmergencyRateInput(emSettings.data?.price_inr_per_aed?String(emSettings.data.price_inr_per_aed):'');
      setEmergencyAccounts(emAccounts.data||[]);setEmergencyOrders(emOrders.data||[]);
      const institutionResult=await supabase.from('payout_institutions').select('id,country,institution_type,name').eq('is_active',true).order('name');
      if(!institutionResult.error)setPayoutInstitutions(institutionResult.data||[]);
      setProfile(p.data || null); setWallet(w.data || null); setKyc(k.data || null);
      setBeneficiaries(b.data || []); setTransfers(t.data || []); setWalletHistory(wh.data || []);
      setFundRequests(f.data || []); setRates(r.data || []); setNotifications(n.data || []);
      let adminRole=false;
      if (admin.error) {
        const {data: adminFlag, error: adminCheckError} = await supabase.rpc('is_current_user_admin');
        if (adminCheckError) setMessage('Administrator access check failed: '+adminCheckError.message);
        adminRole=adminFlag===true;
      } else {
        adminRole=Boolean(admin.data);
      }
      setIsAdmin(adminRole);
      if(adminRole){
        const [allOrders,allAccounts]=await Promise.all([
          supabase.from('emergency_aed_orders').select('*').order('created_at',{ascending:false}).limit(200),
          supabase.from('emergency_aed_collection_accounts').select('*').order('display_order')
        ]);
        if(!allOrders.error){setEmergencyOrders(allOrders.data||[]);const ids=[...new Set((allOrders.data||[]).map(o=>o.user_id))];const people=ids.length?await supabase.from('profiles').select('id,full_name,phone,email').in('id',ids):{data:[]};setEmergencyOrderProfiles(Object.fromEntries((people.data||[]).map(x=>[x.id,x])));}
        if(!allAccounts.error)setEmergencyAccounts(allAccounts.data||[]);
      }
      setAccountResolved(true);
      const testRows = tr.data || [];
      setTickerRates(Object.fromEntries(testRows.map(row => [row.to_currency, Number(row.rate)])));
      setTickerUpdatedAt(testRows[0]?.provider_updated_at || testRows[0]?.fetched_at ? new Date(testRows[0]?.provider_updated_at || testRows[0]?.fetched_at) : null);
      if (p.data?.full_name) setKycName(p.data.full_name);
    } catch(e) { setMessage(e.message || 'Unable to refresh account data.'); }
    finally { setLoading(false); setRefreshing(false); }
  },[session]);

  useEffect(() => {
    if (!supabase) {
      setAppReady(true);
      return;
    }
    let mounted = true;
    supabase.auth.getSession()
      .then(({data}) => { if (mounted) setSession(data.session); })
      .catch(() => {})
      .finally(() => { if (mounted) setAppReady(true); });
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event,next)=> {
      if (mounted) setSession(next);
    });
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  },[]);

  useEffect(() => {
    splashAnim.setValue(0);
    const loop = Animated.loop(Animated.timing(splashAnim,{
      toValue:1,
      duration:1800,
      useNativeDriver:true
    }));
    loop.start();
    return () => loop.stop();
  },[splashAnim]);
  useEffect(() => { if (session) loadData(); else setAccountResolved(false); },[session,loadData]);

  useEffect(() => {
    tickerAnim.setValue(0);
    const loop = Animated.loop(Animated.timing(tickerAnim,{toValue:1,duration:42000,useNativeDriver:true}));
    loop.start();
    return () => loop.stop();
  },[tickerAnim]);


  const loadAdminQueues = async () => {
    if (!isAdmin) return;
    const [t,f,k,c] = await Promise.all([
      supabase.from('remittance_transfers').select('*').order('created_at',{ascending:false}).limit(100),
      supabase.from('fund_requests').select('*').order('created_at',{ascending:false}).limit(100),
      supabase.from('kyc_submissions').select('*').order('submitted_at',{ascending:false}).limit(100),
      supabase.from('compliance_reviews').select('*').order('created_at',{ascending:false}).limit(200)
    ]);
    const err=[t,f,k,c].find(x=>x.error); if(err){setMessage('Admin queue: '+err.error.message);return;}
    const transfers=t.data||[], funds=f.data||[], kycs=k.data||[];
    setAdminCompliance(c.data||[]);
    const userIds=[...new Set([...transfers.map(x=>x.user_id),...funds.map(x=>x.user_id),...kycs.map(x=>x.user_id)])];
    const beneficiaryIds=[...new Set(transfers.map(x=>x.beneficiary_id).filter(Boolean))];
    const [profiles,beneficiaries]=await Promise.all([
      userIds.length?supabase.from('profiles').select('*').in('id',userIds):Promise.resolve({data:[]}),
      beneficiaryIds.length?supabase.from('beneficiaries').select('*').in('id',beneficiaryIds):Promise.resolve({data:[]})
    ]);
    if(profiles.error||beneficiaries.error)setMessage('Admin customer details: '+(profiles.error?.message||beneficiaries.error?.message));
    setAdminProfiles(Object.fromEntries((profiles.data||[]).map(x=>[x.id,x])));
    setAdminBeneficiaries(Object.fromEntries((beneficiaries.data||[]).map(x=>[x.id,x])));
    const [fundProofPairs,kycDocPairs]=await Promise.all([
      Promise.all(funds.filter(x=>x.proof_path).map(async x=>{const {data,error}=await supabase.storage.from('funding-proofs').createSignedUrl(x.proof_path,900);return [x.id,error?null:data?.signedUrl||null];})),
      Promise.all(kycs.filter(x=>x.document_path).map(async x=>{const {data,error}=await supabase.storage.from('customer-kyc').createSignedUrl(x.document_path,900);return [x.id,error?null:data?.signedUrl||null];}))
    ]);
    setAdminFundProofs(Object.fromEntries(fundProofPairs.filter(x=>x[1])));
    setAdminKycDocs(Object.fromEntries(kycDocPairs.filter(x=>x[1])));
    setAdminTransfers(transfers);setAdminFunds(funds);setAdminKycs(kycs);
  };
  useEffect(()=>{if(isAdmin){setTab('Approve KYC');loadAdminQueues();}else{setTab('Home');}},[isAdmin]);

  useEffect(() => {
    if (!session?.user?.id || !supabase || !accountResolved) return;
    let active = true;
    const registerPushToken = async () => {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('transfers', {
          name: 'Dubai Exchange transfer alerts',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: GOLD,
          sound: 'default',
        });
      }
      const current = await Notifications.getPermissionsAsync();
      let status = current.status;
      setNotificationPermission(status);
      if (status !== 'granted') {
        const requested = await Notifications.requestPermissionsAsync({
          ios: { allowAlert: true, allowBadge: true, allowSound: true },
        });
        status = requested.status;
        setNotificationPermission(status);
      }
      if (status !== 'granted') return;
      const token = (await Notifications.getExpoPushTokenAsync({
        
      })).data;
      if (!active) return;
      setPushToken(token);
      const {error} = await supabase.from('push_tokens').upsert({
        user_id: session.user.id,
        expo_push_token: token,
        platform: Platform.OS,
        app_role: isAdmin ? 'admin' : 'customer',
        last_seen_at: new Date().toISOString(),
        is_active: true,
      }, {onConflict:'user_id,expo_push_token'});
      // Keep push-token registration failures out of the customer-facing message area.
    };
    registerPushToken().catch(() => {
      // Push setup can be unavailable until native Firebase credentials are configured.
      // Do not display technical setup errors to customers.
    });
    const responseSubscription = Notifications.addNotificationResponseReceivedListener(response => {
      const kind = response.notification.request.content.data?.entity_type;
      if (isAdmin) {
        setTab(kind === 'transfer' ? 'Review Transfers' : kind === 'deposit' ? 'Verify Deposits' : kind === 'compliance' ? 'Compliance Review' : kind === 'kyc' ? 'Approve KYC' : 'Notifications');
        loadAdminQueues();
      } else {
        setTab('Activity');
        loadData();
      }
    });
    return () => {
      active = false;
      responseSubscription.remove();
    };
  },[session?.user?.id,isAdmin,accountResolved]);
  const adminTransferAction = (item,status) => Alert.alert('Confirm transfer update','Set '+item.reference+' to '+status+'?',[
    {text:'Cancel',style:'cancel'},{text:'Confirm',onPress:async()=>{
      const {error}=await supabase.rpc('admin_process_remittance_transfer',{p_transfer_id:item.id,p_status:status,p_admin_notes:'Reviewed in Dubai Exchange admin mode'});
      if(error)Alert.alert('Update failed',error.message);else loadAdminQueues();
    }}
  ]);
  const adminPayoutAction = item => {
    const ref=(adminRefs[item.id]||'').trim(),note=(adminNotes[item.id]||'').trim();
    if(ref.length<4||note.length<5){Alert.alert('Payout proof required','Enter actual UTR/reference and evidence note.');return;}
    Alert.alert('Confirm payout delivered?','Only confirm after the beneficiary has actually received the money.',[
      {text:'Cancel',style:'cancel'},{text:'Confirm paid',onPress:async()=>{
        const {error}=await supabase.rpc('admin_confirm_manual_payout',{p_transfer_id:item.id,p_payout_channel:'bank_transfer',p_payout_reference:ref,p_evidence_note:note});
        if(error)Alert.alert('Payout failed',error.message);else loadAdminQueues();
      }}
    ]);
  };
  const adminFundAction = (item,status) => Alert.alert('Confirm deposit decision',status==='accepted'?'Confirm receipt of funds and credit wallet?':'Update this deposit request?',[
    {text:'Cancel',style:'cancel'},{text:'Confirm',onPress:async()=>{
      const {error}=await supabase.rpc('admin_process_fund_request',{p_request_id:item.id,p_status:status,p_verified_amount:status==='accepted'?item.amount:null,p_admin_notes:'Reviewed in Dubai Exchange admin mode'});
      if(error)Alert.alert('Deposit update failed',error.message);else loadAdminQueues();
    }}
  ]);
  const createComplianceReview = async item => {
    const {error}=await supabase.from('compliance_reviews').insert({
      transfer_id:item.id,customer_user_id:item.user_id,screened_by:session.user.id
    });
    if(error){Alert.alert('Compliance review could not be started',error.message);return;}
    await loadAdminQueues();
  };
  const saveComplianceField = async (review,patch) => {
    const {error}=await supabase.from('compliance_reviews').update({
      ...patch,screened_by:session.user.id,screened_at:new Date().toISOString(),updated_at:new Date().toISOString()
    }).eq('id',review.id);
    if(error){Alert.alert('Compliance update failed',error.message);return;}
    await loadAdminQueues();
  };
  const adminKycAction = (item,status) => Alert.alert('KYC decision',status==='approved'?'Approve this KYC submission?':'Reject this KYC submission?',[
    {text:'Cancel',style:'cancel'},{text:'Confirm',onPress:async()=>{
      const {error}=await supabase.from('kyc_submissions').update({status,reviewed_at:new Date().toISOString(),review_notes:'Reviewed in Dubai Exchange admin mode'}).eq('id',item.id);
      if(error)Alert.alert('KYC update failed',error.message);else loadAdminQueues();
    }}
  ]);

  const submitFunds = async () => {
    if (kyc?.status !== 'approved') { Alert.alert('KYC required','Your identity verification must be approved before requesting wallet funds.'); setTab('Profile'); return; }
    if (!beneficiaries.length) { Alert.alert('Add a beneficiary','Please add at least one beneficiary before requesting wallet funds.'); setTab('Profile'); return; }
    if (['mbank_fab_cash','botim_p2p','tabby_cash_p2p'].includes(fundMethod)) { Alert.alert('Payment instructions unavailable','This payment method is not ready yet. Please choose another method or contact support.'); return; }
    const n = Number(fundAmount);
    if (!Number.isFinite(n) || n < 200 || n > 5000) { Alert.alert('Deposit limit','Deposits must be between AED 200 and AED 5,000.'); return; }
    const requiresProof = ['enbd_cash','eib_cash','adib_cash','adcb_cash','mbank_fab_cash'].includes(fundMethod);
    if (requiresProof && !fundReceipt) { Alert.alert('Receipt required','Attach your cash deposit receipt before submitting.'); return; }
    if (busyAction) return;
    setBusyAction(true);
    try {
      const proofPath = requiresProof ? await uploadSelectedFile('funding-proofs',fundReceipt,'deposit-receipt') : null;
      const {data,error} = await supabase.from('fund_requests').insert({user_id:session.user.id,amount:n,currency:'AED',funding_method:fundMethod,reference_note:fundReference.trim() || null,proof_path:proofPath}).select('reference_code').single();
      if (error) throw error;
      Alert.alert('Request submitted','Reference: '+data.reference_code);
      setFundAmount(''); setFundReference(''); setFundReceipt(null); await loadData();
    } catch(error) { Alert.alert('Request failed',error.message || 'Please try again.'); }
    finally { setBusyAction(false); }
  };

  const chooseDocument = async () => {
    const result = await DocumentPicker.getDocumentAsync({type:['image/*','application/pdf'],copyToCacheDirectory:true});
    if (!result.canceled) setKycDocument(result.assets[0]);
  };

  const authenticate = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!supabase) {
      Alert.alert('Connection unavailable','The secure account service is not configured. Please contact support.');
      return;
    }
    if (!cleanEmail || !/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      Alert.alert('Check your email','Enter a valid email address.');
      return;
    }
    if (!password || password.length < 6) {
      Alert.alert('Check your password','Your password must contain at least 6 characters.');
      return;
    }
    setAuthBusy(true);
    try {
      const result = authMode === 'login'
        ? await supabase.auth.signInWithPassword({ email: cleanEmail, password })
        : await supabase.auth.signUp({ email: cleanEmail, password });
      if (result.error) throw result.error;
      if (authMode === 'register' && !result.data.session) {
        Alert.alert('Check your email','Your account was created. Confirm your email address, then log in.');
        setAuthMode('login');
        setPassword('');
      } else if (result.data.session) {
        setSession(result.data.session);
        setMessage('Signed in securely.');
      }
    } catch (error) {
      Alert.alert(authMode === 'login' ? 'Login failed' : 'Registration failed', error.message || 'Please try again.');
    } finally {
      setAuthBusy(false);
    }
  };

  const uploadSelectedFile = async (bucket, asset, prefix) => {
    if (!asset || !asset.uri) throw new Error('Select a file first.');
    const file = new File(asset.uri);
    const bytes = await file.bytes();
    const ext = (asset.name || 'upload').split('.').pop().toLowerCase();
    const path = session.user.id + '/' + prefix + '-' + Date.now() + '.' + ext;
    const {error} = await supabase.storage.from(bucket).upload(path,bytes,{contentType:asset.mimeType || 'application/octet-stream',upsert:false});
    if (error) throw error;
    return path;
  };

  const uploadKyc = async () => {
    if (!kycName.trim() || !kycDob.trim() || !kycId.trim() || !kycDocument) { Alert.alert('Complete KYC','Enter your name, date of birth, ID number and attach your ID document.'); return; }
    if (busyAction) return;
    setBusyAction(true);
    try {
      const documentPath = await uploadSelectedFile('customer-kyc',kycDocument,'identity');
      const {error} = await supabase.from('kyc_submissions').insert({user_id:session.user.id,full_name:kycName.trim(),date_of_birth:kycDob,nationality:kycNationality.trim() || null,residential_address:kycAddress.trim() || null,id_type:'Emirates ID',id_number:kycId.trim(),document_path:documentPath,mobile_country_code:'+971',status:'pending'});
      if (error) throw error;
      Alert.alert('KYC submitted','Your documents are securely submitted for review.');
      setKycDocument(null); await loadData();
    } catch(error) { Alert.alert('KYC upload failed',error.message || 'Please try again.'); }
    finally { setBusyAction(false); }
  };

  const createEmergencyOrder=async()=>{
    if(kyc?.status!=='approved'||!['india','indian'].includes(String(kyc?.nationality||'').trim().toLowerCase())){Alert.alert('Not eligible','This service is available only to Indian-nationality customers with approved KYC.');return;}
    const amount=Number(emergencyInr);if(!amount||!emergencyAccountId){Alert.alert('Missing details','Enter an INR amount and select a receiving account.');return;}
    setBusyAction(true);
    const {data,error}=await supabase.rpc('customer_create_emergency_aed_order',{p_inr_amount:amount,p_collection_account_id:emergencyAccountId});
    if(error)Alert.alert('Order failed',error.message);else{Alert.alert('Order created',`Reference: ${data.reference}\nINR ${Number(data.inr_amount).toLocaleString()} = AED ${Number(data.aed_amount).toFixed(2)}\nPay the selected bank account and submit your payment reference.`);setEmergencyInr('');await loadData();}
    setBusyAction(false);
  };
  const submitEmergencyPayment=async order=>{
    const reference=(emergencyPaymentRefs[order.id]||'').trim();if(!reference){Alert.alert('Payment reference required','Enter your INR bank transfer or UPI reference.');return;}
    const {error}=await supabase.rpc('customer_submit_emergency_aed_payment',{p_order_id:order.id,p_payment_reference:reference});
    if(error)Alert.alert('Could not submit payment',error.message);else{Alert.alert('Submitted','Your INR payment reference is waiting for admin verification.');await loadData();}
  };
  const saveEmergencyRate=async()=>{
    const rate=Number(emergencyRateInput);if(!rate||rate<=0){Alert.alert('Invalid price','Enter INR per AED.');return;}
    const {error}=await supabase.from('emergency_aed_settings').upsert({id:1,price_inr_per_aed:rate,is_enabled:true,updated_by:session.user.id,updated_at:new Date().toISOString()},{onConflict:'id'});
    if(error)Alert.alert('Price update failed',error.message);else{Alert.alert('Saved','Emergency AED price updated.');await loadData();}
  };
  const addEmergencyBank=async()=>{
    const {error}=await supabase.from('emergency_aed_collection_accounts').insert({...emergencyBankForm,created_by:session.user.id});
    if(error)Alert.alert('Bank account not added',error.message);else{setEmergencyBankForm({bank_name:'',account_holder_name:'',account_number:'',ifsc_code:'',upi_id:''});await loadData();}
  };
  const updateEmergencyOrder=async(order,status)=>{
    if(status==='delivered'){
      if(emergencyDeliveryBusyId)return;
      setEmergencyDeliveryBusyId(order.id);
      const {data,error}=await supabase.rpc('admin_deliver_emergency_aed_order',{p_order_id:order.id});
      setEmergencyDeliveryBusyId(null);
      if(error){Alert.alert('Delivery failed',error.message);return;}
      Alert.alert(data?.credited?'AED delivered and wallet credited':'Already credited',data?.credited?'AED '+Number(data.credited_amount).toFixed(2)+' was added to the customer main wallet.':'This order was already credited. No additional AED was added.');
      await loadData();
      return;
    }
    const {error}=await supabase.from('emergency_aed_orders').update({status,reviewed_by:session.user.id,updated_at:new Date().toISOString()}).eq('id',order.id);
    if(error)Alert.alert('Order update failed',error.message);else await loadData();
  };
  const addBeneficiary = async () => {
    const beneficiaryIdentifier=beneType==='wallet'?(beneWalletId.trim()||beneMobile.trim()):beneAccount.trim();
    if (!beneName.trim() || !beneficiaryIdentifier) { Alert.alert('Missing details','Enter beneficiary name and bank account number or wallet mobile / ID.'); return; }
    if (busyAction) return;
    setBusyAction(true);
    try {
      const {error} = await supabase.from('beneficiaries').insert({user_id:session.user.id,full_name:beneName.trim(),country:selectedCountry,payout_method:beneType==='wallet'?'wallet':'bank',account_or_wallet:beneficiaryIdentifier,bank_name:beneBank.trim() || null,account_holder_name:beneAccountHolder.trim()||beneName.trim(),iban:beneIban.trim()||null,mobile_number:beneMobile.trim()||null,wallet_id:beneWalletId.trim()||null,institution_type:beneBank==='UPI (VPA)'?'upi':beneType,branch_name:beneBranch.trim()||null,routing_code:beneRouting.trim()||null});
      if (error) throw error;
      setBeneName(''); setBeneAccount(''); setBeneBank(''); setBeneAccountHolder(''); setBeneIban(''); setBeneMobile(''); setBeneWalletId(''); setBeneRouting(''); setBeneBranch(''); await loadData();
      Alert.alert('Saved','Beneficiary added successfully.');
    } catch(error) { Alert.alert('Save failed',error.message || 'Please try again.'); }
    finally { setBusyAction(false); }
  };

  const walletBalance = Number(wallet?.balance || 0);
  const maxSendAmount = Math.min(5000, walletBalance >= 800 ? walletBalance : Math.max(0, walletBalance - 10));
  const parsedSendAmount = parseTransferAmount(sendAmount);
  const amountNum = Number.isFinite(parsedSendAmount) ? parsedSendAmount : 0;
  const currencyCode = CURRENCIES.find(c=>c.country===selectedCountry)?.code;
  const rate = rates.find(r=>r.to_currency===currencyCode);
  const fee = amountNum >= 200 && amountNum < 800 ? 10 : 0;
  const promoRate = Number(rate?.rate || 0) + (amountNum >= 800 && (currencyCode==='INR' || currencyCode==='PKR') ? 1 : 0);
  const receive = amountNum > 0 && promoRate > 0 ? amountNum * promoRate : 0;

  const submitTransfer = async () => {
    const requestedSendAmount = parseTransferAmount(sendAmount);
    if (!Number.isFinite(requestedSendAmount) || requestedSendAmount < 200 || requestedSendAmount > 5000) {
      Alert.alert('Invalid transfer amount','Enter an amount between AED 200 and AED 5,000.');
      return;
    }
    const effectiveFee = requestedSendAmount < 800 ? 10 : 0;
    const totalDebit = Number((requestedSendAmount + effectiveFee).toFixed(2));
    if (totalDebit > walletBalance) {
      Alert.alert('Insufficient wallet balance','Send AED '+requestedSendAmount.toFixed(2)+' plus fee AED '+effectiveFee.toFixed(2)+'; total required AED '+totalDebit.toFixed(2)+'.');
      return;
    }
    if (!selectedBeneficiary) { Alert.alert('Choose beneficiary','Select a saved beneficiary first.'); return; }
    if (!rate || Number(rate.rate)<=0) { Alert.alert('Rate unavailable','A destination rate is not available yet.'); return; }
    if (busyAction) return;
    setBusyAction(true);
    try {
      const finalReceive = Number((requestedSendAmount * promoRate).toFixed(2));
      const {data,error} = await supabase.rpc('customer_submit_remittance_transfer',{p_beneficiary_id:selectedBeneficiary,p_send_amount:requestedSendAmount,p_receive_amount:finalReceive,p_receive_currency:currencyCode,p_exchange_rate:promoRate});
      if (error) throw error;
      Alert.alert('Transfer submitted','Reference: '+(data?.reference || 'Submitted')+'. AED '+Number(data?.held_amount || totalDebit).toFixed(2)+' has been reserved for admin review.');
      setSelectedBeneficiary(''); setSendAmount('500'); setTab('Activity'); await loadData();
    } catch(error) { Alert.alert('Transfer failed',error.message || 'Please try again.'); }
    finally { setBusyAction(false); }
  };

  const chooseFundReceipt = async () => {
    const picked = await DocumentPicker.getDocumentAsync({type:['image/*','application/pdf'],copyToCacheDirectory:true});
    if (!picked.canceled) setFundReceipt(picked.assets[0]);
  };

  const logout = async () => { if(pushToken&&session?.user?.id) await supabase.from('push_tokens').delete().eq('user_id',session.user.id).eq('expo_push_token',pushToken); await supabase.auth.signOut(); setPushToken(null); setTab('Home'); };

  if (!appReady) return <SafeAreaView style={styles.splashScreen}>
    <ExpoStatusBar style="light"/>
    <View style={styles.splashCenter}>
      <Animated.View style={[styles.splashLogo,{transform:[{rotate:splashAnim.interpolate({inputRange:[0,1],outputRange:['0deg','360deg']})}]}]}>
        <Text style={styles.splashLogoText}>DX</Text>
      </Animated.View>
      <Text style={styles.splashTitle}>DUBAI <Text style={{color:GOLD}}>EXCHANGE</Text></Text>
      <Text style={styles.splashSubtitle}>Move money with confidence.</Text>
    </View>
  </SafeAreaView>;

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

  const tabs = isAdmin ? ['Approve KYC','Verify Deposits','Review Transfers','Compliance Review','Emergency AED','Notifications'] : ['Home','Send','Wallet','Activity','Emergency AED','Notifications','Profile'];
  return <SafeAreaView style={styles.safe}><ExpoStatusBar style="light"/>
    <View style={styles.topHeader}><View><Text style={styles.headerEyebrow}>DUBAI EXCHANGE</Text><Text style={styles.headerTitle}>{tab}</Text></View><View style={{flexDirection:'row',alignItems:'center',gap:10}}><View style={styles.headerAvatar}><Text style={{color:GOLD,fontWeight:'900'}}>{(profile?.full_name || session.user.email || 'D').slice(0,1).toUpperCase()}</Text></View><Pressable onPress={logout} accessibilityRole="button" accessibilityLabel="Log out" style={{paddingVertical:10,paddingHorizontal:12,borderWidth:1,borderColor:GOLD,borderRadius:10}}><Text style={{color:GOLD,fontWeight:'800',fontSize:12}}>Log out</Text></Pressable></View></View>
    {message ? <Pressable onPress={()=>setMessage('')} style={styles.message}><Text style={styles.messageText}>{message}</Text></Pressable> : null}
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>{setRefreshing(true);loadData();}} tintColor={GOLD}/>}>
      {tab==='Emergency AED' && <>
        <Heading eyebrow="SPECIAL UAE EMERGENCY SERVICE" title="Emergency AED buy orders" subtitle="Admin-fixed INR price. AED is released after INR payment verification."/>
        {isAdmin?<>
          <Card><Text style={styles.cardTitle}>Set fixed AED selling price</Text><Field label="INR price for 1 AED" value={emergencyRateInput} onChangeText={setEmergencyRateInput} keyboardType="decimal-pad"/><Button title="Save price and enable service" onPress={saveEmergencyRate}/><Text style={styles.detailHint}>Current status: {emergencySettings?.is_enabled?'Enabled':'Disabled'}</Text></Card>
          <Card><Text style={styles.cardTitle}>Add INR receiving bank account</Text>{[['bank_name','Bank name'],['account_holder_name','Account holder name'],['account_number','Account number'],['ifsc_code','IFSC code'],['upi_id','UPI ID (optional)']].map(([k,label])=><Field key={k} label={label} value={emergencyBankForm[k]} onChangeText={v=>setEmergencyBankForm(old=>({...old,[k]:v}))}/>)}<Button title="Add bank account" onPress={addEmergencyBank}/></Card>
          <Heading eyebrow="BUY AED HISTORY" title="Your Buy AED history" subtitle="Only Emergency AED purchase orders and their delivery status are shown here."/>
          {emergencyOrders.map(o=><Card key={o.id}><Text style={styles.detailTitle}>{o.reference}</Text><Text style={styles.detailHint}>{emergencyOrderProfiles[o.user_id]?.full_name||emergencyOrderProfiles[o.user_id]?.email||o.user_id} · {emergencyOrderProfiles[o.user_id]?.phone||''}</Text><Text style={styles.detailHint}>INR {Number(o.inr_amount).toLocaleString()} ÷ {o.price_inr_per_aed} = AED {Number(o.aed_amount).toFixed(2)} · {o.status}</Text><Text style={styles.detailHint}>Payment reference: {o.payment_reference||'Not submitted'}</Text>{o.status==='payment_submitted'&&<><Button title="Mark under review" secondary onPress={()=>updateEmergencyOrder(o,'under_review')}/><Button title="Payment verified · AED ready" onPress={()=>updateEmergencyOrder(o,'aed_ready')}/></>}{o.status==='aed_ready'&&<Button title={emergencyDeliveryBusyId===o.id?'Processing delivery…':'Confirm AED delivered'} disabled={Boolean(emergencyDeliveryBusyId)} onPress={()=>updateEmergencyOrder(o,'delivered')}/> }</Card>)}
        </>:kyc?.status==='approved'&&['india','indian'].includes(String(kyc?.nationality||'').trim().toLowerCase())?<>
          <Card><Text style={styles.cardTitle}>Buy AED with INR</Text><Text style={styles.body}>1 AED = ₹{Number(emergencySettings?.price_inr_per_aed||0).toLocaleString('en-IN',{maximumFractionDigits:4})}</Text><Field label="INR amount to pay" value={emergencyInr} onChangeText={setEmergencyInr} keyboardType="decimal-pad"/><Text style={styles.detailHint}>Estimated AED: {Number(emergencyInr)>0&&Number(emergencySettings?.price_inr_per_aed)>0?(Number(emergencyInr)/Number(emergencySettings.price_inr_per_aed)).toFixed(2):'—'}</Text><Text style={styles.label}>CHOOSE RECEIVING ACCOUNT</Text>{emergencyAccounts.map(a=><Pressable key={a.id} onPress={()=>setEmergencyAccountId(a.id)} style={[styles.countryPill,emergencyAccountId===a.id&&styles.countryPillActive]}><Text>{a.bank_name} · {a.account_number}</Text></Pressable>)}{emergencyAccounts.filter(a=>a.id===emergencyAccountId).map(a=><View key={a.id} style={styles.paymentDetails}><DetailLine label="Account holder" value={a.account_holder_name}/><DetailLine label="Account number" value={a.account_number}/><DetailLine label="IFSC" value={a.ifsc_code||'—'}/><DetailLine label="UPI ID" value={a.upi_id||'—'}/></View>)}<Button title="Create AED buy order" onPress={createEmergencyOrder} disabled={!emergencySettings?.is_enabled||!emergencyAccounts.length||busyAction}/></Card>
          <Heading eyebrow="BUY AED HISTORY" title="Your Buy AED history" subtitle="Only Emergency AED purchase orders and their delivery status are shown here."/>
          {emergencyOrders.map(o=><Card key={o.id}><Text style={styles.detailTitle}>{o.reference}</Text><Text style={styles.detailHint}>INR {Number(o.inr_amount).toLocaleString()} at {o.price_inr_per_aed} = AED {Number(o.aed_amount).toFixed(2)} · {o.status}</Text><Text style={styles.detailHint}>Pay to: {o.collection_bank_name} · {o.collection_account_holder_name} · {o.collection_account_number} · IFSC {o.collection_ifsc_code||'—'} · UPI {o.collection_upi_id||'—'}</Text>{o.status==='awaiting_payment'&&<><Field label="UPI / bank payment reference" value={emergencyPaymentRefs[o.id]||''} onChangeText={v=>setEmergencyPaymentRefs(old=>({...old,[o.id]:v}))}/><Button title="I have paid INR" onPress={()=>submitEmergencyPayment(o)}/></>}</Card>)}
        </>:<Card><Text style={styles.body}>This service is available only to customers with Indian nationality and approved KYC.</Text></Card>}
      </>}
      {tab==='Notifications' && <>
        <Heading eyebrow="ACCOUNT UPDATES" title="Notifications" subtitle="Updates on your KYC, deposits and transfer progress."/>
        <Card><Text style={styles.detailTitle}>Phone notifications: {notificationPermission.toUpperCase()}</Text><Text style={styles.detailHint}>Allow notifications to receive transfer updates even when Dubai Exchange is closed.</Text>{notificationPermission!=='granted'?<Button title="Open notification settings" secondary onPress={()=>Linking.openSettings()}/>:<Text style={{color:'#167447',fontWeight:'800',marginTop:8}}>Push alerts are enabled on this device.</Text>}</Card>
        {notifications.length?notifications.map(item=><Pressable key={item.id} onPress={async()=>{if(!item.read_at){await supabase.from('app_notifications').update({read_at:new Date().toISOString()}).eq('id',item.id);setNotifications(list=>list.map(x=>x.id===item.id?{...x,read_at:new Date().toISOString()}:x));}}}><Card style={{borderWidth:item.read_at?0:1,borderColor:GOLD}}><Text style={styles.detailTitle}>{item.title}</Text><Text style={styles.detailHint}>{item.body}</Text><Text style={styles.detailHint}>{new Date(item.created_at).toLocaleString()}</Text><Text style={{fontSize:10,color:GOLD,fontWeight:'900',marginTop:6}}>{item.read_at?'READ':'NEW · TAP TO MARK READ'}</Text></Card></Pressable>):<Empty text="No notifications yet. Updates will appear here."/>}
      </>}
      {tab==='Approve KYC' && isAdmin && <>
        <Heading eyebrow="ADMIN OPERATIONS" title={`Approve KYC (${adminKycs.length})`} subtitle="Review customer identity submissions and make a decision."/>
        <Button title="Refresh KYC queue" secondary onPress={loadAdminQueues}/>
        {adminKycs.length?adminKycs.map(item=><Card key={item.id}>
          <Text style={styles.detailTitle}>{item.full_name} · {item.status}</Text>
          <Text style={styles.detailHint}>{item.nationality} · {item.id_type} · {item.id_number}</Text>
          <Text style={styles.detailHint}>Identity document: {item.document_path?'Uploaded':'Not attached'}</Text>
          {adminKycDocs[item.id] ? <Button title="Open identity document" secondary onPress={()=>Linking.openURL(adminKycDocs[item.id])}/> : null}
          {item.status==='pending'&&<>
            <Button title="Approve KYC" onPress={()=>adminKycAction(item,'approved')}/>
            <Button title="Reject KYC" secondary onPress={()=>adminKycAction(item,'rejected')}/>
          </>}
        </Card>):<Empty text="No KYC submissions waiting for review."/>}
      </>}
      {tab==='Verify Deposits' && isAdmin && <>
        <Heading eyebrow="ADMIN OPERATIONS" title={`Verify Deposits (${adminFunds.length})`} subtitle="Review payment references and receipts before crediting customer wallets."/>
        <Button title="Refresh deposit queue" secondary onPress={loadAdminQueues}/>
        {adminFunds.length?adminFunds.map(item=><Card key={item.id}>
          <Text style={styles.detailTitle}>{item.reference_code||item.id} · {item.status}</Text>
          <Text style={styles.detailHint}>Customer: {adminProfiles[item.user_id]?.full_name||item.user_id}</Text>
          <Text style={styles.detailHint}>AED {Number(item.amount).toFixed(2)} · {item.funding_method}</Text>
          <Text style={styles.detailHint}>Reference: {item.reference_note||'Not provided'}</Text>
          <Text style={styles.detailHint}>Receipt: {item.proof_path?'Uploaded':'Not attached'}</Text>
          {adminFundProofs[item.id] ? <Button title="Open payment receipt" secondary onPress={()=>Linking.openURL(adminFundProofs[item.id])}/> : null}
          {['pending','under_review'].includes(item.status)&&<>
            <Button title="Mark under review" secondary onPress={()=>adminFundAction(item,'under_review')}/>
            <Button title="Verify payment & credit wallet" onPress={()=>adminFundAction(item,'accepted')}/>
            <Button title="Reject deposit" secondary onPress={()=>adminFundAction(item,'rejected')}/>
          </>}
        </Card>):<Empty text="No deposits waiting for verification."/>}
      </>}
      {tab==='Compliance Review' && isAdmin && <>
        <Heading eyebrow="ADMIN CONTROL" title={`Compliance Review (${adminTransfers.filter(x=>!['paid','completed','rejected','cancelled','refunded'].includes(x.status)).length})`} subtitle="Complete the manual compliance checklist before confirming payout. Record screening results from your authorised screening source."/>
        <Card style={{backgroundColor:'#FFF7E8'}}>
          <Text style={{color:'#805A20',fontWeight:'900'}}>MANUAL SCREENING REQUIRED</Text>
          <Text style={styles.detailHint}>This checklist records your team's review. It does not perform automatic sanctions, PEP or adverse-media screening.</Text>
        </Card>
        {adminTransfers.filter(x=>!['paid','completed','rejected','cancelled','refunded'].includes(x.status)).map(item=>{
          const review=adminCompliance.find(x=>x.transfer_id===item.id);
          const flags=[['identity_verified','Identity verified'],['beneficiary_details_verified','Beneficiary details verified'],['source_of_funds_verified','Source of funds verified'],['transfer_purpose_verified','Transfer purpose verified']];
          const results=[['sanctions_result','Sanctions'],['pep_result','PEP'],['adverse_media_result','Adverse media']];
          const values=['not_checked','clear','potential_match','confirmed_match','unable_to_check'];
          const canClear=review && flags.every(([key])=>review[key]) && results.every(([key])=>review[key]==='clear') && ['low','medium'].includes(review.risk_rating);
          return <Card key={item.id}>
            <Text style={styles.detailTitle}>{item.reference} · AED {Number(item.send_amount).toFixed(2)}</Text>
            <Text style={styles.detailHint}>Customer: {adminProfiles[item.user_id]?.full_name||item.user_id} · Status: {item.status}</Text>
            <Text style={styles.detailHint}>Beneficiary: {adminBeneficiaries[item.beneficiary_id]?.full_name||'Details unavailable'} · {adminBeneficiaries[item.beneficiary_id]?.bank_name||'Bank not available'}</Text>
            {!review ? <Button title="Start compliance review" onPress={()=>createComplianceReview(item)}/> : <>
              {flags.map(([key,label])=><Pressable key={key} onPress={()=>saveComplianceField(review,{[key]:!review[key]})} style={{paddingVertical:11,borderBottomWidth:1,borderBottomColor:'#E9ECE8',flexDirection:'row',justifyContent:'space-between'}}>
                <Text style={styles.body}>{label}</Text><Text style={{fontWeight:'900',color:review[key]?'#167447':'#9B4B32'}}>{review[key]?'VERIFIED ✓':'NOT VERIFIED'}</Text>
              </Pressable>)}
              {results.map(([key,label])=><View key={key} style={{marginTop:13}}>
                <Text style={styles.label}>{label.toUpperCase()} SCREENING RESULT</Text>
                <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>
                  {values.map(value=><Pressable key={value} onPress={()=>saveComplianceField(review,{[key]:value})} style={{paddingHorizontal:9,paddingVertical:8,borderRadius:8,borderWidth:1,borderColor:review[key]===value?GOLD:'#DDE2DD',backgroundColor:review[key]===value?'#F7F1E5':'#FFFFFF'}}>
                    <Text style={{fontSize:10,fontWeight:'800',color:NAVY}}>{value.replaceAll('_',' ')}</Text>
                  </Pressable>)}
                </View>
              </View>)}
              <View style={{marginTop:14}}>
                <Text style={styles.label}>RISK RATING</Text><View style={{flexDirection:'row',gap:8}}>
                  {['low','medium','high','unassessed'].map(value=><Pressable key={value} onPress={()=>saveComplianceField(review,{risk_rating:value})} style={{padding:10,borderRadius:8,borderWidth:1,borderColor:review.risk_rating===value?GOLD:'#DDE2DD',backgroundColor:review.risk_rating===value?'#F7F1E5':'#FFFFFF'}}><Text style={{fontSize:11,fontWeight:'800',color:NAVY}}>{value.toUpperCase()}</Text></Pressable>)}
                </View>
              </View>
              <Field label="Compliance review notes" value={complianceNotes[review.id]??review.review_notes??''} onChangeText={v=>setComplianceNotes(old=>({...old,[review.id]:v}))} multiline/>
              <Button title="Save review notes" secondary onPress={()=>saveComplianceField(review,{review_notes:complianceNotes[review.id]??review.review_notes??''})}/>
              <Text style={styles.detailHint}>Current decision: {review.decision} · Last screened: {new Date(review.screened_at).toLocaleString()}</Text>
              <Button title="Clear compliance review" disabled={!canClear} onPress={()=>saveComplianceField(review,{decision:'cleared',review_notes:complianceNotes[review.id]??review.review_notes??''})}/>
              <Button title="Place on hold" secondary onPress={()=>saveComplianceField(review,{decision:'hold',review_notes:complianceNotes[review.id]??review.review_notes??''})}/>
              <Button title="Escalate for further review" secondary onPress={()=>saveComplianceField(review,{decision:'escalated',review_notes:complianceNotes[review.id]??review.review_notes??''})}/>
              <Button title="Reject compliance review" secondary onPress={()=>saveComplianceField(review,{decision:'rejected',review_notes:complianceNotes[review.id]??review.review_notes??''})}/>
            </>}
          </Card>;
        })}
      </>}
      {tab==='Review Transfers' && isAdmin && <>
        <Heading eyebrow="ADMIN OPERATIONS" title={`Review Transfers (${adminTransfers.length})`} subtitle="Review remittance requests and confirm payout only after the recipient has been paid."/>
        <Button title="Refresh transfer queue" secondary onPress={loadAdminQueues}/>
        {adminTransfers.length?adminTransfers.map(item=><Card key={item.id}>
          <Text style={styles.detailTitle}>{item.reference} · {item.status}</Text>
          <Text style={styles.detailHint}>Customer: {adminProfiles[item.user_id]?.full_name||item.user_id}</Text>
          <Text style={styles.detailHint}>AED {Number(item.send_amount).toFixed(2)} → {Number(item.receive_amount).toLocaleString()} {item.receive_currency} · Fee AED {Number(item.fee||0).toFixed(2)}</Text>
          <Text style={styles.detailHint}>Beneficiary: {adminBeneficiaries[item.beneficiary_id]?.full_name||'Details unavailable'}</Text>
          <Text style={styles.detailHint}>Bank: {adminBeneficiaries[item.beneficiary_id]?.bank_name||'—'} · Account: {adminBeneficiaries[item.beneficiary_id]?.account_or_wallet||'—'}</Text>
          {['pending','under_review'].includes(item.status)&&<Button title="Move to processing" onPress={()=>adminTransferAction(item,'processing')}/>}
          {['pending','under_review','processing'].includes(item.status)&&<>
            <Field label="Actual payout UTR / reference" value={adminRefs[item.id]||''} onChangeText={v=>setAdminRefs(p=>({...p,[item.id]:v}))}/>
            <Field label="Payout evidence note" value={adminNotes[item.id]||''} onChangeText={v=>setAdminNotes(p=>({...p,[item.id]:v}))} multiline/>
            <Button title="Confirm payout delivered" onPress={()=>adminPayoutAction(item)}/>
            <Button title="Reject & release wallet hold" secondary onPress={()=>adminTransferAction(item,'rejected')}/>
          </>}
        </Card>):<Empty text="No transfers waiting for verification."/>}
      </>}
      {tab==='Home' && <>
        <View style={styles.heroCard}><Text style={styles.eyebrow}>AVAILABLE WALLET BALANCE</Text><Pressable onPress={()=>setTab('Wallet')} accessibilityRole="button" accessibilityLabel="Open main wallet statement"><Text style={styles.heroBalance}>AED {Number(wallet?.balance || 0).toLocaleString('en-AE',{minimumFractionDigits:2,maximumFractionDigits:2})}</Text><Text style={styles.heroCaption}>Tap balance to view your full wallet statement</Text></Pressable><View style={styles.heroActions}><Pressable style={styles.heroAction} onPress={()=>setTab('Send')}><Text style={styles.heroActionText}>↗  Send money</Text></Pressable><Pressable style={styles.heroAction} onPress={()=>setTab('Wallet')}><Text style={styles.heroActionText}>＋  Add funds</Text></Pressable></View></View>
        <View style={{backgroundColor:'#1D2B27',borderColor:'#80683D',borderWidth:1,borderRadius:12,overflow:'hidden',paddingVertical:11,marginBottom:18}}><Animated.View style={{flexDirection:'row',width:1900,transform:[{translateX:tickerAnim.interpolate({inputRange:[0,1],outputRange:[360,-1500]})}]}}>{[0,1].map(copy=><View key={copy} style={{flexDirection:'row'}}>{['INR','PKR','NPR','BDT','EGP','PHP','LKR','IDR','THB','VND','UGX','GHS','KES','MAD'].map(code=><Text key={code} style={{color:'#F4E5C3',fontSize:12,fontWeight:'800',marginRight:22}}>{'AED → '+code+'  '+(tickerRates[code] ? tickerRates[code].toFixed(4) : 'Loading…')}</Text>)}</View>)}</Animated.View></View><Text style={{color:'#9DA9A2',fontSize:10,marginTop:-10,marginBottom:14}}>TEST REFERENCE RATES · Not valid for customer transfers · {tickerUpdatedAt ? 'Provider data '+tickerUpdatedAt.toLocaleString() : 'Waiting for test feed setup'}</Text><Heading eyebrow="YOUR ACCOUNT" title={'Hello, '+(profile?.full_name?.split(' ')[0] || 'there')} subtitle="Here is your account at a glance."/>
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
          <Field label="YOU SEND (AED · 200–5,000)" value={sendAmount} onChangeText={value=>setSendAmount(value.replace(/[^0-9.]/g,'').replace(/(\..*)\./g,'$1').slice(0,12))} keyboardType="decimal-pad"/>
          <Text style={styles.detailHint}>Available wallet: AED {walletBalance.toFixed(2)} · Maximum send amount: AED {maxSendAmount.toFixed(2)}. Send AED 200–5,000; AED 10 fee on AED 200–799, no fee on AED 800–5,000.</Text>
          <View style={styles.summary}><Text style={styles.summaryLine}>Exchange rate <Text style={styles.summaryBold}>{rate ? '1 AED = '+Number(rate.rate).toLocaleString()+' '+rate.to_currency : 'Unavailable'}</Text></Text><Text style={styles.summaryLine}>Transfer fee incl. VAT <Text style={styles.summaryBold}>AED {fee.toFixed(2)}</Text></Text><Text style={styles.summaryLine}>Recipient gets <Text style={styles.summaryBold}>{receive.toLocaleString('en-AE',{maximumFractionDigits:2})} {rate?.to_currency || ''}</Text></Text><View style={styles.summaryDivider}/><Text style={styles.summaryTotal}>Total wallet deduction: AED {(amountNum+fee).toFixed(2)}</Text></View>
          <Button title="Use maximum available amount" secondary onPress={()=>setSendAmount(maxSendAmount.toFixed(2))} disabled={maxSendAmount<200}/>
          <Button title="Submit transfer for admin review" onPress={submitTransfer} disabled={maxSendAmount<200}/>
          <Text style={styles.disclaimer}>Your send amount plus any applicable fee is reserved when submitted. AED 10 fee applies to AED 200–799; AED 800–5,000 is fee-free. An administrator reviews the request in the admin app.</Text></Card>
        </>}
        <Card><Text style={styles.cardTitle}>Need a recipient?</Text><Text style={styles.body}>You can add a beneficiary in your Profile once your KYC is approved.</Text><Button title="Manage beneficiaries" secondary onPress={()=>setTab('Profile')}/></Card>
      </>}
      {tab==='Wallet' && <>
        <Heading eyebrow="YOUR MONEY" title="Main balance & deposits" subtitle="Your main balance statement combines all wallet credits and debits in one place."/>
        <Button title="View Buy AED history" secondary onPress={()=>setTab('Buy AED History')}/>
        <View style={styles.heroCard}><Text style={styles.eyebrow}>WALLET BALANCE</Text><Text style={styles.heroBalance}>AED {Number(wallet?.balance || 0).toLocaleString('en-AE',{minimumFractionDigits:2,maximumFractionDigits:2})}</Text><Text style={styles.heroCaption}>Available wallet balance</Text></View>
        <Card><Text style={styles.cardTitle}>Add money to your wallet</Text><Text style={styles.body}>Choose a payment method to view its recipient details and instructions. Deposits: AED 200–5,000.</Text><Field label="AMOUNT (AED)" value={fundAmount} onChangeText={setFundAmount} keyboardType="decimal-pad"/><Text style={styles.label}>SELECT PAYMENT METHOD</Text><View style={styles.countryGrid}>{FUNDING_METHODS.map(([v,l])=><Pressable key={v} onPress={()=>{setFundMethod(v);setFundReceipt(null);}} style={[styles.countryPill,fundMethod===v && styles.countryPillActive]}><Text style={{color:fundMethod===v?NAVY:'#344238',fontWeight:fundMethod===v?'900':'700'}}>{l}</Text></Pressable>)}</View>{fundMethod && FUNDING_DETAILS[fundMethod] ? <View style={styles.paymentDetails}><Text style={styles.paymentTitle}>{FUNDING_DETAILS[fundMethod].title}</Text>{FUNDING_DETAILS[fundMethod].rows.map(([label,value])=><DetailLine key={label} label={label} value={value}/>)}<Text style={FUNDING_DETAILS[fundMethod].warning?styles.paymentWarning:styles.paymentNote}>{FUNDING_DETAILS[fundMethod].note}</Text></View> : null}<Field label="PAYMENT REFERENCE (OPTIONAL)" value={fundReference} onChangeText={setFundReference}/>{['enbd_cash','eib_cash','adib_cash','adcb_cash','mbank_fab_cash'].includes(fundMethod) ? <Button title={fundReceipt ? 'Receipt attached: '+fundReceipt.name : 'Attach cash deposit receipt (required)'} secondary onPress={chooseFundReceipt}/> : null}<Button title={busyAction?'Please wait…':['mbank_fab_cash','botim_p2p','tabby_cash_p2p'].includes(fundMethod)?'Instructions unavailable':'Submit deposit request'} onPress={submitFunds} disabled={busyAction || ['mbank_fab_cash','botim_p2p','tabby_cash_p2p'].includes(fundMethod)}/><Text style={styles.disclaimer}>Funds are not credited until an administrator verifies and approves your deposit request.</Text></Card>
        <Heading eyebrow="DEPOSIT TRACKING" title="Your deposit requests"/>{fundRequests.length ? fundRequests.map(f=><View key={f.id} style={styles.listRow}><View style={{flex:1}}><Text style={styles.rowTitle}>AED {Number(f.amount).toFixed(2)}</Text><Text style={styles.rowSub}>{f.reference_code} · {new Date(f.created_at).toLocaleDateString()}</Text></View><StatusPill status={f.status}/></View>) : <Empty text="No deposit requests yet."/>}
        <Heading eyebrow="MAIN BALANCE STATEMENT" title="All incoming and outgoing transactions" subtitle="This statement includes wallet credits and debits from every supported activity."/>{walletHistory.length ? walletHistory.map(x=><View key={x.id} style={styles.listRow}><View style={{flex:1}}><Text style={styles.rowTitle}>{x.description || x.transaction_type}</Text><Text style={styles.rowSub}>{x.reference_code || '—'} · {new Date(x.created_at).toLocaleDateString()}</Text></View><Text style={[styles.ledgerAmount,{color:x.transaction_type==='credit'?'#247A55':'#A94D42'}]}>{x.transaction_type==='credit'?'+':'−'} AED {Number(x.amount).toFixed(2)}</Text></View>) : <Empty text="Wallet entries will appear here."/>}
      </>}
      {tab==='Buy AED History' && <>
        <Heading eyebrow="SEPARATE PURCHASE HISTORY" title="Buy AED history" subtitle="Only your Emergency AED buy orders appear here. Wallet deposits and remittance transfers are not included."/>
        {emergencyOrders.length ? emergencyOrders.map(o=><Card key={o.id}><Text style={styles.detailTitle}>{o.reference}</Text><Text style={styles.detailHint}>INR {Number(o.inr_amount).toLocaleString()} at {o.price_inr_per_aed} = AED {Number(o.aed_amount).toFixed(2)}</Text><Text style={styles.detailHint}>Payment reference: {o.payment_reference||'Not submitted'}</Text><StatusPill status={o.status}/><Text style={styles.detailHint}>{new Date(o.created_at).toLocaleString()}</Text></Card>) : <Empty text="You have no Buy AED orders yet."/>}
      </>}
      {tab==='Activity' && <>
        <Heading eyebrow="TRANSFER HISTORY" title="Transfers" subtitle="Only your remittance transfers appear here. Wallet deposits and Buy AED orders are shown in their own histories."/>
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
          <Button title={busyAction?"Uploading…":"Submit KYC"} onPress={uploadKyc} disabled={busyAction}/>
        </>}</Card>
        <Card><Text style={styles.cardTitle}>Beneficiary management</Text>{kyc?.status==='approved' ? <>
          <Field label="Beneficiary full name" value={beneName} onChangeText={setBeneName}/>
          <Text style={styles.label}>COUNTRY</Text><View style={styles.countryGrid}>{CURRENCIES.map(c=><Pressable key={c.code} onPress={()=>{setSelectedCountry(c.country);setBeneBank('');}} style={[styles.countryPill,selectedCountry===c.country && styles.countryPillActive]}><Text>{c.flag} {c.country}</Text></Pressable>)}</View>
          <Text style={styles.label}>PAYOUT TYPE</Text><View style={styles.countryGrid}>{[['bank','Bank account'],['wallet','Mobile wallet']].map(([v,label])=><Pressable key={v} onPress={()=>{setBeneType(v);setBeneBank('');}} style={[styles.countryPill,beneType===v&&styles.countryPillActive]}><Text>{label}</Text></Pressable>)}</View>
          <Text style={styles.label}>{beneType==='wallet'?'WALLET PROVIDER':'BANK NAME'}</Text><View style={styles.countryGrid}>{payoutInstitutions.filter(x=>x.country===selectedCountry&&(beneType==='wallet'?x.institution_type==='wallet'||x.institution_type==='upi':x.institution_type==='bank')).map(x=><Pressable key={x.id} onPress={()=>setBeneBank(x.name)} style={[styles.countryPill,beneBank===x.name&&styles.countryPillActive]}><Text>{x.name}</Text></Pressable>)}</View>
          <Field label="Account holder name" value={beneAccountHolder} onChangeText={setBeneAccountHolder}/>
          {beneType==='bank'?<><Field label="Account number" value={beneAccount} onChangeText={setBeneAccount}/><Field label="IBAN (where applicable)" value={beneIban} onChangeText={setBeneIban}/><Field label="Recipient mobile number (optional)" value={beneMobile} onChangeText={setBeneMobile} keyboardType="phone-pad"/><Field label="Branch name (optional)" value={beneBranch} onChangeText={setBeneBranch}/><Field label="IFSC / routing / branch code" value={beneRouting} onChangeText={setBeneRouting}/></>:<><Field label="Registered mobile number" value={beneMobile} onChangeText={setBeneMobile} keyboardType="phone-pad"/><Field label="Wallet ID / UPI ID (if applicable)" value={beneWalletId} onChangeText={setBeneWalletId}/></>}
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
          <DetailLine label="Date submitted" value={selectedTransfer.created_at?new Date(selectedTransfer.created_at).toLocaleString():'—'}/><DetailLine label="Maximum completion time" value={'Within 4 hours · '+new Date(selectedTransfer.expected_completion_at||new Date(new Date(selectedTransfer.created_at).getTime()+4*60*60*1000)).toLocaleString()}/>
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
          <Text style={styles.detailHint}>The expected processing time is up to 4 hours after successful verification. Actual completion depends on receiving-country payout-partner processing. Status and payout reference are refreshed when operations records a decision or settlement.</Text>
          <Button title="Close details" secondary onPress={()=>setSelectedTransfer(null)}/>
        </ScrollView>}
      </View></View>
    </Modal>
    <View style={styles.tabBar}>{tabs.map(t=><Pressable key={t} onPress={()=>setTab(t)} style={styles.tabItem}><Text style={[styles.tabIcon,tab===t && {color:GOLD}]}>{({Home:'⌂',Send:'↗',Wallet:'▣',Activity:'◷',Notifications:'♢',Profile:'◉',Admin:'⚙'})[t] || '•'}</Text><Text style={[styles.tabLabel,tab===t && {color:GOLD}]}>{t}</Text></Pressable>)}</View>
  </SafeAreaView>;
}

function StatusPill({status}) {
  const color = ['approved','paid','accepted','credit','completed'].includes(status) ? '#247A55' : ['rejected','cancelled'].includes(status) ? '#B54C43' : '#9B742B';
  return <View style={[styles.statusPill,{backgroundColor:color+'18'}]}><Text style={{color,fontWeight:'800',fontSize:11,textTransform:'capitalize'}}>{String(status||'pending').replaceAll('_',' ')}</Text></View>;
}
function TransferRow({item,onPress}) {
  return <Pressable onPress={onPress} style={styles.transferCard}><View style={styles.transferTop}><Text style={styles.rowTitle}>{item.reference}</Text><StatusPill status={item.status}/></View><Text style={styles.rowSub}>{item.receive_currency} · Within 4 hours · {new Date(item.created_at).toLocaleDateString()} · Tap for details</Text><View style={styles.transferBottom}><Text style={styles.transferSend}>AED {Number(item.send_amount).toFixed(2)}</Text><Text style={styles.transferReceive}>→ {Number(item.receive_amount).toLocaleString()} {item.receive_currency}</Text></View></Pressable>;
}
function DetailLine({label,value}) { return <View style={styles.detailLine}><Text style={styles.detailLabel}>{label}</Text><Text style={styles.detailValue}>{String(value??'—')}</Text></View>; }
function Empty({text}) { return <View style={styles.empty}><Text style={styles.emptyText}>{text}</Text></View>; }

const styles = StyleSheet.create({
  detailBackdrop:{flex:1,backgroundColor:'#0009',justifyContent:'flex-end'},detailSheet:{maxHeight:'92%',backgroundColor:'#fff',borderTopLeftRadius:24,borderTopRightRadius:24,padding:20},detailHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:16},detailTitle:{fontSize:19,fontWeight:'900',color:NAVY},detailClose:{width:36,height:36,borderRadius:18,backgroundColor:'#F1F2EF',alignItems:'center',justifyContent:'center'},detailStatus:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',padding:13,backgroundColor:'#F7F4EC',borderRadius:12,marginBottom:12},detailSection:{fontSize:10,fontWeight:'900',letterSpacing:1.2,color:'#A07B3C',marginTop:18,marginBottom:7},detailLine:{paddingVertical:10,borderBottomWidth:1,borderBottomColor:'#ECEEEA'},detailLabel:{fontSize:10,color:MUTED,fontWeight:'800',marginBottom:4},detailValue:{fontSize:13,color:NAVY,fontWeight:'800'},detailHint:{fontSize:11,color:MUTED,lineHeight:17,marginTop:14,marginBottom:4},paymentDetails:{backgroundColor:'#F7F5EF',borderRadius:16,padding:14,marginTop:8,borderWidth:1,borderColor:'#E9E1CF'},paymentTitle:{fontSize:14,fontWeight:'900',color:NAVY,marginBottom:4},paymentNote:{fontSize:11,color:'#58665F',lineHeight:17,marginTop:12},paymentWarning:{fontSize:11,color:'#9B4B32',lineHeight:17,marginTop:12,fontWeight:'800'},
  safe:{flex:1,backgroundColor:'#0B1426'},
  splashScreen:{flex:1,backgroundColor:NAVY,alignItems:'center',justifyContent:'center'},
  splashCenter:{alignItems:'center',justifyContent:'center'},
  splashLogo:{width:112,height:112,borderRadius:32,backgroundColor:'#1D2B27',borderWidth:2,borderColor:GOLD,alignItems:'center',justifyContent:'center',shadowColor:GOLD,shadowOpacity:.28,shadowRadius:18,shadowOffset:{width:0,height:0},elevation:8},
  splashLogoText:{color:GOLD,fontSize:42,fontWeight:'900',letterSpacing:-2},
  splashTitle:{textAlign:'center',color:'#fff',fontSize:21,fontWeight:'900',letterSpacing:1.4,marginTop:24},
  splashSubtitle:{textAlign:'center',color:'#AEB8B3',fontSize:12,marginTop:9,letterSpacing:.3},
  authWrap:{flex:1,justifyContent:'center',padding:22,backgroundColor:NAVY},
  brandMark:{width:56,height:56,borderRadius:18,backgroundColor:'#1D2B27',borderWidth:1,borderColor:GOLD,alignItems:'center',justifyContent:'center',alignSelf:'center'},
  brandText:{color:GOLD,fontSize:22,fontWeight:'900'},brandTitle:{textAlign:'center',color:'#fff',fontSize:22,fontWeight:'900',letterSpacing:1,marginTop:14},
  authSub:{textAlign:'center',color:'#AEB8B3',marginTop:8},authFoot:{textAlign:'center',color:'#82908A',fontSize:11,lineHeight:17,marginTop:22},
  card:{backgroundColor:'#FFFFFF',borderRadius:22,padding:19,marginBottom:16,borderWidth:1,borderColor:'#E8E4DA',shadowColor:'#101A18',shadowOpacity:.045,shadowRadius:12,shadowOffset:{width:0,height:5},elevation:2},eyebrow:{color:'#A07B3C',fontSize:10,fontWeight:'900',letterSpacing:1.5,marginBottom:8},
  heading:{fontSize:25,fontWeight:'900',color:'#15211D',letterSpacing:-.6},subheading:{fontSize:13,color:MUTED,marginTop:6,lineHeight:19},
  field:{marginTop:13},label:{fontSize:10,fontWeight:'900',color:'#66736D',letterSpacing:1,marginBottom:7},
  input:{backgroundColor:'#F5F6F3',borderWidth:1,borderColor:'#E7EAE5',borderRadius:12,paddingHorizontal:13,paddingVertical:13,color:'#15211D',fontSize:14},
  button:{backgroundColor:NAVY,borderRadius:13,paddingVertical:15,paddingHorizontal:16,alignItems:'center',marginTop:14},
  buttonSecondary:{backgroundColor:'#F4F1E9',borderWidth:1,borderColor:'#E9DFC9'},buttonText:{color:'#fff',fontSize:13,fontWeight:'900'},
  switchText:{color:'#8B682F',fontSize:13,fontWeight:'800',textAlign:'center'},
  topHeader:{height:78,paddingHorizontal:20,flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:'#0B1426',borderBottomWidth:1,borderColor:'#24324A'},
  headerEyebrow:{color:GOLD,fontSize:9,fontWeight:'900',letterSpacing:2},headerTitle:{color:'#fff',fontSize:20,fontWeight:'900',marginTop:2},
  headerAvatar:{width:38,height:38,borderRadius:13,backgroundColor:'#263630',alignItems:'center',justifyContent:'center'},
  scroll:{flex:1,backgroundColor:'#F2F0EA'},content:{padding:18,paddingBottom:30},
  heroCard:{backgroundColor:'#101E35',borderRadius:24,padding:23,marginBottom:22,borderWidth:1,borderColor:'#35445B'},
  heroBalance:{fontSize:32,color:'#fff',fontWeight:'900',letterSpacing:-1},heroCaption:{color:'#AEB8B3',fontSize:12,marginTop:4},
  heroActions:{flexDirection:'row',gap:9,marginTop:20},heroAction:{backgroundColor:'#293A33',paddingVertical:11,paddingHorizontal:13,borderRadius:12},
  heroActionText:{color:'#fff',fontSize:12,fontWeight:'800'},statRow:{flexDirection:'row',gap:10,marginBottom:23},
  statCard:{flex:1,marginBottom:0},statLabel:{fontSize:9,color:MUTED,fontWeight:'900',letterSpacing:1},statValue:{fontSize:17,fontWeight:'900',color:NAVY,marginTop:9,textTransform:'capitalize'},
  cardTitle:{fontSize:16,fontWeight:'900',color:NAVY,marginBottom:10},body:{fontSize:13,color:MUTED,lineHeight:20,marginTop:8},
  countryGrid:{flexDirection:'row',flexWrap:'wrap',gap:8,marginVertical:10},countryPill:{paddingVertical:10,paddingHorizontal:12,borderRadius:13,backgroundColor:'#F4F5F3',borderWidth:1,borderColor:'#E2E6E1'},
  countryPillActive:{backgroundColor:'#F8EED8',borderColor:GOLD,borderWidth:1.5},beneficiary:{padding:12,borderWidth:1,borderColor:'#E6EAE4',borderRadius:12,marginTop:8},
  beneficiaryActive:{borderColor:GOLD,backgroundColor:'#FBF7ED'},beneName:{fontWeight:'900',color:NAVY},beneMeta:{fontSize:11,color:MUTED,marginTop:4},
  summary:{backgroundColor:'#F6F7F4',borderRadius:14,padding:14,marginTop:16},summaryLine:{fontSize:12,color:MUTED,marginVertical:5},
  summaryBold:{color:NAVY,fontWeight:'800'},summaryDivider:{height:1,backgroundColor:'#E1E5DF',marginVertical:8},summaryTotal:{fontSize:15,fontWeight:'900',color:NAVY},
  disclaimer:{fontSize:10,color:'#89938E',lineHeight:15,marginTop:12},statusPill:{alignSelf:'flex-start',paddingHorizontal:9,paddingVertical:6,borderRadius:30},
  listRow:{flexDirection:'row',alignItems:'center',paddingVertical:13,borderBottomWidth:1,borderBottomColor:'#E8EBE6'},
  rowTitle:{fontSize:13,fontWeight:'900',color:NAVY},rowSub:{fontSize:10,color:MUTED,marginTop:4},ledgerAmount:{fontSize:12,fontWeight:'900'},
  transferCard:{backgroundColor:'#fff',borderRadius:16,padding:15,marginBottom:10},transferTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8},
  transferBottom:{flexDirection:'row',justifyContent:'space-between',marginTop:14,alignItems:'center'},transferSend:{fontWeight:'900',color:NAVY,fontSize:13},transferReceive:{fontWeight:'900',color:'#2E7056',fontSize:12},
  empty:{backgroundColor:'#fff',padding:18,borderRadius:14,marginBottom:12},emptyText:{fontSize:12,color:MUTED},
  tabBar:{height:72,backgroundColor:'#0B1426',flexDirection:'row',alignItems:'center',justifyContent:'space-around',paddingBottom:6,borderTopWidth:1,borderTopColor:'#26344A'},
  tabItem:{alignItems:'center',justifyContent:'center',flex:1,minWidth:0},tabIcon:{fontSize:20,color:'#819089'},tabLabel:{fontSize:9,color:'#9AA7BA',marginTop:3,fontWeight:'800'},
  footerNote:{textAlign:'center',color:'#929B96',fontSize:10,marginVertical:20},message:{backgroundColor:'#FBEED2',padding:10},messageText:{color:'#7B5C21',fontSize:11},
});
