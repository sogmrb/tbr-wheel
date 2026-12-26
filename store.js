/* Sign-in and syncing. Gives the wheel the same small database interface it uses inside Claude. */
{
const C=window.TBR||{},$=i=>document.getElementById(i),gate=$('gate');
const sb=C.url&&window.supabase?.createClient(C.url,C.key,{auth:{flowType:'pkce',persistSession:true,detectSessionInUrl:true}});
const NAMES={google:'Continue with Google',apple:'Continue with Apple'},say=t=>{$('gmsg').textContent=t};
let me=null,open,D={},subs=new Set(),KEY='';const ready=new Promise(r=>open=r);
const copy=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v)),metadata={fromCache:false,hasPendingWrites:false};
const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(D))}catch{}},tell=()=>subs.forEach(f=>f());
const busy=new Map(); /* rows being written: a late reload must not undo them */
async function load(){const {data,error}=await sb.from('docs').select('collection,id,data').limit(5000);if(error)throw error;
  const N={};for(const r of data)(N[r.collection]??={})[r.id]=r.data;
  for(const [k,v] of busy){const i=k.indexOf('/'),c=k.slice(0,i),d=k.slice(i+1);if(v)(N[c]??={})[d]=v;else delete N[c]?.[d]}
  D=N;keep();tell()}
async function write(c,id,v){const k=c+'/'+id;busy.set(k,v);if(v)(D[c]??={})[id]=v;else delete D[c]?.[id];keep();tell();
  const t=sb.from('docs'),q=v?t.upsert({user_id:me.id,collection:c,id,data:v,updated_at:new Date().toISOString()}):t.delete().match({user_id:me.id,collection:c,id});
  const {error,status}=await q;
  if(error){const e=new Error(error.message);e.code=!status||status===429||status>=500?'unavailable':'invalid_argument';throw e}
  if(busy.get(k)===v)busy.delete(k)}
const doc=(c,id)=>({id,set:v=>write(c,id,copy(v)),delete:()=>write(c,id,null),onSnapshot(f){const g=()=>f({id,exists:!!D[c]?.[id],data:()=>copy(D[c]?.[id]),metadata});subs.add(g);queueMicrotask(g);return()=>subs.delete(g)}});
const collection=c=>({doc:i=>doc(c,i),onSnapshot(f){const g=()=>{const e=Object.entries(D[c]||{});f({empty:!e.length,size:e.length,metadata,docs:e.map(([id,v])=>({id,exists:true,data:()=>copy(v),metadata}))})};subs.add(g);queueMicrotask(g);return()=>subs.delete(g)}});
window.claude={use:n=>n==='db'?ready:Promise.resolve(null)};
const lock=v=>{gate.hidden=!v;for(const e of[$('app'),document.querySelector('nav')])e.inert=v};
async function enter(user){
  if(me)return;me=user;KEY='tbr-'+me.id;try{D=JSON.parse(localStorage.getItem(KEY))||{}}catch{}
  const had=!!D.books;$('who').textContent=me.email||me.user_metadata?.name||'';$('acct').hidden=false;
  try{await load()}catch{if(!had){me=null;say('Couldn’t reach your books. Check your connection and try again.');$('gbtns').hidden=false;return}}
  open({collection,doc:p=>doc(...p.split('/'))});lock(false);
  let t;const again=()=>{clearTimeout(t);t=setTimeout(()=>load().catch(()=>{}),250)};
  sb.channel('mine').on('postgres_changes',{event:'*',schema:'public',table:'docs',filter:'user_id=eq.'+me.id},again).subscribe();
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)again()});addEventListener('online',again)}
$('gbtns').innerHTML=(C.providers||[]).filter(p=>NAMES[p]).map((p,i)=>`<button class="${i?'':'go'}" data-p="${p}">${NAMES[p]}</button>`).join('');
$('gbtns').onclick=async e=>{const p=e.target.dataset.p;if(!p||!sb)return;$('gbtns').querySelectorAll('button').forEach(b=>b.disabled=true);say('Opening the door…');
  const {error}=await sb.auth.signInWithOAuth({provider:p,options:{redirectTo:location.origin+location.pathname,queryParams:p==='google'?{prompt:'select_account'}:undefined}});
  if(error){say('That didn’t work. Please try again.');$('gbtns').querySelectorAll('button').forEach(b=>b.disabled=false)}};
$('out').onclick=async()=>{const k=KEY;await sb.auth.signOut({scope:'local'}).catch(()=>{});try{localStorage.removeItem(k)}catch{}location.replace(location.pathname)};
lock(true);
(async()=>{
  if(!sb){say('Sign-in isn’t set up yet.');$('gbtns').querySelectorAll('button').forEach(b=>b.disabled=true);$('gbtns').hidden=false;return}
  const err=new URLSearchParams(location.search).get('error');
  const {data}=await sb.auth.getSession().catch(()=>({data:{}}));
  if(location.search)history.replaceState(null,'',location.pathname);
  if(data.session)return enter(data.session.user);
  if(err)console.warn('sign-in:',err);$('gbtns').hidden=false;say(err==='access_denied'?'Sign-in was canceled. Try again when you’re ready.':err?'Something went wrong while signing you in. Please try again.':'Sign in to open your bookshelf. New here? This makes your account too.');
})();
sb?.auth.onAuthStateChange((ev)=>{if(ev==='SIGNED_OUT'&&me)location.replace(location.pathname)});
}
