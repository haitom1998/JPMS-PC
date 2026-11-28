const assert = require('assert')
const Module = require('module')
const XLSX = require('xlsx')

const originalLoad = Module._load
Module._load = function(request, parent, isMain) {
  if (request === 'mysql2/promise') return { createPool() { throw new Error('MySQL 不应在纯函数测试中访问') } }
  if (request === 'wx-server-sdk') return {
    DYNAMIC_CURRENT_ENV: 'test',
    init() {},
    database() { return { command: {}, collection() { throw new Error('数据库不应在纯函数测试中访问') } } },
    getWXContext() { return { OPENID: 'test-openid', APPID: 'test-appid' } }
  }
  return originalLoad.call(this, request, parent, isMain)
}

const api = require('./index')._test
Module._load = originalLoad

const snapshot = {
  institution: { name: '星芽成长中心' },
  currentUser: { name: '管理员', roleKey: 'admin' },
  members: [{ id: 'u2', name: '王老师', roleKey: 'teacher' }],
  courses: [{ id: 'c1', name: '美术' }, { id: 'c2', name: '书法' }],
  classrooms: [{ id: 'r1', name: '画室' }],
  classes: [{ id: 'b1', courseId: 'c1', teacher: '王老师' }, { id: 'b2', courseId: 'c2', teacher: '李老师' }],
  students: [{ id: 's1', classId: 'b1', name: '甲' }, { id: 's2', classId: 'b2', name: '乙' }],
  sessions: [{ id: 'l1', classId: 'b1' }, { id: 'l2', classId: 'b2' }],
  registrations: [{ id: 'o1', studentId: 's1' }, { id: 'o2', studentId: 's2' }],
  parents: [{ id: 'p1', studentId: 's1', phone: '13800000000' }, { id: 'p2', studentId: 's2', phone: '13900000000' }],
  works: [{ id: 'w1', studentId: 's1' }, { id: 'w2', studentId: 's2' }],
  messages: [{ id: 'm1' }], importTasks: [], operationLog: [], notificationSettings: {}
}

const teacher = api.teacherSnapshot(snapshot, { roleKey: 'teacher', name: '王老师' })
assert.deepStrictEqual(teacher.classes.map(item => item.id), ['b1'])
assert.deepStrictEqual(teacher.students.map(item => item.id), ['s1'])
assert.deepStrictEqual(teacher.sessions.map(item => item.id), ['l1'])
assert.deepStrictEqual(teacher.parents.map(item => item.id), ['p1'])
assert.deepStrictEqual(teacher.messages, [])

const parent = api.parentSnapshot(snapshot, 's1')
assert.deepStrictEqual(parent.students.map(item => item.id), ['s1'])
assert.deepStrictEqual(parent.sessions.map(item => item.id), ['l1'])
assert.deepStrictEqual(parent.works.map(item => item.id), ['w1'])
assert.deepStrictEqual(parent.registrations, [])
assert.deepStrictEqual(parent.members, [])

const admin = api.memberSnapshot(snapshot, { roleKey: 'admin', name: '', phone: '' })
assert.strictEqual(admin.currentUser.name, '管理员')
assert.strictEqual(admin.currentUser.role, '机构管理员')

const workbook = XLSX.utils.book_new()
XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['学员姓名', '报名课次'], ['林一诺', 24]]), '学员')
const parsed = api.readWorkbookBuffer(XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }))
assert.deepStrictEqual(parsed.headers, ['学员姓名', '报名课次'])
assert.deepStrictEqual(parsed.rows, [['林一诺', '24']])

console.log('cloud-verification-pass: teacher-scope, parent-privacy, xlsx-parser')
