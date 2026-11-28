<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import dayjs from 'dayjs'
import { ArrowRight, Plus } from '@lucide/vue'
import { useRouter } from 'vue-router'
import { useAppStore } from '../stores/app'
const router = useRouter()
const store = useAppStore()
const clock=ref(dayjs());let clockTimer:number|undefined
const today=dayjs().format('YYYY-MM-DD')
const todayLabel=dayjs().format('M月D日 · 周')+['日','一','二','三','四','五','六'][dayjs().day()]
const greeting=computed(()=>{const hour=dayjs().hour();return hour<6?'夜深了':hour<11?'上午好':hour<14?'中午好':hour<18?'下午好':'晚上好'})
const teacherMode=computed(()=>store.session.role==='老师')
const visibleClasses=computed(()=>store.classes.filter(c=>!teacherMode.value||c.teacher===store.session.name||c.assistant===store.session.name))
const visibleLessons=computed(()=>store.lessons.filter(l=>!teacherMode.value||l.teacher===store.session.name||l.assistant===store.session.name))
const visibleStudentIds=computed(()=>new Set(visibleLessons.value.flatMap(l=>l.students)))
const visibleStudents=computed(()=>store.students.filter(s=>!teacherMode.value||visibleClasses.value.some(c=>c.name===s.className)||visibleStudentIds.value.has(s.id)))
function lessonStatus(lesson:{date:string;start:string;status:string}){if(lesson.status==='已完成'||lesson.status==='已停课')return lesson.status;return clock.value.isBefore(dayjs(`${lesson.date} ${lesson.start}`).subtract(30,'minute'))?'待上课':'待点名'}
onMounted(()=>clockTimer=window.setInterval(()=>clock.value=dayjs(),60_000));onBeforeUnmount(()=>{if(clockTimer)window.clearInterval(clockTimer)})
const metrics = computed(()=>teacherMode.value?[
  { label: '我的学员', value: visibleStudents.value.length, icon: '/ui/metric-icons/students.png', path: '/students' },
  { label: '我的班级', value: visibleClasses.value.filter(c=>c.status==='开课中').length, icon: '/ui/metric-icons/classes.png', path: '/schedule' },
  { label: '今日课节', value: visibleLessons.value.filter(l=>l.date===today).length, icon: '/ui/metric-icons/lessons.png', path: '/schedule' },
  { label: '本月课节', value: visibleLessons.value.filter(l=>l.date.startsWith(dayjs().format('YYYY-MM'))).length, icon: '/ui/metric-icons/lessons.png', path: '/schedule' },
]:[
  { label: '在读学员', value: store.activeStudents, icon: '/ui/metric-icons/students.png', path: '/students' },
  { label: '机构人员', value: store.staff.filter(s=>s.status==='正常').length, icon: '/ui/metric-icons/staff.png', path: '/management/staff' },
  { label: '开课班级', value: store.classes.filter(c=>c.status==='开课中').length, icon: '/ui/metric-icons/classes.png', path: '/management/classes' },
  { label: '今日课节', value: store.lessons.filter(l=>l.date===today).length, icon: '/ui/metric-icons/lessons.png', path: '/schedule' },
])
const institutionActions = [
  { label: '机构信息', desc: '资料与联系方式', icon: '/ui/soft-icons/institution.png', path: 'organization' }, { label: '机构人员', desc: '员工与角色权限', icon: '/ui/soft-icons/staff.png', path: 'staff' },
  { label: '课程管理', desc: '课程与售卖设置', icon: '/ui/soft-icons/courses.png', path: 'courses' }, { label: '班级管理', desc: '班级与周期排课', icon: '/ui/soft-icons/classes.png', path: 'classes' },
  { label: '教室管理', desc: '场地容量与设备', icon: '/ui/soft-icons/classrooms.png', path: 'classrooms' }, { label: '加课停课', desc: '临时调整课表', icon: '/ui/soft-icons/quick-lesson.png', path: 'schedule' },
  { label: '批量导入', desc: 'Excel 批量录入', icon: '/ui/soft-icons/data-tools.png', path: 'imports' }, { label: '数据导出', desc: '报名与上课记录', icon: '/ui/soft-icons/settings.png', path: 'exports' },
]
const recruitActions = computed(()=>{
  const debts=store.students.filter(student=>student.status==='欠费'||student.used>student.total).length
  return [
  { label: '报名收费', desc: '新报名与续费', icon: '/ui/soft-icons/enrollment.png', path: 'enrollment' }, { label: '欠费学员', desc: `${debts} 名学员需跟进`, icon: '/ui/soft-icons/arrears.png', badge: debts?String(debts):'', path: 'debts' },
  { label: '获客海报', desc: '节日与招生活动', icon: '/ui/soft-icons/posters.png', path: 'posters' },
]})
const teacherActions=[{label:'我的课表',desc:'点名与课堂记录',icon:'/ui/soft-icons/quick-lesson.png',path:'/schedule'},{label:'我的学员',desc:'档案与学习记录',icon:'/ui/soft-icons/classes.png',path:'/students'},{label:'教学统计',desc:'本人出勤与课消',icon:'/ui/soft-icons/data-tools.png',path:'/analytics'},{label:'个人中心',desc:'资料与消息设置',icon:'/ui/soft-icons/edit-profile.png',path:'/profile'}]
const lessons = computed(()=>visibleLessons.value.filter(l=>l.date===today).map(l=>({time:l.start,end:l.end,name:l.name,teacher:l.teacher,room:l.room,students:l.students.length,color:l.color,status:lessonStatus(l)})))
</script>
<template>
  <div class="dashboard-page">
    <section class="welcome-row"><div><h2>{{ greeting }}，{{ store.session.name }}</h2><p>今天有 {{ lessons.length }} 节课，{{ lessons.filter(l=>l.status==='待点名').length }} 节待点名。祝你工作顺利！</p></div><div class="welcome-actions"><button class="button primary" @click="router.push('/schedule')"><Plus :size="18" />快速加课</button></div></section>
    <section class="metric-grid">
      <RouterLink v-for="item in metrics" :key="item.label" :to="item.path" class="metric-card card"><div class="metric-icon metric-soft-icon"><img :src="item.icon" alt=""/></div><div class="metric-main"><span>{{ item.label }}</span><strong>{{ item.value }}</strong></div><ArrowRight class="action-arrow" :size="15" aria-hidden="true" /></RouterLink>
    </section>
    <div class="dashboard-layout"><div class="dashboard-main">
      <section v-if="!teacherMode" class="card action-panel"><div class="section-heading"><div><h3>机构中心</h3></div></div><div class="action-grid"><button v-for="item in institutionActions" :key="item.label" class="action-item" @click="router.push(item.path==='schedule'?'/schedule':'/management/'+item.path)"><img class="action-icon action-icon-image" :src="item.icon" :alt="item.label"/><span><strong>{{ item.label }}</strong><small>{{ item.desc }}</small></span><ArrowRight class="action-arrow" :size="15" /></button></div></section>
      <section v-if="!teacherMode" class="card action-panel"><div class="section-heading"><div><h3>招生中心</h3></div></div><div class="action-grid recruit-grid"><button v-for="item in recruitActions" :key="item.label" class="action-item" @click="router.push('/management/'+item.path)"><img class="action-icon action-icon-image" :src="item.icon" :alt="item.label"/><span><strong>{{ item.label }} <em v-if="item.badge">{{ item.badge }}</em></strong><small>{{ item.desc }}</small></span><ArrowRight class="action-arrow" :size="15" /></button></div></section>
      <section v-else class="card action-panel"><div class="section-heading"><div><h3>我的教学</h3><p>仅展示本人负责的班级、学员和统计</p></div></div><div class="action-grid"><button v-for="item in teacherActions" :key="item.label" class="action-item" @click="router.push(item.path)"><img class="action-icon action-icon-image" :src="item.icon" :alt="item.label"/><span><strong>{{ item.label }}</strong><small>{{ item.desc }}</small></span><ArrowRight class="action-arrow" :size="15" /></button></div></section>
    </div><aside class="card today-panel"><div class="section-heading compact"><div><span class="date-chip">{{ todayLabel }}</span><h3>今日课表</h3></div><RouterLink to="/schedule" class="text-button">全部课表 <ArrowRight :size="16" /></RouterLink></div><div class="lesson-list"><article v-for="lesson in lessons" :key="lesson.time" class="lesson-item"><div class="lesson-time"><strong>{{ lesson.time }}</strong><span>{{ lesson.end }}</span></div><div class="timeline-dot" :style="{ '--lesson-color': lesson.color }"></div><div class="lesson-card"><strong>{{ lesson.name }}</strong><div><span>{{ lesson.teacher }}</span><i>·</i><span>{{ lesson.room }}</span></div><div class="lesson-meta"><span>{{ lesson.students }} 名学员</span><button @click="router.push('/schedule')">点名</button></div></div></article><div v-if="!lessons.length" class="empty-state"><img class="state-illustration" src="/ui/states/schedule.png" alt="" />今天暂无课节安排</div></div><button class="full-button" @click="router.push('/schedule')"><Plus :size="17" />添加临时课程</button></aside></div>
  </div>
</template>
