const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {promisify}=require('node:util'),scrypt=promisify(crypto.scrypt)
const db=require('../cloudfunctions/xiaoketongApi/mysql-store')
const {toPC,mergePC,equal}=require('./adapter.cjs')
const ROOT=process.env.PC_STATIC_ROOT||'/www/wwwroot/xiaoketong-debug'
const accounts=JSON.parse(fs.readFileSync(process.env.PC_ACCOUNTS_FILE||'/etc/xiaoketong-pc/accounts.json','utf8'))
const sessions=new Map(),limits=new Map(),TTL=12*3600000
const fail=(status,message)=>Object.assign(Error(message),{status})
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data))}
async function body(req){let size=0,chunks=[];for await(const c of req){size+=c.length;if(size>8*1024*1024)throw fail(413,'数据超过 8 MB，请减少上传图片大小');chunks.push(c)}try{return JSON.parse(Buffer.concat(chunks).toString())}catch{throw fail(400,'请求数据无效')}}
function cookie(req){return /(?:^|;\s*)xkt_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie||'')?.[1]}
function checkedOrigin(req){const origin=req.headers.origin;if(!origin)return false;try{return new URL(origin).host===req.headers.host}catch{return false}}
async function credentials(req){const token=cookie(req),s=sessions.get(token);if(!s||s.expires<Date.now()){sessions.delete(token);throw fail(401,'请重新登录')}const a=accounts.find(a=>a.username===s.username&&!a.disabled);if(!a)throw fail(401,'账号已停用');return {a,s}}
async function membership(a,tenantId){const m=await db.membershipFor(a.openid,tenantId);if(!m||!['admin','teacher'].includes(m.roleKey))throw fail(403,'没有该机构的访问权限');return m}
async function context(a,tenantId){const m=await membership(a,tenantId),t=await db.tenantById(m.tenantId);const staff=(t.snapshot.members||[]).find(x=>x.id===a.staffIds?.[m.tenantId])||(t.snapshot.members||[]).find(x=>x.name===m.name);if(!staff||staff.status==='停用')throw fail(403,'机构人员账号不存在或已停用');return {t,m:{...m,name:staff.name,phone:staff.phone,roleKey:m.roleKey==='admin'&&staff.roleKey==='admin'?'admin':'teacher'}}}
function validate(pc){
 if(!pc||typeof pc!=='object'||Array.isArray(pc))throw fail(400,'业务数据无效')
 for(const key of ['students','courses','classes','classrooms','staff','lessons','enrollments','works','messages','importHistory','performances','feedbacks']) {
  if(!Array.isArray(pc[key])||pc[key].length>50000)throw fail(400,`${key} 数据格式无效`)
  for(const x of pc[key])if(!x||typeof x!=='object'||Array.isArray(x)||!Number.isSafeInteger(x.id))throw fail(400,'记录格式无效')
 }
 for(const s of pc.students)for(const k of ['total','used','leave','paid','age'])if(!Number.isFinite(s[k])||s[k]<0)throw fail(400,'学员数值无效')
 for(const [key,fields] of Object.entries({courses:['sessions','price','originalPrice'],classrooms:['capacity'],enrollments:['sessions','gift','price','paid']}))for(const x of pc[key])for(const field of fields)if(!Number.isFinite(x[field])||x[field]<0)throw fail(400,'金额或课次数值无效')
 for(const x of pc.lessons)if(!Number.isFinite(x.deduction??1)||(x.deduction??1)<=0)throw fail(400,'扣减课次无效')
 for(const x of pc.lessons)if(!Array.isArray(x.students)||x.students.some(n=>!pc.students.some(s=>s.id===n)))throw fail(400,'课节关联学员不存在')
 for(const w of pc.works)if(!pc.students.some(s=>s.id===w.studentId))throw fail(400,'作品关联学员不存在')
 for(const k of ['organization','session','notificationPrefs','attendance'])if(!pc[k]||typeof pc[k]!=='object'||Array.isArray(pc[k]))throw fail(400,`${k} 数据格式无效`)
}
async function handle(req,res){
 const url=new URL(req.url,'http://localhost'),route=url.pathname
 if(route.startsWith('/api/')){
  if(!['GET','POST','PUT'].includes(req.method))throw fail(405,'请求方式不支持')
  if(req.method!=='GET'&&!checkedOrigin(req))throw fail(403,'请求来源不匹配')
  if(route==='/api/login'&&req.method==='POST'){
   const payload=await body(req),key=req.socket.remoteAddress,limit=limits.get(key)||{count:0,until:Date.now()+60000};if(limit.until<Date.now()){limit.count=0;limit.until=Date.now()+60000}limits.set(key,limit);if(++limit.count>10)throw fail(429,'尝试过于频繁，请一分钟后重试')
   const a=accounts.find(a=>a.username===payload.username&&!a.disabled),password=String(payload.password||'');if(password.length>256)throw fail(400,'密码过长')
   const hash=await scrypt(password,a?.salt||'unknown-user',64)
   if(!a||!crypto.timingSafeEqual(hash,Buffer.from(a.hash,'hex')))throw fail(401,'账号或密码不正确')
   const token=crypto.randomBytes(32).toString('hex');sessions.set(token,{username:a.username,expires:Date.now()+TTL});res.setHeader('Set-Cookie',`xkt_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200${process.env.PC_SECURE_COOKIE==='true'?'; Secure':''}`);return json(res,200,{ok:true})
  }
  const {a}=await credentials(req)
  if(route.startsWith('/api/assets/avatars/')&&req.method==='GET')return require('./avatar-assets.cjs').serve(req,res,route)
  if(route==='/api/logout'&&req.method==='POST'){sessions.delete(cookie(req));res.setHeader('Set-Cookie','xkt_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');return json(res,200,{ok:true})}
  if(route==='/api/institutions'&&req.method==='GET'){
   const ms=(await db.membershipsFor(a.openid)).filter(x=>['admin','teacher'].includes(x.roleKey)),items=[]
   for(const m of ms){try{const c=await context(a,m.tenantId);items.push({id:m.tenantId,name:c.t.snapshot.institution?.name||'未命名机构',role:c.m.roleKey})}catch(e){if(e.status!==403)throw e}}
   return json(res,200,{institutions:items})
  }
  if(route==='/api/state'){
   const tenantId=url.searchParams.get('tenantId');if(!tenantId)throw fail(400,'请选择机构')
   const {t,m}=await context(a,tenantId)
   if(req.method==='GET')return json(res,200,{state:toPC(t.snapshot,m),revision:t.revision,tenantId:m.tenantId})
   if(req.method==='PUT'){
    const input=await body(req);if(!Number.isSafeInteger(input.revision)||input.revision!==t.revision)throw fail(409,'小程序或其他账号已更新数据，请先导出未保存修改，再重新加载')
    validate(input.state)
    let next;try{next=mergePC(t.snapshot,input.state,m)}catch(e){throw fail(400,e.message)}
    if(equal(next,t.snapshot))return json(res,200,{ok:true,revision:t.revision})
    if(!await db.updateTenantSnapshot(m.tenantId,t.revision,next))throw fail(409,'数据版本发生变化，请重新加载')
    return json(res,200,{ok:true,revision:t.revision+1})
   }
  }
  throw fail(404,'接口不存在')
 }
 if(req.method!=='GET'&&req.method!=='HEAD')throw fail(405,'请求方式不支持')
 let relative;try{relative=decodeURIComponent(route)}catch{throw fail(400,'路径无效')}
 let file=path.resolve(ROOT,'.'+relative)
 if(!file.startsWith(path.resolve(ROOT)+path.sep)&&file!==path.resolve(ROOT))throw fail(403,'禁止访问')
 if(relative.split('/').some(x=>x.startsWith('.')))throw fail(404,'文件不存在')
 if(!fs.existsSync(file)||fs.statSync(file).isDirectory()){if(path.extname(relative))throw fail(404,'文件不存在');file=path.join(ROOT,'index.html')}
 const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.ico':'image/x-icon'}
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','Content-Security-Policy':"frame-ancestors 'none'"})
 if(req.method==='HEAD')return res.end();fs.createReadStream(file).pipe(res)
}
const server=http.createServer((req,res)=>handle(req,res).catch(e=>{if(!e.status)console.error('API error:',e.code||e.name);json(res,e.status||500,{message:e.status?e.message:'服务器暂时无法完成请求，请稍后重试'})}))
server.requestTimeout=30000;server.headersTimeout=15000
setInterval(()=>{for(const [k,s]of sessions)if(s.expires<Date.now())sessions.delete(k);for(const [k,l]of limits)if(l.until<Date.now())limits.delete(k)},60000).unref()
server.listen(Number(process.env.PORT||8080),'127.0.0.1',()=>console.log('PC API listening on loopback'))
