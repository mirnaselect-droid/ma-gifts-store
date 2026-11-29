import { useEffect, useRef, useState, type FormEvent } from 'react'
import { MessageCircle, Send, RefreshCw, UserRound, CheckCircle2, Clock3 } from 'lucide-react'
import { ownerSupabase as supabase } from './lib/supabase'

type Conversation={id:string;user_id:string;subject:string;status:'open'|'closed';created_at:string;updated_at:string}
type Message={id:string;conversation_id:string;sender_id:string;sender_role:'customer'|'admin';body:string;created_at:string}
export default function AdminSupportInbox(){
 const [conversations,setConversations]=useState<Conversation[]>([]),[selected,setSelected]=useState<string>(''),[messages,setMessages]=useState<Message[]>([])
 const [draft,setDraft]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[note,setNote]=useState('')
 const selectedRef=useRef('')
 useEffect(()=>{selectedRef.current=selected},[selected])
 const load=async(keep=true)=>{
  if(!supabase)return
  const r=await supabase.from('support_conversations').select('id,user_id,subject,status,created_at,updated_at').order('updated_at',{ascending:false})
  if(r.error){setNote('تعذر تحميل المحادثات: '+r.error.message);setLoading(false);return}
  const rows=r.data as Conversation[]||[];setConversations(rows)
  const currentId=selectedRef.current
  const id=keep&&currentId&&rows.some(x=>x.id===currentId)?currentId:rows[0]?.id||''
  selectedRef.current=id;setSelected(id);if(id){const m=await supabase.from('support_messages').select('id,conversation_id,sender_id,sender_role,body,created_at').eq('conversation_id',id).order('created_at');if(!m.error)setMessages(m.data as Message[]||[])}
  else setMessages([])
  setLoading(false)
 }
 useEffect(()=>{load(false);const timer=window.setInterval(()=>load(true),5000);return()=>window.clearInterval(timer)},[])
 useEffect(()=>{if(!selected||!supabase)return;supabase.from('support_messages').select('id,conversation_id,sender_id,sender_role,body,created_at').eq('conversation_id',selected).order('created_at').then(r=>{if(!r.error)setMessages(r.data as Message[]||[])})},[selected])
 const send=async(e:FormEvent)=>{
  e.preventDefault();const body=draft.trim();if(!body||!selected||!supabase||busy)return
  setBusy(true);setNote('')
  const {data:{user}}=await supabase.auth.getUser()
  if(!user){setBusy(false);setNote('جلسة الإدارة انتهت. سجّلي الدخول مرة أخرى.');return}
  const r=await supabase.from('support_messages').insert({conversation_id:selected,sender_id:user.id,sender_role:'admin',body})
  if(r.error)setNote('تعذر إرسال الرد: '+r.error.message)
  else{await supabase.from('support_conversations').update({updated_at:new Date().toISOString()}).eq('id',selected);setDraft('');await load(true)}
  setBusy(false)
 }
 const close=async()=>{if(!selected||!supabase)return;const r=await supabase.from('support_conversations').update({status:'closed',updated_at:new Date().toISOString()}).eq('id',selected);setNote(r.error?'تعذر إغلاق المحادثة: '+r.error.message:'تم إغلاق المحادثة');await load(true)}
 const active=conversations.find(c=>c.id===selected)
 return <div className="ma-support-inbox">
  <div className="ma-support-inbox-head"><div><h2>رسائل العملاء والدعم</h2><p>محادثات العملاء داخل المتجر — منفصلة عن واتساب</p></div><button onClick={()=>load(true)}><RefreshCw size={16}/> تحديث</button></div>
  {note&&<div className="ma-admin-alert">{note}</div>}
  <div className="ma-support-inbox-layout">
   <aside className="ma-support-conversations"><h3>المحادثات ({conversations.length})</h3>{loading?<p>جاري التحميل...</p>:conversations.length?conversations.map(c=><button key={c.id} className={selected===c.id?'selected':''} onClick={()=>{selectedRef.current=c.id;setSelected(c.id)}}><span className="ma-support-conv-icon"><UserRound size={17}/></span><span><b>{c.subject||'استفسار جديد'}</b><small>{c.user_id.slice(0,8)}… · {new Date(c.updated_at).toLocaleString('ar-EG')}</small></span><i className={c.status==='open'?'open':'closed'}>{c.status==='open'?'مفتوحة':'مغلقة'}</i></button>):<div className="ma-admin-empty-table">لسه مفيش رسائل من العملاء.</div>}</aside>
   <section className="ma-support-thread">{active?<><header><div><b>{active.subject}</b><small>معرّف العميل: {active.user_id}</small></div><button onClick={close} disabled={active.status==='closed'}><CheckCircle2 size={15}/> إغلاق المحادثة</button></header><div className="ma-support-thread-messages">{messages.map(m=><article key={m.id} className={m.sender_role==='admin'?'from-admin':'from-customer'}><small>{m.sender_role==='admin'?'رد الإدارة':'العميل'} · {new Date(m.created_at).toLocaleString('ar-EG')}</small><p>{m.body}</p></article>)}</div>{active.status==='open'?<form onSubmit={send}><textarea rows={2} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="اكتبي ردك للعميل..." maxLength={5000}/><button disabled={busy||!draft.trim()}><Send size={16}/> إرسال الرد</button></form>:<div className="ma-support-closed"><Clock3 size={16}/> المحادثة مغلقة</div>}</>:<div className="ma-admin-empty-table">اختاري محادثة من القائمة لعرض الرسائل والرد عليها.</div>}</section>
  </div>
 </div>
}
