// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import router from './index'
import { useAppStore } from '../stores/app'

describe('角色路由权限', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('老师不能进入管理员机构配置页面', async () => {
    const store = useAppStore()
    store.login('13800006802', '老师')
    await router.push('/management/courses')
    expect(router.currentRoute.value.path).toBe('/organization')
  })

  it('已移除的家长端地址会回到教务首页', async () => {
    const store = useAppStore()
    store.login('13800006802', '超级管理员')
    await router.push('/parent')
    expect(router.currentRoute.value.path).toBe('/organization')
  })

  it('未登录用户会被送到登录页', async () => {
    const store = useAppStore()
    store.logout()
    await router.push('/students')
    expect(router.currentRoute.value.path).toBe('/login')
  })

  it('未登录用户也能打开公开课程分享页', async () => {
    const store = useAppStore()
    store.logout()
    await router.push('/share/course/1')
    expect(router.currentRoute.value.path).toBe('/share/course/1')
  })

  it('无效地址和已移除的家长管理入口会回到安全入口', async () => {
    const store = useAppStore()
    store.login('13800006802', '超级管理员')
    await router.push('/not-a-real-page')
    expect(router.currentRoute.value.path).toBe('/organization')
    await router.push('/management/parents')
    expect(router.currentRoute.value.path).toBe('/organization')
  })
})
