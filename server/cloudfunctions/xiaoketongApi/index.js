const cloud = require('wx-server-sdk')
const XLSX = require('xlsx')
const mysqlStore = require('./mysql-store')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

function identity() {
  const context = cloud.getWXContext()
  return { openid: context.OPENID, appid: context.APPID, unionid: context.UNIONID || '' }
}

async function membershipFor(openid, tenantId) {
  return mysqlStore.membershipFor(openid, tenantId)
}

async function listInstitutions() {
  const memberships = await mysqlStore.membershipsFor(identity().openid)
  const institutions = await Promise.all(memberships.map(async membership => {
    const tenant = await mysqlStore.tenantById(membership.tenantId)
    return { tenantId: membership.tenantId, name: tenant.snapshot && tenant.snapshot.institution && tenant.snapshot.institution.name || '未命名机构', roleKey: membership.roleKey }
  }))
  return { ok: true, institutions }
}

async function bootstrap(event) {
  await mysqlStore.ensureSchema()
  const user = identity()
  let membership = await membershipFor(user.openid, event.tenantId)
  if (!membership && event.tenantId) throw new Error('您没有该机构的访问权限')
  if (!membership) membership = await mysqlStore.createTenantWithAdmin(user.openid, event.snapshot || {})
  const tenant = await mysqlStore.tenantById(membership.tenantId)
  const rawSnapshot = tenant.snapshot || {}
  const snapshot = membership.roleKey === 'parent' ? parentSnapshot(rawSnapshot, membership.studentId) : membership.roleKey === 'teacher' ? teacherSnapshot(rawSnapshot, membership) : memberSnapshot(rawSnapshot, membership)
  return { ok: true, identity: user, membership, snapshot, revision: tenant.revision || 1, database: 'mysql' }
}

function memberSnapshot(snapshot, membership) {
  const member = (snapshot.members || []).find(item => (membership.phone && item.phone === membership.phone) || (membership.name && item.name === membership.name))
  const profile = member || snapshot.currentUser || {}
  return { ...snapshot, currentUser: { ...profile, name: membership.name || profile.name || '机构成员', phone: membership.phone || profile.phone || '', role: membership.roleKey === 'admin' ? '机构管理员' : '老师', roleKey: membership.roleKey } }
}

function teacherSnapshot(snapshot, membership) {
  const base = memberSnapshot(snapshot, membership)
  const teacherName = base.currentUser.name
  const classes = (snapshot.classes || []).filter(item => item.teacher === teacherName || item.assistant === teacherName)
  const classIds = classes.map(item => item.id)
  const students = (snapshot.students || []).filter(item => classIds.includes(item.classId))
  const studentIds = students.map(item => item.id)
  return {
    schemaVersion: 3, institution: snapshot.institution || {}, currentUser: base.currentUser,
    members: (snapshot.members || []).filter(item => item.roleKey === 'teacher'), courses: snapshot.courses || [], classrooms: snapshot.classrooms || [], classes,
    students, sessions: (snapshot.sessions || []).filter(item => classIds.includes(item.classId)), registrations: (snapshot.registrations || []).filter(item => studentIds.includes(item.studentId)),
    parents: (snapshot.parents || []).filter(item => studentIds.includes(item.studentId)), works: (snapshot.works || []).filter(item => studentIds.includes(item.studentId)),
    messages: [], importTasks: [], operationLog: [], notificationSettings: snapshot.notificationSettings || { attendance: true, suspension: true, balance: true }
  }
}

function parentSnapshot(snapshot, studentId) {
  const student = (snapshot.students || []).find(item => item.id === studentId)
  if (!student) return { schemaVersion: 3, institution: snapshot.institution || {}, currentUser: { id: 'parent', name: '家长', phone: '', avatar: '/images/icons/avatar.png', role: '家长', roleKey: 'parent' }, members: [], students: [], classes: [], classrooms: [], courses: [], sessions: [], registrations: [], parents: [], works: [], messages: [], importTasks: [], operationLog: [], notificationSettings: { attendance: true, suspension: true, balance: true } }
  const klass = (snapshot.classes || []).find(item => item.id === student.classId)
  const course = klass && (snapshot.courses || []).find(item => item.id === klass.courseId)
  return {
    schemaVersion: 3, institution: snapshot.institution || {}, currentUser: { id: 'parent', name: '家长', phone: '', avatar: '/images/icons/avatar.png', role: '家长', roleKey: 'parent' }, members: [],
    students: [student], classes: klass ? [klass] : [], courses: course ? [course] : [],
    sessions: (snapshot.sessions || []).filter(item => item.classId === student.classId),
    parents: (snapshot.parents || []).filter(item => item.studentId === studentId),
    works: (snapshot.works || []).filter(item => item.studentId === studentId), messages: [], classrooms: [], registrations: [], importTasks: [], operationLog: [], notificationSettings: { attendance: true, suspension: true, balance: true }
  }
}

async function requireMembership(event) {
  const user = identity()
  const membership = await membershipFor(user.openid, event.tenantId)
  if (!membership) throw new Error('当前微信用户尚未加入机构')
  return { user, membership }
}

async function syncSnapshot(event) {
  const { membership } = await requireMembership(event)
  return syncSnapshotForMembership(event, membership)
}

async function syncSnapshotForMembership(event, membership) {
  if (!event.snapshot || typeof event.snapshot !== 'object') throw new Error('缺少有效业务快照')
  if (JSON.stringify(event.snapshot).length > 8 * 1024 * 1024) throw new Error('业务数据超过单次同步上限')
  if (membership.roleKey === 'parent') throw new Error('家长端为只读视图')
  const current = await mysqlStore.tenantById(membership.tenantId)
  if (!Number.isSafeInteger(event.revision) || event.revision < 1) throw new Error('缺少有效数据版本，请重新加载后再保存')
  if (current.revision !== event.revision) return { ok: false, conflict: true, revision: current.revision }
  let snapshot = event.snapshot
  if (membership.roleKey === 'teacher') {
    snapshot = { ...current.snapshot }
    const teacherName = membership.name
    const classIds = (snapshot.classes || []).filter(item => item.teacher === teacherName || item.assistant === teacherName).map(item => item.id)
    const studentIds = (snapshot.students || []).filter(item => classIds.includes(item.classId)).map(item => item.id)
    snapshot.sessions = mergeScoped(snapshot.sessions, event.snapshot.sessions, item => classIds.includes(item.classId))
    snapshot.students = mergeScoped(snapshot.students, event.snapshot.students, item => studentIds.includes(item.id) || classIds.includes(item.classId))
    snapshot.works = mergeScoped(snapshot.works, event.snapshot.works, item => studentIds.includes(item.studentId))
    snapshot.messages = mergeNew(snapshot.messages, event.snapshot.messages)
    snapshot.operationLog = mergeNew(snapshot.operationLog, event.snapshot.operationLog)
  }
  const updated = await mysqlStore.updateTenantSnapshot(membership.tenantId, current.revision, snapshot)
  if (!updated) return { ok: false, conflict: true, revision: current.revision }
  return { ok: true, revision: current.revision + 1 }
}

function mergeScoped(current = [], incoming = [], allowed) {
  return current.filter(item => !allowed(item)).concat((incoming || []).filter(allowed))
}

function mergeNew(current = [], incoming = []) {
  const ids = new Set(current.map(item => item.id))
  return current.concat((incoming || []).filter(item => !ids.has(item.id)))
}

async function createInvite(event) {
  const { membership } = await requireMembership(event)
  if (membership.roleKey !== 'admin') throw new Error('只有管理员可以邀请成员或家长')
  if (!['admin', 'teacher', 'parent'].includes(event.roleKey)) throw new Error('邀请角色无效')
  if (event.roleKey === 'parent' && !event.studentId) throw new Error('家长邀请缺少学员')
  const code = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
  await mysqlStore.createInvite({ code, tenantId: membership.tenantId, roleKey: event.roleKey, studentId: event.studentId || '', name: event.name || '', phone: event.phone || '', expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) })
  return { ok: true, code }
}

async function joinInvite(event) {
  const user = identity()
  const invite = await mysqlStore.inviteForCode(event.code)
  if (!invite || new Date(invite.expiresAt).getTime() < Date.now()) throw new Error('邀请已失效')
  const claimed = await mysqlStore.claimInvite(invite._id, user.openid)
  if (!claimed) throw new Error('邀请已被使用')
  try {
    const existing = await membershipFor(user.openid, invite.tenantId)
    if (!existing) await mysqlStore.addMembership({ openid: user.openid, tenantId: invite.tenantId, roleKey: invite.roleKey, studentId: invite.studentId || '', name: invite.name, phone: invite.phone })
    await mysqlStore.setInviteStatus(invite._id, '已加入')
    return { ok: true, roleKey: invite.roleKey, tenantId: invite.tenantId }
  } catch (error) {
    await mysqlStore.rollbackInvite(invite._id, user.openid)
    throw error
  }
}

async function bindPhone(event) {
  const { user, membership } = await requireMembership(event)
  if (!event.code) throw new Error('缺少手机号授权 code')
  const response = await cloud.openapi.phonenumber.getPhoneNumber({ code: event.code })
  const phone = response.phoneInfo && response.phoneInfo.phoneNumber
  await mysqlStore.updateMembershipPhone(membership._id, phone)
  return { ok: true, openid: user.openid, phone }
}

async function parseWorkbook(event) {
  await requireMembership(event)
  if (!event.fileID) throw new Error('缺少 Excel 文件')
  const downloaded = await cloud.downloadFile({ fileID: event.fileID })
  const result = readWorkbookBuffer(downloaded.fileContent)
  return { ok: true, ...result }
}

function readWorkbookBuffer(buffer) {
  const workbook = XLSX.read(buffer, { type: 'buffer' })
  const firstSheet = workbook.SheetNames[0]
  if (!firstSheet) throw new Error('Excel 中没有工作表')
  const matrix = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheet], { header: 1, raw: false, defval: '' }).map(row => row.map(value => String(value).trim()))
  return { headers: matrix.shift() || [], rows: matrix }
}

async function createImportTemplate(event) {
  await requireMembership(event)
  const workbook = XLSX.utils.book_new()
  const sheet = XLSX.utils.aoa_to_sheet([
    ['课程名称', '班级名称', '学员姓名', '性别', '年龄', '手机号', '报名课次', '实收金额'],
    ['少儿美术启蒙', '少儿美术启蒙班', '示例学员', '女', 8, '13800000000', 24, 2400]
  ])
  sheet['!cols'] = [{ wch: 18 }, { wch: 20 }, { wch: 14 }, { wch: 8 }, { wch: 8 }, { wch: 16 }, { wch: 12 }, { wch: 14 }]
  XLSX.utils.book_append_sheet(workbook, sheet, '学员导入')
  const fileContent = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' })
  const uploaded = await cloud.uploadFile({ cloudPath: `templates/小课通批量导入模板-${Date.now()}.xlsx`, fileContent })
  return { ok: true, fileID: uploaded.fileID }
}

async function sendSubscribe(event) {
  const { membership } = await requireMembership(event)
  if (membership.roleKey !== 'admin') throw new Error('只有管理员可以发送机构通知')
  if (!event.templateId || !event.touser || !event.data) throw new Error('订阅消息参数不完整')
  const response = await cloud.openapi.subscribeMessage.send({ touser: event.touser, templateId: event.templateId, page: event.page || 'pages/parent-home/index', data: event.data, miniprogramState: event.miniprogramState || 'formal', lang: 'zh_CN' })
  return { ok: true, response }
}

async function dispatchNotification(event) {
  const { membership } = await requireMembership(event)
  if (!['admin', 'teacher'].includes(membership.roleKey)) throw new Error('当前角色不能发送机构通知')
  if (!event.templateId || !event.data) throw new Error('订阅消息参数不完整')
  const parents = await mysqlStore.parentMemberships(membership.tenantId, event.studentIds || [])
  const deliveries = await Promise.all(parents.map(async parent => {
    try {
      await cloud.openapi.subscribeMessage.send({ touser: parent.openid, templateId: event.templateId, page: event.page || 'pages/parent-home/index', data: event.data, miniprogramState: event.miniprogramState || 'formal', lang: 'zh_CN' })
      return { openid: parent.openid, ok: true }
    } catch (error) { return { openid: parent.openid, ok: false, message: error.message } }
  }))
  return { ok: true, total: deliveries.length, sent: deliveries.filter(item => item.ok).length, deliveries }
}

async function migrateCloudToMysql() {
  // One-time import completed on 2026-10-01. Never overwrite live MySQL data.
  throw new Error('旧数据库迁移已完成，入口已关闭')
}

// Temporary owner-only maintenance entry; removed after live migration verification.
exports.main = async event => {
  try {
    if (event.type === 'healthcheck') return { ok: await mysqlStore.healthcheck(), database: 'mysql' }
    if (event.type === 'migrateCloudToMysql') return await migrateCloudToMysql(event)
    if (event.type === 'listInstitutions') return await listInstitutions()
    if (event.type === 'bootstrap') return await bootstrap(event)
    if (event.type === 'syncSnapshot') return await syncSnapshot(event)
    if (event.type === 'bindPhone') return await bindPhone(event)
    if (event.type === 'createInvite') return await createInvite(event)
    if (event.type === 'joinInvite') return await joinInvite(event)
    if (event.type === 'parseWorkbook') return await parseWorkbook(event)
    if (event.type === 'createImportTemplate') return await createImportTemplate(event)
    if (event.type === 'sendSubscribe') return await sendSubscribe(event)
    if (event.type === 'dispatchNotification') return await dispatchNotification(event)
    return { ok: false, message: '未知操作' }
  } catch (error) {
    console.error(event.type, error)
    return { ok: false, message: error.message || '云函数执行失败' }
  }
}

exports._test = { parentSnapshot, teacherSnapshot, memberSnapshot, readWorkbookBuffer, mergeScoped, mergeNew }
