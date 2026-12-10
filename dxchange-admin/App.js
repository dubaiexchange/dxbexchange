import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, RefreshControl, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { supabase } from './src/lib/supabase';

const NAVY = '#0B1426';
const GOLD = '#D7B56D';
const MUTED = '#738078';
const TABS = ['Overview', 'KYC', 'Deposits', 'Transfers'];

function Button({ title, onPress, secondary = false, danger = false, disabled = false }) {
  return <Pressable disabled={disabled} onPress={onPress} style={[styles.button, secondary && styles.secondaryButton, danger && styles.dangerButton, disabled && { opacity: 0.45 }]}><Text style={[styles.buttonText, secondary && { color: NAVY }, danger && { color: '#A33E36' }]}>{title}</Text></Pressable>;
}
function Pill({ status }) {
  const good = ['approved','accepted','paid','completed'].includes(String(status).toLowerCase());
  const bad = ['rejected','cancelled','failed'].includes(String(status).toLowerCase());
  const color = good ? '#267451' : bad ? '#AD493F' : '#9A7025';
  return <View style={[styles.pill,{backgroundColor:color+'18'}]}><Text style={{color,fontWeight:'800',fontSize:10,textTransform:'capitalize'}}>{String(status || 'pending').replaceAll('_',' ')}</Text></View>;
}
function Field({ label, value, onChangeText, placeholder, secure = false }) {
  return <View style={styles.field}><Text style={styles.fieldLabel}>{label}</Text><TextInput value={value} onChangeText={onChangeText} placeholder={placeholder || label} placeholderTextColor="#9AA39F" secureTextEntry={secure} style={styles.input}/></View>;
}
function Empty({ text }) { return <View style={styles.empty}><Text style={styles.muted}>{text}</Text></View>; }
function money(value) { return 'AED ' + Number(value || 0).toLocaleString('en-AE',{minimumFractionDigits:2,maximumFractionDigits:2}); }

export default function App() {
  const [session,setSession] = useState(null);
  const [ready,setReady] = useState(false);
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [busy,setBusy] = useState(false);
  const [authorized,setAuthorized] = useState(false);
  const [tab,setTab] = useState('Overview');
  const [refreshing,setRefreshing] = useState(false);
  const [error,setError] = useState('');
  const [transfers,setTransfers] = useState([]);
  const [deposits,setDeposits] = useState([]);
  const [kycs,setKycs] = useState([]);
  const [refs,setRefs] = useState({});
  const [notes,setNotes] = useState({});

  const loadQueues = useCallback(async () => {
    if (!supabase || !session?.user?.id || !authorized) return;
    setRefreshing(true);
    setError('');
    try {
      const [t,d,k] = await Promise.all([
        supabase.from('remittance_transfers').select('*').order('created_at',{ascending:false}).limit(100),
        supabase.from('fund_requests').select('*').order('created_at',{ascending:false}).limit(100),
        supabase.from('kyc_submissions').select('*').order('submitted_at',{ascending:false}).limit(100),
      ]);
      const failed = [t,d,k].find(x => x.error);
      if (failed) throw failed.error;
      setTransfers(t.data || []);
      setDeposits(d.data || []);
      setKycs(k.data || []);
    } catch (e) {
      setError(e.message || 'Unable to load administrator queues. Check admin permissions and database policies.');
    } finally {
      setRefreshing(false);
    }
  },[session,authorized]);

  useEffect(() => {
    if (!supabase) { setReady(true); return; }
    let mounted = true;
    supabase.auth.getSession().then(({data}) => { if (mounted) setSession(data.session); })
      .catch(() => {})
      .finally(() => { if (mounted) setReady(true); });
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event,next) => {
      if (mounted) { setSession(next); setAuthorized(false); }
    });
    return () => { mounted = false; subscription.unsubscribe(); };
  },[]);

  useEffect(() => {
    let active = true;
    async function checkAdmin() {
      if (!session?.user?.id || !supabase) { setAuthorized(false); return; }
      setBusy(true);
      const {data,error:roleError} = await supabase.from('admin_users').select('user_id').eq('user_id',session.user.id).maybeSingle();
      if (!active) return;
      if (roleError || !data) {
        setAuthorized(false);
        setError(roleError?.message || 'This account is not authorised for Dxchange Admin.');
      } else {
        setAuthorized(true);
        setError('');
      }
      setBusy(false);
    }
    checkAdmin();
    return () => { active = false; };
  },[session]);

  useEffect(() => { if (authorized) loadQueues(); },[authorized,loadQueues]);

  const counts = useMemo(() => ({
    pendingKyc: kycs.filter(x => x.status === 'pending').length,
    pendingDeposits: deposits.filter(x => x.status === 'pending').length,
    pendingTransfers: transfers.filter(x => ['pending','submitted','under_review','processing'].includes(x.status)).length,
    totalTransfers: transfers.length,
  }),[kycs,deposits,transfers]);

  const login = async () => {
    if (!supabase) { setError('Supabase configuration is missing. Add the public project URL and anon key to the app environment.'); return; }
    if (!email.trim() || !password) { setError('Enter your administrator email and password.'); return; }
    setBusy(true); setError('');
    const {data,error:loginError} = await supabase.auth.signInWithPassword({email:email.trim().toLowerCase(),password});
    if (loginError) setError(loginError.message);
    else setSession(data.session);
    setBusy(false);
  };

  const signOut = async () => { await supabase.auth.signOut(); setSession(null); setAuthorized(false); setTransfers([]); setDeposits([]); setKycs([]); };

  const decideDeposit = (item,status) => Alert.alert(status === 'accepted' ? 'Approve deposit?' : 'Reject deposit?', status === 'accepted' ? 'Only approve after confirming the money has arrived in the company account.' : 'This will reject the customer deposit request.', [
    {text:'Cancel',style:'cancel'},
    {text:'Confirm',onPress:async () => {
      setBusy(true);
      const {error:actionError} = await supabase.rpc('admin_process_fund_request',{p_request_id:item.id,p_status:status,p_verified_amount:status === 'accepted' ? item.amount : null,p_admin_notes:notes[item.id] || 'Reviewed in Dxchange Admin'});
      setBusy(false);
      if (actionError) Alert.alert('Could not update deposit',actionError.message); else loadQueues();
    }},
  ]);

  const decideTransfer = (item,status) => Alert.alert('Confirm transfer decision?', 'Set ' + (item.reference || item.id) + ' to ' + status + '?', [
    {text:'Cancel',style:'cancel'},
    {text:'Confirm',onPress:async () => {
      setBusy(true);
      const {error:actionError} = await supabase.rpc('admin_process_remittance_transfer',{p_transfer_id:item.id,p_status:status,p_admin_notes:notes[item.id] || 'Reviewed in Dxchange Admin'});
      setBusy(false);
      if (actionError) Alert.alert('Could not update transfer',actionError.message); else loadQueues();
    }},
  ]);

  const confirmPayout = item => {
    const reference = (refs[item.id] || '').trim();
    const evidence = (notes[item.id] || '').trim();
    if (reference.length < 4 || evidence.length < 5) { Alert.alert('Payout evidence required','Enter the actual bank UTR/reference and a short evidence note.'); return; }
    Alert.alert('Confirm payout completed?', 'Only continue after the beneficiary has actually received the funds.', [
      {text:'Cancel',style:'cancel'},
      {text:'Confirm paid',onPress:async () => {
        setBusy(true);
        const {error:actionError} = await supabase.rpc('admin_confirm_manual_payout',{p_transfer_id:item.id,p_payout_channel:'bank_transfer',p_payout_reference:reference,p_evidence_note:evidence});
        setBusy(false);
        if (actionError) Alert.alert('Payout confirmation failed',actionError.message); else loadQueues();
      }},
    ]);
  };

  const decideKyc = (item,status) => Alert.alert(status === 'approved' ? 'Approve KYC?' : 'Reject KYC?', 'Confirm the identity documents have been reviewed.', [
    {text:'Cancel',style:'cancel'},
    {text:'Confirm',onPress:async () => {
      setBusy(true);
      const {error:actionError} = await supabase.from('kyc_submissions').update({status,reviewed_at:new Date().toISOString(),review_notes:notes[item.id] || 'Reviewed in Dxchange Admin'}).eq('id',item.id);
      setBusy(false);
      if (actionError) Alert.alert('KYC update failed',actionError.message); else loadQueues();
    }},
  ]);

  const openPrivateFile = async (bucket,path) => {
    if (!path) { Alert.alert('Document unavailable','No document has been attached to this request.'); return; }
    const {data,error:fileError} = await supabase.storage.from(bucket).createSignedUrl(path,60);
    if (fileError || !data?.signedUrl) { Alert.alert('Cannot open document',fileError?.message || 'Could not create a secure document link.'); return; }
    Linking.openURL(data.signedUrl);
  };

  if (!ready) return <SafeAreaView style={styles.center}><StatusBar barStyle="light-content"/><ActivityIndicator color={GOLD}/><Text style={styles.brand}>DXCHANGE ADMIN</Text></SafeAreaView>;

  if (!session) return <SafeAreaView style={styles.loginScreen}><StatusBar barStyle="light-content"/>
    <View style={styles.brandMark}><Text style={styles.brandMarkText}>DX</Text></View>
    <Text style={styles.loginTitle}>DXCHANGE <Text style={{color:GOLD}}>ADMIN</Text></Text>
    <Text style={styles.loginSub}>Secure operations console</Text>
    <Field label="ADMINISTRATOR EMAIL" value={email} onChangeText={setEmail} placeholder="admin@company.com"/>
    <Field label="PASSWORD" value={password} onChangeText={setPassword} placeholder="Password" secure/>
    {error ? <Text style={styles.error}>{error}</Text> : null}
    <Button title={busy ? 'Signing in…' : 'Secure administrator login'} onPress={login} disabled={busy}/>
    <Text style={styles.loginFoot}>Administrator access only. Customer registration is not available in this application.</Text>
  </SafeAreaView>;

  if (busy && !authorized) return <SafeAreaView style={styles.center}><ActivityIndicator color={GOLD}/><Text style={styles.muted}>Checking administrator permissions…</Text></SafeAreaView>;

  if (!authorized) return <SafeAreaView style={styles.center}><StatusBar barStyle="light-content"/><Text style={styles.brand}>DXCHANGE ADMIN</Text><Text style={styles.error}>{error || 'This account is not authorised.'}</Text><Button title="Sign out" onPress={signOut}/></SafeAreaView>;

  const pendingTransfers = transfers.filter(x => ['pending','submitted','under_review','processing'].includes(x.status));
  const pendingDeposits = deposits.filter(x => x.status === 'pending');
  const pendingKycs = kycs.filter(x => x.status === 'pending');

  return <SafeAreaView style={styles.app}>
    <StatusBar barStyle="light-content" backgroundColor={NAVY}/>
    <View style={styles.header}>
      <View><Text style={styles.headerEyebrow}>DXCHANGE OPERATIONS</Text><Text style={styles.headerTitle}>Admin Console</Text></View>
      <Pressable onPress={signOut} style={styles.logout}><Text style={styles.logoutText}>Sign out</Text></Pressable>
    </View>
    {error ? <Text style={styles.banner}>{error}</Text> : null}
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadQueues} tintColor={GOLD}/>}>
      {tab === 'Overview' && <>
        <Text style={styles.sectionEyebrow}>LIVE OPERATIONS</Text><Text style={styles.pageTitle}>Good day</Text><Text style={styles.pageSub}>Review customer requests and keep every decision recorded.</Text>
        <View style={styles.statGrid}>
          <View style={styles.statCard}><Text style={styles.statLabel}>PENDING KYC</Text><Text style={styles.statValue}>{counts.pendingKyc}</Text></View>
          <View style={styles.statCard}><Text style={styles.statLabel}>PENDING DEPOSITS</Text><Text style={styles.statValue}>{counts.pendingDeposits}</Text></View>
          <View style={styles.statCard}><Text style={styles.statLabel}>OPEN TRANSFERS</Text><Text style={styles.statValue}>{counts.pendingTransfers}</Text></View>
          <View style={styles.statCard}><Text style={styles.statLabel}>LOADED TRANSFERS</Text><Text style={styles.statValue}>{counts.totalTransfers}</Text></View>
        </View>
        <Text style={styles.sectionTitle}>Needs your attention</Text>
        <QueueLink title="KYC reviews" count={counts.pendingKyc} onPress={()=>setTab('KYC')}/>
        <QueueLink title="Deposit verification" count={counts.pendingDeposits} onPress={()=>setTab('Deposits')}/>
        <QueueLink title="Transfer processing" count={counts.pendingTransfers} onPress={()=>setTab('Transfers')}/>
        <View style={styles.notice}><Text style={styles.noticeTitle}>Security reminder</Text><Text style={styles.muted}>Verify incoming funds before approving deposits. Confirm a payout only after the beneficiary has received the money and the bank reference is recorded.</Text></View>
      </>}
      {tab === 'KYC' && <>
        <Text style={styles.sectionEyebrow}>CUSTOMER VERIFICATION</Text><Text style={styles.pageTitle}>KYC reviews</Text><Text style={styles.pageSub}>{pendingKycs.length} pending submissions</Text>
        {kycs.length ? kycs.map(item=><View key={item.id} style={styles.card}>
          <View style={styles.cardTop}><Text style={styles.cardTitle}>{item.full_name || 'Customer submission'}</Text><Pill status={item.status}/></View>
          <Text style={styles.muted}>User ID: {item.user_id}</Text>
          <Info label="Nationality" value={item.nationality}/><Info label="Date of birth" value={item.date_of_birth}/><Info label="ID type" value={item.id_type}/><Info label="ID number" value={item.id_number}/>
          <Button title="View identity document" secondary onPress={()=>openPrivateFile('customer-kyc',item.document_path)}/>
          {item.status === 'pending' ? <><Field label="REVIEW NOTE (OPTIONAL)" value={notes[item.id] || ''} onChangeText={v=>setNotes(s=>({...s,[item.id]:v}))}/><View style={styles.actions}><View style={{flex:1}}><Button title="Approve" onPress={()=>decideKyc(item,'approved')}/></View><View style={{flex:1}}><Button title="Reject" danger secondary onPress={()=>decideKyc(item,'rejected')}/></View></View></> : null}
        </View>) : <Empty text="No KYC submissions found."/>}
      </>}
      {tab === 'Deposits' && <>
        <Text style={styles.sectionEyebrow}>WALLET FUNDING</Text><Text style={styles.pageTitle}>Deposit requests</Text><Text style={styles.pageSub}>{pendingDeposits.length} waiting for verification</Text>
        {deposits.length ? deposits.map(item=><View key={item.id} style={styles.card}>
          <View style={styles.cardTop}><Text style={styles.cardTitle}>{money(item.amount)}</Text><Pill status={item.status}/></View>
          <Info label="Reference" value={item.reference_code}/><Info label="Payment method" value={item.funding_method}/><Info label="Customer ID" value={item.user_id}/><Info label="Submitted" value={item.created_at ? new Date(item.created_at).toLocaleString() : '—'}/><Info label="Payment note" value={item.reference_note}/>
          {item.proof_path ? <Button title="View deposit receipt" secondary onPress={()=>openPrivateFile('funding-proofs',item.proof_path)}/> : null}
          {item.status === 'pending' ? <><Field label="ADMIN NOTE" value={notes[item.id] || ''} onChangeText={v=>setNotes(s=>({...s,[item.id]:v}))}/><View style={styles.actions}><View style={{flex:1}}><Button title="Approve & credit" onPress={()=>decideDeposit(item,'accepted')}/></View><View style={{flex:1}}><Button title="Reject" danger secondary onPress={()=>decideDeposit(item,'rejected')}/></View></View></> : null}
        </View>) : <Empty text="No deposit requests found."/>}
      </>}
      {tab === 'Transfers' && <>
        <Text style={styles.sectionEyebrow}>REMITTANCE OPERATIONS</Text><Text style={styles.pageTitle}>Transfer queue</Text><Text style={styles.pageSub}>{pendingTransfers.length} open transfers</Text>
        {transfers.length ? transfers.map(item=><View key={item.id} style={styles.card}>
          <View style={styles.cardTop}><Text style={styles.cardTitle}>{item.reference || 'Transfer'}</Text><Pill status={item.status}/></View>
          <Text style={styles.amount}>{money(item.send_amount)}</Text>
          <Info label="Customer ID" value={item.user_id}/><Info label="Destination" value={item.receive_currency}/><Info label="Payout amount" value={Number(item.receive_amount || 0).toLocaleString()+' '+(item.receive_currency || '')}/><Info label="Exchange rate" value={item.exchange_rate}/><Info label="Submitted" value={item.created_at ? new Date(item.created_at).toLocaleString() : '—'}/><Info label="Payout reference" value={item.payout_reference || item.utr_number || 'Not recorded'}/>
          {['pending','submitted','under_review'].includes(item.status) ? <><Field label="ADMIN NOTE" value={notes[item.id] || ''} onChangeText={v=>setNotes(s=>({...s,[item.id]:v}))}/><View style={styles.actions}><View style={{flex:1}}><Button title="Approve / process" onPress={()=>decideTransfer(item,'processing')}/></View><View style={{flex:1}}><Button title="Reject" danger secondary onPress={()=>decideTransfer(item,'rejected')}/></View></View></> : null}
          {['processing','approved'].includes(item.status) ? <><Field label="BANK UTR / PAYOUT REFERENCE" value={refs[item.id] || ''} onChangeText={v=>setRefs(s=>({...s,[item.id]:v}))}/><Field label="PAYOUT EVIDENCE NOTE" value={notes[item.id] || ''} onChangeText={v=>setNotes(s=>({...s,[item.id]:v}))}/><Button title="Confirm beneficiary paid" onPress={()=>confirmPayout(item)}/></> : null}
        </View>) : <Empty text="No transfers found."/>}
      </>}
      {refreshing ? <ActivityIndicator color={GOLD} style={{margin:18}}/> : null}
      <Text style={styles.footer}>Dxchange Admin · Restricted operations access</Text>
    </ScrollView>
    <View style={styles.tabBar}>{TABS.map(name=><Pressable key={name} onPress={()=>setTab(name)} style={styles.tab}><Text style={[styles.tabText,tab===name && styles.tabTextActive]}>{name}</Text></Pressable>)}</View>
  </SafeAreaView>;
}

function QueueLink({title,count,onPress}) { return <Pressable onPress={onPress} style={styles.queueLink}><Text style={styles.queueTitle}>{title}</Text><View style={styles.queueCount}><Text style={styles.queueCountText}>{count}</Text></View></Pressable>; }
function Info({label,value}) { return <View style={styles.info}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{String(value ?? '—')}</Text></View>; }

const styles = StyleSheet.create({
  app:{flex:1,backgroundColor:'#F2F0EA'},center:{flex:1,backgroundColor:NAVY,alignItems:'center',justifyContent:'center',padding:24},loginScreen:{flex:1,backgroundColor:NAVY,justifyContent:'center',padding:24},
  brandMark:{width:62,height:62,borderRadius:19,borderWidth:1,borderColor:GOLD,backgroundColor:'#1D2B27',alignItems:'center',justifyContent:'center',alignSelf:'center',marginBottom:18},brandMarkText:{fontSize:24,fontWeight:'900',color:GOLD},
  brand:{color:'#fff',fontWeight:'900',fontSize:19,letterSpacing:2,marginTop:12},loginTitle:{textAlign:'center',fontSize:25,fontWeight:'900',color:'#fff',letterSpacing:1},loginSub:{textAlign:'center',color:'#AEB8B3',marginTop:8,marginBottom:26},
  loginFoot:{color:'#87938D',fontSize:11,textAlign:'center',lineHeight:17,marginTop:24},header:{height:78,backgroundColor:NAVY,paddingHorizontal:18,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},headerEyebrow:{color:GOLD,fontSize:9,fontWeight:'900',letterSpacing:1.8},headerTitle:{color:'#fff',fontSize:19,fontWeight:'900',marginTop:3},logout:{borderWidth:1,borderColor:'#46536A',borderRadius:10,paddingVertical:8,paddingHorizontal:11},logoutText:{color:'#fff',fontSize:11,fontWeight:'800'},
  scroll:{flex:1},content:{padding:17,paddingBottom:30},sectionEyebrow:{color:'#A07B3C',fontSize:10,fontWeight:'900',letterSpacing:1.5,marginTop:7},pageTitle:{fontSize:27,fontWeight:'900',color:'#15211D',marginTop:6},pageSub:{fontSize:12,color:MUTED,marginTop:5,marginBottom:18},statGrid:{flexDirection:'row',flexWrap:'wrap',gap:10},statCard:{width:'48%',flexGrow:1,backgroundColor:'#fff',borderRadius:17,padding:16,borderWidth:1,borderColor:'#E8E4DA'},statLabel:{fontSize:9,color:MUTED,fontWeight:'900',letterSpacing:1},statValue:{fontSize:28,fontWeight:'900',color:NAVY,marginTop:8},
  sectionTitle:{fontSize:16,fontWeight:'900',color:NAVY,marginTop:24,marginBottom:10},queueLink:{backgroundColor:'#fff',borderRadius:14,padding:15,marginBottom:9,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},queueTitle:{fontSize:13,fontWeight:'800',color:NAVY},queueCount:{minWidth:30,height:30,borderRadius:15,backgroundColor:'#F5EBD6',alignItems:'center',justifyContent:'center',paddingHorizontal:8},queueCountText:{fontSize:12,fontWeight:'900',color:'#8A672D'},
  notice:{backgroundColor:'#EDE9DE',borderRadius:16,padding:16,marginTop:20},noticeTitle:{fontWeight:'900',color:NAVY,marginBottom:7},muted:{fontSize:11,color:MUTED,lineHeight:17},card:{backgroundColor:'#fff',borderRadius:18,padding:16,marginBottom:13,borderWidth:1,borderColor:'#E8E4DA'},cardTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8,marginBottom:9},cardTitle:{fontSize:14,fontWeight:'900',color:NAVY,flex:1},pill:{paddingHorizontal:9,paddingVertical:6,borderRadius:20},info:{paddingVertical:8,borderBottomWidth:1,borderBottomColor:'#EEF0EC'},infoLabel:{fontSize:9,color:MUTED,fontWeight:'900',letterSpacing:.8},infoValue:{fontSize:12,color:NAVY,fontWeight:'700',marginTop:3},amount:{fontSize:19,fontWeight:'900',color:'#267451',marginBottom:5},
  field:{marginTop:12},fieldLabel:{fontSize:9,fontWeight:'900',color:'#66736D',letterSpacing:1,marginBottom:6},input:{backgroundColor:'#F5F6F3',borderWidth:1,borderColor:'#E7EAE5',borderRadius:11,paddingHorizontal:12,paddingVertical:11,color:NAVY,fontSize:13},
  button:{backgroundColor:NAVY,borderRadius:11,paddingVertical:13,paddingHorizontal:12,alignItems:'center',marginTop:10},secondaryButton:{backgroundColor:'#F4F1E9',borderWidth:1,borderColor:'#E9DFC9'},dangerButton:{backgroundColor:'#FBEFED',borderColor:'#F0D8D4'},buttonText:{color:'#fff',fontSize:11,fontWeight:'900'},actions:{flexDirection:'row',gap:9,marginTop:2},empty:{backgroundColor:'#fff',borderRadius:14,padding:18,marginTop:4},banner:{backgroundColor:'#FFF1D8',color:'#76561E',padding:10,fontSize:11},error:{color:'#F2B8AD',fontSize:12,lineHeight:18,textAlign:'center',marginTop:15},tabBar:{height:65,backgroundColor:NAVY,flexDirection:'row',alignItems:'center',justifyContent:'space-around',borderTopWidth:1,borderTopColor:'#26344A'},tab:{flex:1,alignItems:'center',paddingVertical:14},tabText:{fontSize:10,fontWeight:'800',color:'#94A0B4'},tabTextActive:{color:GOLD},footer:{textAlign:'center',fontSize:9,color:'#929B96',marginVertical:20},
});
