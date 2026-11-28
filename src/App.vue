<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Bell, Building2, CalendarDays, ChevronDown, GraduationCap, Menu, Search, Settings, UserRound, UsersRound, X } from '@lucide/vue'
import { useAppStore } from './stores/app'

const route = useRoute()
const router = useRouter()
const store = useAppStore()
async function changeInstitution(event: Event){try{await store.switchInstitution((event.target as HTMLSelectElement).value);router.replace('/organization')}catch(e:any){window.alert(e.message)}}
async function discardAndReload(){if(window.confirm('重新加载会丢弃未保存修改。建议先导出备份，是否继续？')){try{await store.reloadRemote(true)}catch(e:any){window.alert(e.message)}}}
const collapsed = ref(false)
const mobileOpen = ref(false)
const searchOpen = ref(false)
const searchQuery = ref('')
const searchPanelInput=ref<HTMLInputElement>();let searchReturnFocus:HTMLElement|null=null
const navItems = [
  { path: '/organization', label: '机构', icon: Building2 },
  { path: '/students', label: '学员', icon: GraduationCap },
  { path: '/schedule', label: '上课', icon: CalendarDays },
  { path: '/analytics', label: '统计', icon: UsersRound },
  { path: '/profile', label: '我的', icon: UserRound },
]
const institutionsAvailable=computed(()=>store.institutions.length>1)
const pageTitle = computed(() => route.meta.title || '机构工作台')
const searchResults = computed(()=>{
  const query=searchQuery.value.trim(); if(!query)return []
  const teacherClasses=store.session.role==='老师'?store.classes.filter(item=>item.teacher===store.session.name||item.assistant===store.session.name):store.classes
  const teacherLessonStudentIds=new Set(store.session.role==='老师'?store.lessons.filter(item=>item.teacher===store.session.name||item.assistant===store.session.name).flatMap(item=>item.students):[])
  const teacherStudents=store.session.role==='老师'?store.students.filter(item=>teacherClasses.some(group=>group.name===item.className)||teacherLessonStudentIds.has(item.id)):store.students
  return [
    ...teacherStudents.filter(item=>item.name.includes(query)).map(item=>({label:item.name,meta:`学员 · ${item.className}`,path:'/students'})),
    ...teacherClasses.filter(item=>item.name.includes(query)).map(item=>({label:item.name,meta:`班级 · ${item.teacher}`,path:store.session.role==='老师'?'/schedule':`/classes/${item.id}`})),
    ...(store.session.role==='老师'?[]:store.courses.filter(item=>item.name.includes(query)).map(item=>({label:item.name,meta:`课程 · ${item.sessions} 课次`,path:`/courses/${item.id}`}))),
  ].slice(0,8)
})
function openSearch(){if(!searchOpen.value)searchReturnFocus=document.activeElement as HTMLElement;searchOpen.value=true;nextTick(()=>searchPanelInput.value?.focus())}
function closeSearch(){searchOpen.value=false;nextTick(()=>searchReturnFocus?.focus())}
function handleShortcut(event:KeyboardEvent){if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){event.preventDefault();openSearch()}if(event.key==='Escape'){if(searchOpen.value)closeSearch();else mobileOpen.value=false}if(event.key==='Tab'&&searchOpen.value){const panel=document.querySelector<HTMLElement>('.search-panel'),items=Array.from(panel?.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled])')||[]);if(items.length){const first=items[0],last=items.at(-1)!;if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}}}}
function goResult(path:string){searchOpen.value=false;searchQuery.value='';router.push(path)}
onMounted(()=>window.addEventListener('keydown',handleShortcut));onBeforeUnmount(()=>window.removeEventListener('keydown',handleShortcut))
</script>

<template>
  <RouterView v-if="route.meta.standalone" />
  <div v-else class="app-shell" :class="{ 'sidebar-collapsed': collapsed }">
    <aside class="sidebar" :class="{ open: mobileOpen }">
      <div class="sidebar-institution-header">
        <div class="organization-switcher" :class="{ 'is-collapsed': collapsed }">
          <div class="org-avatar"><img :src="store.organization.logo || '/ui/avatars/sloth-blue.jpg'" alt="机构 Logo"/></div>
          <div v-if="!collapsed"><strong>{{ store.organization.name }}</strong><span>{{ store.session.role }}</span></div>
          <ChevronDown v-if="!collapsed && store.online && institutionsAvailable" :size="16" />
          <select v-if="store.online && institutionsAvailable" :value="store.tenantId" aria-label="切换机构" @change="changeInstitution"><option v-for="institution in store.institutions" :key="institution.id" :value="institution.id">{{ institution.name }}</option></select>
        </div>
        <button class="mobile-close" aria-label="关闭菜单" @click="mobileOpen = false"><X :size="20" /></button>
      </div>
      <nav class="main-nav" aria-label="主导航">
        <RouterLink v-for="item in navItems" :key="item.path" :to="item.path" @click="mobileOpen = false">
          <component :is="item.icon" :size="20" /><span v-if="!collapsed">{{ item.label }}</span>
        </RouterLink>
      </nav>
      <div class="sidebar-footer">
        <button class="collapse-button" @click="collapsed = !collapsed"><Menu :size="19" /><span v-if="!collapsed">收起菜单</span></button>
        <button v-if="!collapsed" class="help-card" @click="router.push('/account/tutorials')">
          <div class="help-icon"><Settings :size="18" /></div><div><strong>需要帮助？</strong><span>查看操作教学与使用指南</span></div>
        </button>
      </div>
    </aside>
    <div v-if="mobileOpen" class="sidebar-mask" @click="mobileOpen = false" />
    <section class="workspace">
      <header class="topbar">
        <div class="topbar-title">
          <button class="mobile-menu" aria-label="打开菜单" @click="mobileOpen = true"><Menu :size="22" /></button>
          <div><span class="eyebrow">{{ store.organization.name }}</span><h1>{{ pageTitle }}</h1></div>
        </div>
        <div class="topbar-actions">
          <label class="global-search"><Search :size="18" /><input v-model="searchQuery" placeholder="搜索学员、班级、课程" @focus="openSearch" /><kbd>⌘ K</kbd></label>
          <button class="icon-button" aria-label="消息" @click="$router.push('/account/messages')"><Bell :size="20" /><i v-if="store.messages.some(m=>!m.read)" /></button>
          <button class="user-menu" @click="router.push('/profile')"><span class="user-avatar"><img :src="store.session.avatar || '/ui/avatars/sloth-green.jpg'" alt="头像"/></span><span class="user-copy"><strong>{{ store.session.name }}</strong><small>{{ store.session.role }}</small></span><ChevronDown :size="15" /></button>
        </div>
      </header>
      <div v-if="store.online" class="database-status" role="status"><span>{{ store.syncStatus }}</span><button @click="store.saveRemote()">立即保存</button><button @click="discardAndReload">刷新云端数据</button><template v-if="store.syncError"><strong>{{ store.syncError }}</strong><button @click="store.retrySave()">重试保存</button><button @click="store.exportPending()">导出未保存修改</button></template></div>
      <main class="page-content"><RouterView :key="store.tenantId" /></main>
    </section>
    <div v-if="searchOpen" class="search-mask" @mousedown.self="closeSearch"><section class="search-panel" role="dialog" aria-modal="true" aria-label="全局搜索"><div><Search :size="18"/><input ref="searchPanelInput" v-model="searchQuery" placeholder="搜索学员、班级、课程"/><button @click="closeSearch">ESC</button></div><div v-if="searchQuery&&!searchResults.length" class="empty-state"><img class="state-illustration" src="/ui/states/search.png" alt="" />没有找到相关内容</div><button v-for="result in searchResults" :key="result.path+result.label" @click="goResult(result.path)"><span><strong>{{ result.label }}</strong><small>{{ result.meta }}</small></span><span>打开</span></button><p v-if="!searchQuery">输入关键词开始搜索，支持学员、班级和课程</p></section></div>
  </div>
</template>

<style scoped>
.database-status{padding:10px 24px;display:flex;gap:12px;align-items:center;flex-wrap:wrap;background:#eef5ff;font-size:13px}.database-status strong{color:#b42318}.database-status button{padding:5px 10px;border:1px solid #c5d8ed;border-radius:6px;background:white;cursor:pointer}
.sidebar-institution-header{display:flex;align-items:center;gap:8px;min-height:48px}
.organization-switcher{position:relative;flex:1;min-width:0;margin-top:0}
.organization-switcher select{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}
.organization-switcher:focus-within{outline:2px solid var(--primary);outline-offset:2px}
.organization-switcher.is-collapsed{grid-template-columns:34px;justify-content:center;padding:3px}
.sidebar-institution-header .mobile-close{flex:none}

</style>
