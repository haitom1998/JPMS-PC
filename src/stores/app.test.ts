// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAppStore } from './app'

describe('小课通业务状态', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('重复修改点名不会重复扣减课时', () => {
    const store = useAppStore()
    store.resetDemo()
    const before = store.students.find(student => student.id === 1)!.used
    const messagesBefore = store.messages.length
    store.finishAttendance(1, { 1: '到课', 4: '请假' })
    expect(store.students.find(student => student.id === 1)!.used).toBe(before + 1)
    expect(store.messages.length).toBe(messagesBefore + 1)
    store.finishAttendance(1, { 1: '到课', 4: '请假' })
    expect(store.students.find(student => student.id === 1)!.used).toBe(before + 1)
    expect(store.messages.length).toBe(messagesBefore + 1)
    store.finishAttendance(1, { 1: '到课', 4: '请假' }, 2)
    expect(store.students.find(student => student.id === 1)!.used).toBe(before + 2)
    store.finishAttendance(1, { 1: '请假', 4: '到课' })
    expect(store.students.find(student => student.id === 1)!.used).toBe(before)
  })

  it('修正超课点名后会恢复正确的课时状态', () => {
    const store = useAppStore()
    store.resetDemo()
    const student = store.students.find(item => item.id === 4)!
    expect(student.used).toBe(student.total)
    store.finishAttendance(1, { 1: '跳过', 4: '到课' })
    expect(student.status).toBe('欠费')
    store.finishAttendance(1, { 1: '跳过', 4: '跳过' })
    expect(student.used).toBe(student.total)
    expect(student.status).toBe('已结束')
  })

  it('课程支持新增、修改和删除', () => {
    const store = useAppStore()
    store.resetDemo()
    store.addRecord(store.courses, { name: '测试课程', sessions: 10, price: 1000, originalPrice: 1200, validity: '半年', status: '正常', description: '测试' })
    const created = store.courses.find(course => course.name === '测试课程')!
    expect(created).toBeTruthy()
    store.updateRecord(store.courses, created.id, { price: 900 })
    expect(store.courses.find(course => course.id === created.id)?.price).toBe(900)
    store.removeRecord(store.courses, created.id)
    expect(store.courses.some(course => course.id === created.id)).toBe(false)
  })

  it('同一批次连续新增记录仍会生成唯一主键', () => {
    const store = useAppStore()
    for (let index = 0; index < 20; index++) store.addRecord(store.courses, { name: `批量课程${index}`, sessions: 10, price: 1000, originalPrice: 1200, validity: '半年', status: '正常', description: '测试' })
    const ids = store.courses.slice(0, 20).map(course => course.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('加载数据时会按班级关系归一化学员课程', () => {
    const store = useAppStore()
    const student = store.students.find(item => item.id === 6)!
    const group = store.classes.find(item => item.name === student.className)!
    expect(student.course).toBe(group.course)
    expect(store.courses.some(course => course.name === student.course)).toBe(true)
  })

  it('登录与退出会更新会话状态', () => {
    const store = useAppStore()
    store.logout()
    expect(store.session.authenticated).toBe(false)
    store.login('13800006802', '老师', 3)
    expect(store.session).toMatchObject({ authenticated: true, role: '老师', name: '王老师' })
  })

  it('课堂评价、学生作品和消息可持久化到业务状态', () => {
    const store = useAppStore()
    store.resetDemo()
    store.addRecord(store.performances, { studentId: 1, date: '2026-10-01', teacher: '林老师', rating: 5, comment: '课堂表现很好', tags: ['专注'] })
    store.addRecord(store.works, { studentId: 1, date: '2026-10-01', title: '测试作品', kind: '图片', dataUrl: '' })
    store.messages[0].read = true
    expect(store.performances.some(item => item.comment === '课堂表现很好')).toBe(true)
    expect(store.works.some(item => item.title === '测试作品')).toBe(true)
    expect(store.messages[0].read).toBe(true)
  })

  it('消息偏好会控制后续站内消息生成', () => {
    const store = useAppStore()
    store.resetDemo()
    const before = store.messages.length
    store.notificationPrefs.attendance = false
    store.pushMessage('点名', '不应出现', '关闭点名通知后不生成')
    expect(store.messages).toHaveLength(before)
    store.notificationPrefs.attendance = true
    store.pushMessage('点名', '点名完成', '应生成一条通知')
    expect(store.messages).toHaveLength(before + 1)
  })

  it('重置演示数据会同步恢复会话身份与通知偏好', () => {
    const store = useAppStore()
    store.session.name = '临时昵称'
    store.session.role = '老师'
    store.notificationPrefs.attendance = false
    store.students[0].used = 999
    store.resetDemo()
    expect(store.session).toMatchObject({ authenticated: true, name: '林老师', role: '超级管理员' })
    expect(store.notificationPrefs.attendance).toBe(true)
    expect(store.students.find(student => student.id === 1)?.used).toBe(18)
  })

  it('意见反馈会保存到本地业务状态', () => {
    const store = useAppStore()
    store.addRecord(store.feedbacks, { type: '产品建议', content: '希望增加打印功能', contact: '13800000000', submittedAt: '2026-10-01 16:00' })
    expect(store.feedbacks[0]).toMatchObject({ type: '产品建议', content: '希望增加打印功能' })
  })
})
