// Isolated synthetic tenant. No existing institution rows are modified.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict'),{spawn}=require('node:child_process')
const mysql=require('mysql2/promise'),normalized=require('../cloudfunctions/xiaoketongApi/normalized-store'),fixture=require('./fixture.cjs'),{id}=require('./adapter.cjs')
async function main(){
 const e=JSON.parse(fs.readFileSync('/etc/xiaoketong-pc/database.json','utf8')),tenant='pc_test_'+crypto.randomUUID(),openid=tenant+'_owner',teacherId=tenant+'_teacher',password=crypto.randomBytes(24).toString('hex'),salt=crypto.randomBytes(16).toString('hex')
 const c=await mysql.createConnection({host:e.MYSQL_HOST,port:Number(e.MYSQL_PORT||3306),user:e.MYSQL_USER,password:e.MYSQL_PASSWORD,database:e.MYSQL_DATABASE})
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'xkt-api-test-'));let child
 try {
  await c.beginTransaction()
  await c.execute('INSERT INTO xkt_tenants (id,owner_openid,snapshot,revision) VALUES (?,?,?,1)',[tenant,openid,JSON.stringify(fixture)])
  for(const [who,role,name]of [[openid,'admin','陈老师'],[teacherId,'teacher','王老师']])await c.execute('INSERT INTO xkt_memberships (id,openid,tenant_id,role_key,name) VALUES (?,?,?,?,?)',[crypto.randomUUID(),who,tenant,role,name])
  await normalized.write(c,tenant,{},fixture);await c.commit()
  const accounts=[{username:'test-admin',openid,staffIds:{[tenant]:'u1'}},{username:'test-teacher',openid:teacherId,staffIds:{[tenant]:'u2'}}].map(a=>({...a,salt,hash:crypto.scryptSync(password,salt,64).toString('hex')}))
  fs.writeFileSync(path.join(dir,'accounts.json'),JSON.stringify(accounts),{mode:0o600})
  child=spawn(process.execPath,[path.join(__dirname,'entry.cjs')],{env:{...process.env,PORT:'18082',PC_ACCOUNTS_FILE:path.join(dir,'accounts.json')},stdio:['ignore','pipe','pipe']})
  await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('API startup timed out')),10000);child.stdout.once('data',()=>{clearTimeout(timer);resolve()});child.once('exit',code=>{clearTimeout(timer);reject(Error('API exited '+code))})})
  const base='http://127.0.0.1:18082';let cookie=''
  async function req(route,method='GET',data){const r=await fetch(base+route,{method,headers:{Origin:base,Cookie:cookie,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return {status:r.status,data:await r.json()}}
  assert.equal((await req('/api/login','POST',{username:'test-admin',password})).status,200)
  const route='/api/state?tenantId='+tenant;let read=await req(route)
  const state=read.data.state;state.students[0].name='PC 新姓名';state.courses[0].name='PC 新课程';state.classes.filter(x=>x.course===fixture.courses[0].name).forEach(x=>x.course='PC 新课程');state.students.filter(x=>x.course===fixture.courses[0].name).forEach(x=>x.course='PC 新课程')
  let write=await req(route,'PUT',{state,revision:read.data.revision});assert.equal(write.status,200,JSON.stringify(write.data));assert.equal(write.data.revision,2)
  const stored=await normalized.read(c,tenant);assert.equal(stored.students[0].id,'s1');assert.equal(stored.students[0].name,'PC 新姓名');assert.equal(stored.courses[0].name,'PC 新课程');assert.equal(stored.classes[0].courseId,'c1')
  assert.equal((await req(route,'PUT',{state,revision:1})).status,409)
  await req('/api/logout','POST',{});assert.equal((await req('/api/login','POST',{username:'test-teacher',password})).status,200)
  read=await req(route);assert.equal(read.status,200);assert.ok(!read.data.state.students.some(s=>s.id===id('s3')))
  const unauthorized=structuredClone(read.data.state);unauthorized.courses[0].price++
  assert.equal((await req(route,'PUT',{state:unauthorized,revision:read.data.revision})).status,400)
  const teacher=read.data.state,student=teacher.students.find(s=>s.id===id('s1')),lesson=teacher.lessons.find(l=>l.id===id('l3'))
  teacher.attendance[lesson.id][student.id]='到课';student.used++;lesson.status='已完成'
  write=await req(route,'PUT',{state:teacher,revision:read.data.revision});assert.equal(write.status,200,JSON.stringify(write.data))
  const after=await normalized.read(c,tenant);assert.equal(after.sessions.find(l=>l.id==='l3').attendance.s1,'present');assert.equal(after.students[0].remaining,14);assert.deepEqual(after.students.find(s=>s.id==='s3'),fixture.students.find(s=>s.id==='s3'))
  console.log('HTTP→MySQL persistent write/read, revisions, teacher scope and attendance passed')
 }finally{
  if(child){child.kill();await new Promise(resolve=>child.once('exit',resolve))}
  await c.rollback();await c.beginTransaction()
  for(const table of Object.values(normalized.tables))await c.execute(`DELETE FROM ${table} WHERE tenant_id=?`,[tenant])
  await c.execute('DELETE FROM xkt_business_state WHERE tenant_id=?',[tenant]);await c.execute('DELETE FROM xkt_memberships WHERE tenant_id=?',[tenant]);await c.execute('DELETE FROM xkt_tenants WHERE id=?',[tenant]);await c.commit();await c.end();fs.rmSync(dir,{recursive:true,force:true});console.log('Synthetic test tenant and temporary credentials removed')
 }
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
