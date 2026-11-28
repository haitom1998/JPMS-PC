// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAppStore } from './app'
const state={students:[],lessons:[],attendance:{},courses:[],classes:[],classrooms:[],staff:[],enrollments:[],organization:{name:'真实机构'},session:{authenticated:true,name:'管理员',phone:'',role:'管理员'},performances:[],works:[],messages:[],importHistory:[],feedbacks:[],notificationPrefs:{}}
beforeEach(()=>{vi.useFakeTimers();vi.stubEnv('MODE','production');setActivePinia(createPinia());localStorage.setItem('xiaoketong-pc-data',JSON.stringify({students:[{id:1,name:'本地演示'}]}))})
afterEach(()=>{vi.clearAllTimers();vi.useRealTimers();vi.unstubAllEnvs();vi.unstubAllGlobals()})
it('ignores demo cache, hydrates without writing and saves with server revision',async()=>{
 const fetcher=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({institutions:[{id:'tenant',name:'真实机构'}]}))).mockResolvedValueOnce(new Response(JSON.stringify({state,revision:7}))).mockResolvedValueOnce(new Response(JSON.stringify({ok:true,revision:8})))
 vi.stubGlobal('fetch',fetcher)
 const store=useAppStore();expect(store.students).toEqual([]);expect(store.session.authenticated).toBe(false)
 await store.initializeRemote();await vi.advanceTimersByTimeAsync(1000);expect(fetcher).toHaveBeenCalledTimes(2)
 store.organization.name='更新名称';await store.saveRemote()
 const body=JSON.parse(fetcher.mock.calls[2]![1].body);expect(body.revision).toBe(7);expect(body.state.organization.name).toBe('更新名称');expect(store.syncStatus).toBe('已保存到数据库')
})
it('keeps pending edits on conflict and does not overwrite them on refresh',async()=>{
 const fetcher=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({institutions:[{id:'tenant'}]}))).mockResolvedValueOnce(new Response(JSON.stringify({state,revision:7}))).mockResolvedValueOnce(new Response(JSON.stringify({message:'版本冲突'}),{status:409}))
 vi.stubGlobal('fetch',fetcher);const store=useAppStore();await store.initializeRemote();store.organization.name='未保存';expect(await store.saveRemote()).toBe(false);await store.reloadRemote();expect(store.organization.name).toBe('未保存');expect(store.syncError).toBe('版本冲突');expect(fetcher).toHaveBeenCalledTimes(3)
})
it('forbids demo login and reset while connected',()=>{const store=useAppStore();expect(()=>store.resetDemo()).toThrow();expect(()=>store.login('13800000000')).toThrow()})
