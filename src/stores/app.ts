import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { api } from '../utils/api'

export type Student = {
  avatar?: string; creditOffset?: number; id: number; name: string; gender: '男' | '女'; age: number; phone: string; parent: string; parentPhone: string;
  relation?: '爸爸' | '妈妈' | '爷爷' | '奶奶' | '外公' | '外婆' | '家长'; course: string; className: string; total: number; used: number; leave: number; paid: number; status: '在读' | '已结束' | '欠费'; joined: string
}
export type Lesson = {
  id: number; date: string; start: string; end: string; name: string; type: string; teacher: string; assistant?: string; room: string; students: number[]; status: '待上课' | '待点名' | '已完成' | '已停课'; color: string; deduction?: number
}
export type Course = { id: number; name: string; sessions: number; price: number; originalPrice: number; validity: string; status: '正常' | '已下架'; description: string; purchaseNotice?: string; cover?: string }
export type ClassGroup = { id: number; name: string; course: string; type: '班级' | '1对1' | '试听' | '预约课'; teacher: string; assistant: string; room: string; students: number; schedule: string; deduction?: number; status: '开课中' | '已结课' }
export type Classroom = { id: number; name: string; capacity: number; note: string; status: '可用' | '停用' }
export type Staff = { avatar?: string; id: number; name: string; role: '超级管理员' | '管理员' | '老师'; phone: string; status: '正常' | '停用'; joined: string; invitedBy?: string }
export type Enrollment = { id: number; student: string; type: '新报名' | '续费'; targetType?: '按班级' | '按课程'; target: string; sessions: number; gift: number; previousUsed?: number; historyImage?: string; price: number; paid: number; date: string; note: string }
export type Organization = { name: string; slogan: string; region: string; phone: string; address: string; logo?: string }
export type Session = { authenticated: boolean; name: string; phone: string; role: '超级管理员' | '管理员' | '老师'; avatar?: string }
export type Performance = { id: number; studentId: number; lessonId?: number; date: string; teacher: string; rating: number; comment: string; tags: string[] }
export type StudentWork = { id: number; studentId: number; date: string; title: string; kind: '图片' | '视频'; dataUrl: string }
export type Message = { id: number; type: '点名' | '停课' | '系统' | '报名'; title: string; content: string; time: string; read: boolean }
export type ImportRecord = { id: number; fileName: string; count: number; importedAt: string; status: '成功' | '失败'; templateVersion?: string }
export type Feedback = { id: number; type: string; content: string; contact: string; submittedAt: string }

const seedStudents: Student[] = [
  { id: 1, name: '陈一诺', gender: '女', age: 8, phone: '138****1023', parent: '陈妈妈', parentPhone: '139****1620', relation:'妈妈', course: '少儿创意美术', className: '少儿创意美术 A 班', total: 32, used: 18, leave: 1, paid: 3680, status: '在读', joined: '2026-03-12' },
  { id: 2, name: '林子墨', gender: '男', age: 7, phone: '186****3478', parent: '林爸爸', parentPhone: '186****3478', relation:'爸爸', course: '硬笔书法', className: '硬笔书法进阶班', total: 24, used: 26, leave: 2, paid: 2880, status: '欠费', joined: '2026-01-08' },
  { id: 3, name: '周可欣', gender: '女', age: 9, phone: '无', parent: '周妈妈', parentPhone: '137****8812', relation:'妈妈', course: '儿童中国舞', className: '儿童中国舞启蒙', total: 48, used: 12, leave: 0, paid: 5200, status: '在读', joined: '2026-06-18' },
  { id: 4, name: '王浩宇', gender: '男', age: 10, phone: '无', parent: '王爸爸', parentPhone: '135****2677', relation:'爸爸', course: '少儿创意美术', className: '少儿创意美术 A 班', total: 16, used: 16, leave: 1, paid: 1680, status: '已结束', joined: '2025-11-26' },
  { id: 5, name: '许安然', gender: '女', age: 6, phone: '无', parent: '许妈妈', parentPhone: '133****6126', relation:'妈妈', course: '儿童中国舞', className: '儿童中国舞启蒙', total: 24, used: 7, leave: 1, paid: 2800, status: '在读', joined: '2026-07-03' },
  { id: 6, name: '赵梓涵', gender: '女', age: 11, phone: '189****7031', parent: '赵妈妈', parentPhone: '189****7031', relation:'妈妈', course: '素描基础', className: '成人素描体验课', total: 12, used: 4, leave: 0, paid: 1580, status: '在读', joined: '2026-08-19' },
]
const seedLessons: Lesson[] = [
  { id: 1, date: '2026-10-01', start: '09:00', end: '10:00', name: '少儿创意美术 A 班', type: '班级', teacher: '林老师', room: '画室 01', students: [1,4], status: '待点名', color: '#1769e8' },
  { id: 2, date: '2026-10-01', start: '14:00', end: '15:30', name: '硬笔书法进阶班', type: '班级', teacher: '周老师', room: '书法室', students: [2], status: '待点名', color: '#10a37f' },
  { id: 3, date: '2026-10-01', start: '16:30', end: '17:30', name: '儿童中国舞启蒙', type: '班级', teacher: '王老师', room: '舞蹈室 02', students: [3,5], status: '待上课', color: '#f59e0b' },
  { id: 4, date: '2026-10-01', start: '19:00', end: '20:00', name: '成人素描体验课', type: '试听', teacher: '林老师', room: '画室 02', students: [6], status: '待上课', color: '#ec4899' },
  { id: 5, date: '2026-10-02', start: '10:00', end: '11:30', name: '少儿创意美术 A 班', type: '班级', teacher: '林老师', room: '画室 01', students: [1,4], status: '待上课', color: '#1769e8' },
  { id: 6, date: '2026-10-03', start: '15:00', end: '16:00', name: '硬笔书法进阶班', type: '班级', teacher: '周老师', room: '书法室', students: [2], status: '待上课', color: '#10a37f' },
]
const seedCourses: Course[] = [
  { id: 1, name: '少儿创意美术', sessions: 32, price: 3680, originalPrice: 4280, validity: '一年', status: '正常', description: '培养孩子的审美、观察与创意表达能力', purchaseNotice:'开课后已消耗课次按单课时价格结算；请假请至少提前 2 小时联系老师。' },
  { id: 2, name: '硬笔书法', sessions: 24, price: 2880, originalPrice: 3200, validity: '半年', status: '正常', description: '从基本笔画到结构章法的系统训练', purchaseNotice:'课程用品由机构统一提供，请按时到课。' },
  { id: 3, name: '儿童中国舞', sessions: 48, price: 5200, originalPrice: 5880, validity: '一年', status: '正常', description: '基础体态、节奏与舞蹈表现力训练', purchaseNotice:'请自备舞蹈服和软底舞蹈鞋。' },
  { id: 4, name: '素描基础', sessions: 12, price: 1580, originalPrice: 1880, validity: '三个月', status: '正常', description: '认识结构、光影与基础造型方法', purchaseNotice:'报名后 7 天内可申请调班。' },
]
const seedClasses: ClassGroup[] = [
  { id: 1, name: '少儿创意美术 A 班', course: '少儿创意美术', type: '班级', teacher: '林老师', assistant: '许老师', room: '画室 01', students: 12, schedule: '每周四 09:00—10:00', status: '开课中' },
  { id: 2, name: '硬笔书法进阶班', course: '硬笔书法', type: '班级', teacher: '周老师', assistant: '', room: '书法室', students: 10, schedule: '每周四 14:00—15:30', status: '开课中' },
  { id: 3, name: '儿童中国舞启蒙', course: '儿童中国舞', type: '班级', teacher: '王老师', assistant: '许老师', room: '舞蹈室 02', students: 16, schedule: '每周四 16:30—17:30', status: '开课中' },
  { id: 4, name: '成人素描体验课', course: '素描基础', type: '试听', teacher: '林老师', assistant: '', room: '画室 02', students: 6, schedule: '每周四 19:00—20:00', status: '开课中' },
]
const seedClassrooms: Classroom[] = [
  { id: 1, name: '画室 01', capacity: 20, note: '画架、多媒体、洗手池', status: '可用' }, { id: 2, name: '画室 02', capacity: 12, note: '素描灯、静物台', status: '可用' },
  { id: 3, name: '书法室', capacity: 18, note: '长桌、投影仪', status: '可用' }, { id: 4, name: '舞蹈室 02', capacity: 24, note: '镜面、把杆、音响', status: '可用' },
]
const seedStaff: Staff[] = [
  { id: 1, name: '林老师', role: '超级管理员', phone: '138****6802', status: '正常', joined: '2025-09-12', invitedBy:'机构创建人' }, { id: 2, name: '周老师', role: '老师', phone: '186****2291', status: '正常', joined: '2026-01-06', invitedBy:'林老师' },
  { id: 3, name: '王老师', role: '老师', phone: '137****3419', status: '正常', joined: '2026-03-18', invitedBy:'林老师' }, { id: 4, name: '许老师', role: '老师', phone: '159****8810', status: '正常', joined: '2026-06-20', invitedBy:'林老师' },
]
const seedEnrollments: Enrollment[] = [
  { id: 1, student: '陈一诺', type: '新报名', target: '少儿创意美术 A 班', sessions: 32, gift: 0, price: 3680, paid: 3680, date: '2026-09-26', note: '' },
  { id: 2, student: '周可欣', type: '续费', target: '儿童中国舞启蒙', sessions: 24, gift: 2, price: 2800, paid: 2800, date: '2026-09-22', note: '赠送 2 课次' },
  { id: 3, student: '赵梓涵', type: '新报名', target: '成人素描体验课', sessions: 12, gift: 0, price: 1580, paid: 1580, date: '2026-09-18', note: '' },
]
const seedOrganization: Organization = { name: '青禾艺术中心', slogan: '让每个孩子发现热爱', region: '上海市 · 徐汇区', phone: '021-6688 1024', address: '漕溪北路 88 号青禾艺术中心 3 楼' }
const seedSession: Session = { authenticated: true, name: '林老师', phone: '138****6802', role: '超级管理员' }
const seedNotificationPrefs = { attendance: true, stop: true, enrollment: true, system: false, channel: '公众号与站内消息' }
const seedPerformances: Performance[] = [
  { id: 1, studentId: 1, date: '2026-09-28', teacher: '林老师', rating: 5, comment: '对色彩的感知很敏锐，构图大胆，能够独立完成作品。继续保持这份想象力！', tags: ['专注认真','创意突出'] },
  { id: 2, studentId: 3, date: '2026-09-26', teacher: '王老师', rating: 4, comment: '动作记忆很快，节奏稳定，课堂配合积极。', tags: ['节奏稳定','积极配合'] },
]
const seedWorks: StudentWork[] = [
  { id: 1, studentId: 1, date: '2026-09-28', title: '秋日的银杏树', kind: '图片', dataUrl: '' }, { id: 2, studentId: 1, date: '2026-09-21', title: '海底世界', kind: '图片', dataUrl: '' },
]
const seedMessages: Message[] = [
  { id: 1, type: '点名', title: '少儿创意美术 A 班已完成点名', content: '本节课到课 11 人，请假 1 人，课时已自动扣减。', time: '今天 10:08', read: false },
  { id: 2, type: '报名', title: '收到一笔续费报名', content: '周可欣续费儿童中国舞 24 课次，实收 ¥2,800。', time: '昨天 16:32', read: false },
  { id: 3, type: '系统', title: '月度经营数据已更新', content: '9 月经营统计已生成，可以前往统计页面查看。', time: '09月30日', read: true },
]

export const useAppStore = defineStore('app', () => {
  const online = import.meta.env.MODE !== 'test' && import.meta.env.VITE_DEMO_MODE !== 'true'
  const saved = online ? null : localStorage.getItem('xiaoketong-pc-data')
  let parsed:Record<string,any>|null=null
  try { parsed=saved?JSON.parse(saved):null } catch { localStorage.removeItem('xiaoketong-pc-data') }
  const students = ref<Student[]>(parsed?.students || structuredClone(seedStudents))
  students.value.forEach(student=>{delete (student as any).bound;delete (student as any).inviteSentAt;if(student.status==='欠费'&&student.used<=student.total)student.status=student.used===student.total?'已结束':'在读'})
  const lessons = ref<Lesson[]>(parsed?.lessons || structuredClone(seedLessons))
  const attendance = ref<Record<number, Record<number, '到课' | '请假' | '跳过'>>>(parsed?.attendance || {})
  const courses = ref<Course[]>(parsed?.courses || structuredClone(seedCourses))
  const classes = ref<ClassGroup[]>(parsed?.classes || structuredClone(seedClasses))
  students.value.forEach(student=>{const group=classes.value.find(item=>item.name===student.className);if(group)student.course=group.course})
  const classrooms = ref<Classroom[]>(parsed?.classrooms || structuredClone(seedClassrooms))
  const staff = ref<Staff[]>(parsed?.staff || structuredClone(seedStaff))
  const enrollments = ref<Enrollment[]>(parsed?.enrollments || structuredClone(seedEnrollments))
  const organization = ref<Organization>(parsed?.organization || structuredClone(seedOrganization))
  const session = ref<Session>(parsed?.session || structuredClone(seedSession))
  if(!['超级管理员','管理员','老师'].includes(String(session.value.role)))session.value=structuredClone(seedSession)
  const performances = ref<Performance[]>(parsed?.performances || structuredClone(seedPerformances))
  const works = ref<StudentWork[]>(parsed?.works || structuredClone(seedWorks))
  const messages = ref<Message[]>(parsed?.messages || structuredClone(seedMessages))
  const importHistory = ref<ImportRecord[]>(parsed?.importHistory || [])
  const feedbacks = ref<Feedback[]>(parsed?.feedbacks || [])
  const notificationPrefs = ref(parsed?.notificationPrefs || structuredClone(seedNotificationPrefs))
  function exportLocalState() { return { students: students.value, lessons: lessons.value, attendance: attendance.value, courses: courses.value, classes: classes.value, classrooms: classrooms.value, staff: staff.value, enrollments: enrollments.value, organization: organization.value, session: session.value, performances: performances.value, works: works.value, messages: messages.value, importHistory: importHistory.value, feedbacks: feedbacks.value, notificationPrefs: notificationPrefs.value } }
  const syncStatus = ref('未登录')
  const syncError = ref('')
  const tenantId = ref('')
  const institutions = ref<Array<{id:string;name:string;role:string}>>([])
  let revision = 0, applying = false, dirty = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let inFlight: Promise<boolean> | null = null
  const refs: Record<string, any> = { students, lessons, attendance, courses, classes, classrooms, staff, enrollments, organization, session, performances, works, messages, importHistory, feedbacks, notificationPrefs }
  function applyState(value: Record<string,any>) {
    applying = true
    for (const [key, target] of Object.entries(refs)) if (key in value) target.value = value[key]
    applying = false
  }
  function clearState() {
    applying = true
    for (const [key,target] of Object.entries(refs)) target.value = ['attendance','organization','notificationPrefs'].includes(key) ? {} : key==='session' ? {authenticated:false,name:'',phone:'',role:'管理员'} : []
    applying = false
  }
  if (online) clearState()
  watch(Object.values(refs), () => {
    if (!online) { localStorage.setItem('xiaoketong-pc-data', JSON.stringify(exportLocalState())); return }
    if (applying || !session.value.authenticated || !tenantId.value) return
    dirty = true
    if (syncError.value) return
    syncStatus.value = '有修改待保存'
    clearTimeout(timer)
    timer = setTimeout(() => { void saveRemote() }, 600)
  }, { deep: true, flush: 'sync' })
  async function saveRemote(): Promise<boolean> {
    clearTimeout(timer)
    if (inFlight) { const ok = await inFlight; if (!ok) return false; return saveRemote() }
    if (!dirty) return !syncError.value
    if (syncError.value) return false
    const payload = JSON.parse(JSON.stringify(exportLocalState()))
    dirty = false; syncStatus.value = '正在保存…'
    inFlight = (async () => {
      try {
        const result = await api(`/state?tenantId=${encodeURIComponent(tenantId.value)}`, { method:'PUT', body:JSON.stringify({revision,state:payload}) })
        revision=result.revision; syncStatus.value='已保存到数据库'; return true
      } catch (error: any) {
        dirty=true; syncError.value=error.message; syncStatus.value='保存失败'; return false
      }
    })()
    const ok = await inFlight; inFlight=null
    if (ok && dirty) return saveRemote()
    return ok
  }
  async function retrySave() { syncError.value=''; return saveRemote() }
  async function reloadRemote(discard = false) {
    if (!tenantId.value || inFlight || (dirty && !discard)) return
    const result = await api(`/state?tenantId=${encodeURIComponent(tenantId.value)}`)
    revision=result.revision; dirty=false; syncError.value=''; applyState(result.state); syncStatus.value='已连接数据库'
  }
  async function switchInstitution(id: string) {
    if (id===tenantId.value) return
    if (!await saveRemote()) throw new Error('当前修改尚未保存，请先处理保存错误')
    const result = await api(`/state?tenantId=${encodeURIComponent(id)}`)
    tenantId.value=id; sessionStorage.setItem('xiaoketong-pc-tenant',id); revision=result.revision; dirty=false; syncError.value=''; applyState(result.state); syncStatus.value='已连接数据库'
  }
  async function initializeRemote() {
    if (!online) return
    try {
      const result = await api('/institutions'); institutions.value=result.institutions
      if (!institutions.value.length) throw new Error('账号尚未关联可用机构')
      const preferred=sessionStorage.getItem('xiaoketong-pc-tenant');await switchInstitution(institutions.value.find(x=>x.id===preferred)?.id||institutions.value[0]!.id)
    } catch(error:any) { clearState(); if(error.status!==401) syncError.value=error.message }
  }
  async function loginRemote(username:string,password:string) {
    await api('/login',{method:'POST',body:JSON.stringify({username,password})})
    await initializeRemote()
    if (!session.value.authenticated) throw new Error(syncError.value||'登录后读取机构失败')
  }
  function exportPending() {
    const url=URL.createObjectURL(new Blob([JSON.stringify({tenantId:tenantId.value,revision,state:exportLocalState()},null,2)],{type:'application/json'}))
    const link=document.createElement('a');link.href=url;link.download='小课通-未保存修改.json';link.click();URL.revokeObjectURL(url)
  }
  if (online && typeof window !== 'undefined') {
    window.addEventListener('beforeunload',event=>{if(dirty||inFlight){event.preventDefault();event.returnValue=''}})
  }
  function remainingLessons(student?: Student) { return student ? student.total-student.used+(student.creditOffset||0) : 0 }
  function studentStatus(student: Student): Student['status'] { const left=remainingLessons(student);return left<0?'欠费':left===0?'已结束':'在读' }
  const activeStudents = computed(() => students.value.filter(s => s.status === '在读').length)
  function nextId(collection: Array<{id:number}>) { const maxId=collection.reduce((max,item)=>Math.max(max,item.id),0);return Math.max(Date.now(),maxId+1) }
  function addStudent(student: Omit<Student, 'id'>) { students.value.unshift({ ...student, id: nextId(students.value) }) }
  function addLesson(lesson: Omit<Lesson, 'id'>) { lessons.value.push({ ...lesson, id: nextId(lessons.value) }) }
  function addRecord<T extends { id: number }>(collection: T[], record: Omit<T, 'id'>) { collection.unshift({ ...record, id: nextId(collection) } as T) }
  function updateRecord<T extends { id: number }>(collection: T[], id: number, patch: Partial<T>) { const index = collection.findIndex(item => item.id === id); if (index >= 0) collection[index] = { ...collection[index], ...patch } }
  function removeRecord<T extends { id: number }>(collection: T[], id: number) { const index = collection.findIndex(item => item.id === id); if (index >= 0) collection.splice(index, 1) }
  function finishAttendance(lessonId: number, result: Record<number, '到课' | '请假' | '跳过'>, deduction = 1) {
    const previous = attendance.value[lessonId] || {}
    const firstCompletion = Object.keys(previous).length === 0
    attendance.value[lessonId] = result
    const lesson = lessons.value.find(l => l.id === lessonId)
    const previousDeduction = lesson?.deduction || 1
    if (lesson) { lesson.status = '已完成'; lesson.deduction = deduction }
    Object.entries(result).forEach(([id, status]) => { const student = students.value.find(s => s.id === Number(id)); if (!student)return; const before=previous[Number(id)]; if(before==='到课')student.used=Math.max(0,student.used-previousDeduction); if(status==='到课')student.used+=deduction; if(before!=='请假'&&status==='请假')student.leave+=1; if(before==='请假'&&status!=='请假')student.leave=Math.max(0,student.leave-1); student.status=studentStatus(student) })
    if(firstCompletion&&lesson) pushMessage('点名',`${lesson.name}已完成点名`,`到课 ${Object.values(result).filter(v=>v==='到课').length} 人，请假 ${Object.values(result).filter(v=>v==='请假').length} 人，课时已同步扣减。`)
  }
  function pushMessage(type: Message['type'], title: string, content: string) { const enabled={点名:notificationPrefs.value.attendance,停课:notificationPrefs.value.stop,报名:notificationPrefs.value.enrollment,系统:notificationPrefs.value.system}[type];if(!enabled)return;messages.value.unshift({ id: nextId(messages.value), type, title, content, time: '刚刚', read: false }) }
  function login(phone: string, role: Session['role'] = '超级管理员', staffId?: number) {
    if (online) throw new Error('请使用账号密码登录')
    const member = role === '老师'
      ? staff.value.find(item => item.id === staffId && item.role === '老师' && item.status === '正常') || staff.value.find(item => item.role === '老师' && item.status === '正常')
      : staff.value.find(item => item.role === role && item.status === '正常') || staff.value.find(item => item.role === '超级管理员' && item.status === '正常')
    session.value = { authenticated: true, name: member?.name || '林老师', phone, role }
  }
  async function logout() { if(online){if(!await saveRemote())throw new Error('修改未保存，暂不能退出');await api('/logout',{method:'POST',body:'{}'});tenantId.value='';institutions.value=[];clearState();syncStatus.value='未登录'}else session.value.authenticated=false }
  function resetDemo() { if(online)throw new Error('数据库模式禁止重置演示数据'); const authenticated=session.value.authenticated;students.value = structuredClone(seedStudents); lessons.value = structuredClone(seedLessons); attendance.value = {}; courses.value = structuredClone(seedCourses); classes.value = structuredClone(seedClasses); classrooms.value = structuredClone(seedClassrooms); staff.value = structuredClone(seedStaff); enrollments.value = structuredClone(seedEnrollments); organization.value = structuredClone(seedOrganization);session.value={...structuredClone(seedSession),authenticated}; performances.value=structuredClone(seedPerformances); works.value=structuredClone(seedWorks); messages.value=structuredClone(seedMessages); importHistory.value=[];feedbacks.value=[];notificationPrefs.value=structuredClone(seedNotificationPrefs) }
  return { remainingLessons, studentStatus, online, syncStatus, syncError, tenantId, institutions, saveRemote, retrySave, reloadRemote, switchInstitution, initializeRemote, loginRemote, exportPending, students, lessons, attendance, courses, classes, classrooms, staff, enrollments, organization, session, performances, works, messages, importHistory, feedbacks, notificationPrefs, activeStudents, addStudent, addLesson, addRecord, updateRecord, removeRecord, finishAttendance, pushMessage, login, logout, resetDemo }
})
