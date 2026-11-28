const crypto = require('node:crypto')
const copy = x => JSON.parse(JSON.stringify(x))
const equal = (a,b) => JSON.stringify(a) === JSON.stringify(b)
function id(value) {
  if (typeof value === 'number') return value
  if (/^pc_\d+$/.test(value)) return Number(value.slice(3))
  return parseInt(crypto.createHash('sha256').update(String(value)).digest('hex').slice(0,12),16)
}
const image = value => String(value || '').replace(/^\/images\/avatars\//,'/api/assets/avatars/').replace(/^\/images\//,'/ui/')
const role = m => m.roleKey === 'admin' ? '管理员' : '老师'
const cols = {students:'students',courses:'courses',classes:'classes',classrooms:'classrooms',staff:'members',lessons:'sessions',enrollments:'registrations',works:'works',messages:'messages',importHistory:'importTasks'}
const attendanceLabels = {present:'到课',leave:'请假',skip:'跳过'}
const attendanceKeys = {'到课':'present','请假':'leave','跳过':'skip'}
function scope(s,m) {
  if(m.roleKey==='admin') return copy(s)
  if(m.roleKey!=='teacher') throw Error('该账号没有 PC 管理端权限')
  const r=copy(s), classes=(s.classes||[]).filter(x=>x.teacher===m.name||x.assistant===m.name)
  const sessions=(s.sessions||[]).filter(x=>x.teacher===m.name||x.assistant===m.name||classes.some(c=>c.id===x.classId))
  const studentIds=new Set(sessions.flatMap(x=>x.studentIds||[]))
  r.classes=classes; r.sessions=sessions
  r.students=(s.students||[]).filter(x=>classes.some(c=>c.id===x.classId)||studentIds.has(x.id))
  for(const k of ['parents','works','registrations']) r[k]=(s[k]||[]).filter(x=>r.students.some(y=>y.id===x.studentId))
  r.members=(s.members||[]).filter(x=>x.roleKey==='teacher'||x.name===m.name)
  r.messages=[];r.importTasks=[];r.operationLog=[];r.pcFeedbacks=[]
  return r
}
function toPC(raw,m) {
 const s=scope(raw,m), find=(key,v)=>(s[key]||[]).find(x=>x.id===v)||{}, out={}
 for(const key of Object.keys(cols)) out[key]=[]
 out.courses=(s.courses||[]).map(x=>({id:id(x.id),name:x.name,sessions:x.lessons||0,price:x.price||0,originalPrice:x.originalPrice||0,validity:x.valid||'',status:x.status||'正常',description:x.intro||'',purchaseNotice:x.notice||'',cover:image(x.cover)}))
 out.classes=(s.classes||[]).map(x=>({id:id(x.id),name:x.name,course:find('courses',x.courseId).name||'',type:x.type||'班级',teacher:x.teacher||'',assistant:x.assistant==='无'?'':x.assistant||'',room:x.room||'',students:(s.students||[]).filter(y=>y.classId===x.id).length,schedule:x.schedule||'',deduction:x.deduction||1,status:x.status==='已结课'?'已结课':'开课中'}))
 out.students=(s.students||[]).map(x=>{const c=find('classes',x.classId),p=(s.parents||[]).find(p=>p.studentId===x.id)||{};return {id:id(x.id),name:x.name,avatar:image(x.avatar),gender:x.gender||'女',age:x.age||0,phone:x.phone||'',parent:p.name||'',parentPhone:p.phone||'',relation:p.relation||'家长',course:find('courses',c.courseId||x.courseId).name||'未分配',className:c.name||'未分班',total:x.total||0,used:x.attended||0,leave:x.leave||0,paid:x.fee||0,creditOffset:(x.remaining??((x.total||0)-(x.attended||0)))-((x.total||0)-(x.attended||0)),status:(x.remaining??(x.total-x.attended))<0?'欠费':(x.remaining??(x.total-x.attended))===0?'已结束':'在读',joined:x.joined||x.joinedAt||''}})
 out.classrooms=(s.classrooms||[]).map(x=>({id:id(x.id),name:x.name,capacity:x.capacity||0,note:x.note||'',status:x.status||'可用'}))
 out.staff=(s.members||[]).map(x=>({id:id(x.id),name:x.name,avatar:image(x.avatar),role:x.roleKey==='admin'?'管理员':'老师',phone:x.phone||'',status:x.status||'正常',joined:x.joinedAt||'',invitedBy:x.inviter||''}))
 out.attendance={}
 out.lessons=(s.sessions||[]).map(x=>{out.attendance[id(x.id)]=Object.fromEntries(Object.entries(x.attendance||{}).map(([k,v])=>[id(k),attendanceLabels[v]||'跳过']));const c=find('classes',x.classId),times=(x.time||'').split(/[-—]/);return {id:id(x.id),date:x.date||'',start:times[0]||'',end:times[1]||'',name:c.name||x.className||'',type:x.type||c.type||'班级',teacher:x.teacher||c.teacher||'',assistant:x.assistant||c.assistant||'',room:x.room||'',students:(x.studentIds||((s.students||[]).filter(y=>y.classId===x.classId).map(y=>y.id))).map(id),status:x.status==='已点名'?'已完成':x.status==='已停课'?'已停课':'待上课',color:x.color||'#1769e8',deduction:x.deduction||1}})
 out.enrollments=(s.registrations||[]).map(x=>({id:id(x.id),student:find('students',x.studentId).name||x.studentName||'已删除学员',type:x.registrationType==='续费'?'续费':'新报名',targetType:x.type||'按课程',target:find(x.type==='按班级'?'classes':'courses',x.type==='按班级'?x.classId:x.courseId).name||'',sessions:x.lessons||0,gift:x.gifted||0,previousUsed:x.historical||0,historyImage:x.historyImage||'',price:x.price??x.amount??0,paid:x.amount||0,date:x.date||'',note:x.note||''}))
 out.works=(s.works||[]).map(x=>({id:id(x.id),studentId:id(x.studentId),date:x.date||'',title:x.title||x.note||'',kind:x.type==='video'?'视频':'图片',dataUrl:image(x.image)}))
 out.messages=(s.messages||[]).map(x=>({id:id(x.id),type:({'点名通知':'点名','报名通知':'报名','停课通知':'停课'})[x.type]||'系统',title:x.title||'',content:x.content||'',time:x.time||'',read:!!x.read}))
 out.importHistory=(s.importTasks||[]).map(x=>({id:id(x.id),fileName:x.fileName||'',count:x.success||0,importedAt:x.time||'',status:x.failed?'失败':'成功',templateVersion:x.templateVersion||''}))
 out.organization={name:'',slogan:'',region:'',phone:'',address:'',...s.institution,logo:image(s.institution?.logo)}
 out.session={authenticated:true,name:m.name,phone:m.phone||'',role:role(m),avatar:image((s.members||[]).find(x=>x.name===m.name)?.avatar)}
 out.performances=[]
 for(const x of s.sessions||[]) for(const [sid,value] of Object.entries(x.performance||{})) {
  if(!(s.students||[]).some(y=>y.id===sid))continue
  const detail=x.pcPerformance?.[sid]||{};out.performances.push({id:id(`${x.id}:${sid}`),studentId:id(sid),lessonId:id(x.id),date:x.date,teacher:x.teacher,rating:detail.rating||5,comment:detail.comment||String(value),tags:detail.tags||[]})
 }
 out.performances.push(...(s.pcPerformances||[]).filter(x=>out.students.some(y=>y.id===x.studentId)))
 out.feedbacks=s.pcFeedbacks||[]
 out.notificationPrefs={attendance:s.notificationSettings?.attendance??true,stop:s.notificationSettings?.suspension??true,enrollment:s.pcNotificationPrefs?.enrollment??true,system:s.pcNotificationPrefs?.system??false,channel:s.pcNotificationPrefs?.channel||'公众号与站内消息'}
 return out
}
function mergePC(raw,pc,m) {
 const before=toPC(raw,m), result=copy(raw)
 const ownedStudents=new Set(before.students.map(x=>x.id))
 if(!Array.isArray(pc.works)||pc.works.some(x=>!pc.students?.some(y=>y.id===x.studentId)))throw Error('作品关联学员无效')
 for(const k of Object.keys(before)) if(!(k in pc)) throw Error(`缺少数据字段：${k}`)
 if(m.roleKey==='teacher') {
  // Teachers may change attendance and performance in their own lessons only.
  const allowed=new Set(['students','lessons','attendance','performances','works','messages','feedbacks'])
  for(const k of Object.keys(before)) if(!allowed.has(k)&&!equal(pc[k],before[k])) throw Error('没有修改该数据的权限')
  if(!equal(pc.students.map(x=>({...x,used:0,leave:0,status:''})),before.students.map(x=>({...x,used:0,leave:0,status:''})))) throw Error('教师不能修改学员档案')
  for(const student of pc.students){const old=before.students.find(x=>x.id===student.id);let used=old.used,leave=old.leave;for(const lesson of pc.lessons){const prior=before.lessons.find(x=>x.id===lesson.id);if(!prior)throw Error('课节无权限');const a=before.attendance[lesson.id]?.[student.id],b=pc.attendance[lesson.id]?.[student.id];used+=(b==='到课'?lesson.deduction||1:0)-(a==='到课'?prior.deduction||1:0);leave+=(b==='请假'?1:0)-(a==='请假'?1:0)}if(student.used!==used||student.leave!==leave)throw Error('课时修改必须与点名一致')}
  if(!equal(pc.lessons.map(x=>({...x,status:'',deduction:0})),before.lessons.map(x=>({...x,status:'',deduction:0})))) throw Error('教师不能修改排课')
 }
 const resolve=(key,n)=>{const old=(raw[cols[key]]||[]).find(x=>id(x.id)===Number(n));return old?.id||`pc_${n}`}
 const byName=(key,name)=>{if(!name||name==='未分班'||name==='未分配')return '';const found=(pc[key]||[]).filter(x=>x.name===name);if(found.length!==1)throw Error(`${name} 无法唯一关联，请检查名称`);return resolve(key,found[0].id)}
 const set=(r,x,b,map)=>{for(const [ui,db] of Object.entries(map))if(!b||!equal(x[ui],b[ui]))r[db]=['cover','image'].includes(db)&&typeof x[ui]==='string'?x[ui].replace(/^\/ui\//,'/images/'):x[ui]}
 for(const [key,db] of Object.entries(cols)) {
  if(!Array.isArray(pc[key]))throw Error(`${key} 必须为数组`)
  if(equal(pc[key],before[key]))continue
  const seen=new Set()
  for(const x of pc[key]){if(!Number.isSafeInteger(x.id)||x.id<1||seen.has(x.id))throw Error('记录 ID 无效或重复');seen.add(x.id)}
  const visible=new Set(before[key].map(x=>x.id)), nextIds=new Set(pc[key].map(x=>x.id))
  const list=(result[db]||[]).filter(x=>!visible.has(id(x.id))||nextIds.has(id(x.id)))
  for(const x of pc[key]) {
   const b=before[key].find(y=>y.id===x.id)
   if(b&&equal(x,b))continue
   if(!b&&(raw[db]||[]).some(y=>id(y.id)===x.id))throw Error('不能访问其他范围的记录')
   let r=list.find(y=>id(y.id)===x.id);if(!r){r={id:resolve(key,x.id)};list.push(r)}
   if(key==='courses'){set(r,x,b,{name:'name',sessions:'lessons',price:'price',originalPrice:'originalPrice',validity:'valid',status:'status',description:'intro',purchaseNotice:'notice',cover:'cover'});r.unitPrice=r.lessons?r.price/r.lessons:0}
   if(key==='classes'){set(r,x,b,{name:'name',type:'type',teacher:'teacher',assistant:'assistant',room:'room',schedule:'schedule',deduction:'deduction'});if(!b||x.course!==b.course)r.courseId=byName('courses',x.course);if(!b||x.status!==b.status)r.status=x.status==='已结课'?'已结课':'进行中'}
   if(key==='students'){
    set(r,x,b,{name:'name',gender:'gender',age:'age',phone:'phone',total:'total',used:'attended',leave:'leave',paid:'fee',joined:'joined'})
    if(!b||x.className!==b.className)r.classId=byName('classes',x.className)
    if(!b||x.course!==b.course)r.courseId=byName('courses',x.course)
    if(!b||x.total!==b.total||x.used!==b.used)r.remaining=(r.remaining??((b?.total||0)-(b?.used||0)))+(x.total-(b?.total||0))-(x.used-(b?.used||0))
    if(!b)r.parentStatus='未绑定'
    if(!b||['parent','parentPhone','relation'].some(k=>x[k]!==b[k])) {result.parents ||= [];let p=result.parents.find(p=>p.studentId===r.id);if(!p){p={id:`pc_parent_${x.id}`,studentId:r.id};result.parents.push(p)}p.name=x.parent;p.phone=x.parentPhone;p.relation=x.relation}
   }
   if(key==='classrooms')set(r,x,b,{name:'name',capacity:'capacity',note:'note',status:'status'})
   if(key==='staff'){set(r,x,b,{name:'name',phone:'phone',status:'status',joined:'joinedAt',invitedBy:'inviter'});if(!b||x.role!==b.role){r.roleKey=x.role==='老师'?'teacher':'admin';r.role=x.role==='老师'?'老师':'机构管理员'}}
   if(key==='lessons'){
    if(!b)r.attendance={}
    set(r,x,b,{date:'date',name:'className',teacher:'teacher',assistant:'assistant',room:'room',type:'type',deduction:'deduction',color:'color'})
    if(!b||x.start!==b.start||x.end!==b.end)r.time=`${x.start}-${x.end}`
    if(!b||x.name!==b.name){const c=pc.classes.find(c=>c.name===x.name);if(!c)throw Error('请通过已有班级安排课节，独立单次课暂未完成两端适配');r.classId=resolve('classes',c.id)}
    if(!b||!equal(x.students,b.students))r.studentIds=x.students.map(n=>resolve('students',n))
    if(!b||x.status!==b.status)r.status=x.status==='已完成'?'已点名':x.status==='已停课'?'已停课':'待点名'
   }
   if(key==='enrollments'){
    set(r,x,b,{sessions:'lessons',gift:'gifted',previousUsed:'historical',historyImage:'historyImage',price:'price',paid:'amount',date:'date',note:'note',targetType:'type'})
    if(!b||x.student!==b.student)r.studentId=byName('students',x.student)
    if(!b||x.target!==b.target||x.targetType!==b.targetType){if(x.targetType==='按班级'){r.classId=byName('classes',x.target);const c=pc.classes.find(c=>c.name===x.target);r.courseId=byName('courses',c.course)}else{r.courseId=byName('courses',x.target);r.classId=''}}
    if(!b||x.type!==b.type)r.registrationType=x.type==='续费'?'续费':'新签'
    if(!b||x.paid!==b.paid)r.confirmed=true
   }
   if(key==='works'){set(r,x,b,{date:'date',title:'title',dataUrl:'image'});r.note=x.title;r.type=x.kind==='视频'?'video':'image';r.studentId=resolve('students',x.studentId)}
   if(key==='messages')set(r,x,b,{type:'type',title:'title',content:'content',time:'time',read:'read'})
   if(key==='importHistory'){set(r,x,b,{fileName:'fileName',count:'success',importedAt:'time',status:'status',templateVersion:'templateVersion'});r.failed=x.status==='失败'?1:0}
  }
  if(key==='students'){const removed=(raw.students||[]).filter(x=>visible.has(id(x.id))&&!nextIds.has(id(x.id)));for(const old of removed){for(const registration of result.registrations||[])if(registration.studentId===old.id)registration.studentName=old.name;result.parents=(result.parents||[]).filter(x=>x.studentId!==old.id)}}
  result[db]=list
 }
 for(const lesson of pc.lessons)if(before.attendance[lesson.id]&&!pc.attendance[lesson.id])throw Error('不能遗漏已有点名数据')
 for(const [lid,marks] of Object.entries(pc.attendance)) {
  if(equal(marks,before.attendance[lid]))continue
  const lesson=result.sessions.find(x=>x.id===resolve('lessons',lid))
  if(!lesson||!pc.lessons.some(x=>x.id===Number(lid)))throw Error('点名课节不存在')
  lesson.attendance=Object.fromEntries(Object.entries(marks).map(([sid,v])=>{if(!pc.students.some(x=>x.id===Number(sid))||!pc.lessons.find(x=>x.id===Number(lid))?.students.includes(Number(sid))||!attendanceKeys[v])throw Error('点名记录无效');return [resolve('students',sid),attendanceKeys[v]]}))
 }
 if(!equal(pc.performances,before.performances)) {
  result.pcPerformances=[...(raw.pcPerformances||[]).filter(x=>!ownedStudents.has(x.studentId)),...pc.performances.filter(x=>!x.lessonId)]
  for(const x of pc.performances.filter(x=>x.lessonId)){
   if(!pc.students.some(y=>y.id===x.studentId)||!pc.lessons.some(y=>y.id===x.lessonId))throw Error('课堂表现关联无效')
   const l=result.sessions.find(y=>y.id===resolve('lessons',x.lessonId)),sid=resolve('students',x.studentId)
   l.performance ||= {};l.pcPerformance ||= {};l.performance[sid]=x.comment||x.tags.join('、')||'已评价';l.pcPerformance[sid]={rating:x.rating,comment:x.comment,tags:x.tags}
  }
 }
 if(m.roleKey==='admin') {
  if(!equal(pc.organization,before.organization))result.institution={...result.institution,...pc.organization}
  if(!equal(pc.notificationPrefs,before.notificationPrefs)){result.notificationSettings={...result.notificationSettings,attendance:pc.notificationPrefs.attendance,suspension:pc.notificationPrefs.stop};result.pcNotificationPrefs=pc.notificationPrefs}
 }
 if(!equal(pc.feedbacks,before.feedbacks))result.pcFeedbacks=m.roleKey==='admin'?pc.feedbacks:[...(raw.pcFeedbacks||[]),...pc.feedbacks]
 if(pc.session.avatar!==before.session.avatar){const own=(result.members||[]).find(x=>x.name===m.name);if(own)own.avatar=String(pc.session.avatar||'').replace(/^\/api\/assets\/avatars\//,'/images/avatars/').replace(/^\/ui\//,'/images/')}
 // Keep derived class counts in agreement with the shared student records.
 if(!equal(pc.students,before.students)||!equal(pc.classes,before.classes))for(const c of result.classes||[])c.studentCount=(result.students||[]).filter(s=>s.classId===c.id).length
 return result
}
module.exports={id,toPC,mergePC,scope,equal}
