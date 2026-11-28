import { createRouter, createWebHistory } from 'vue-router'
import OrganizationView from '../views/OrganizationView.vue'
import StudentsView from '../views/StudentsView.vue'
import ScheduleView from '../views/ScheduleView.vue'
import AnalyticsView from '../views/AnalyticsView.vue'
import ProfileView from '../views/ProfileView.vue'
import ManagementView from '../views/ManagementView.vue'
import LoginView from '../views/LoginView.vue'
import SupportView from '../views/SupportView.vue'
import PosterEditorView from '../views/PosterEditorView.vue'
import CourseDetailView from '../views/CourseDetailView.vue'
import ClassDetailView from '../views/ClassDetailView.vue'
import CourseLandingView from '../views/CourseLandingView.vue'
import { useAppStore } from '../stores/app'
const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/organization' },
    { path: '/organization', component: OrganizationView, meta: { title: '机构工作台' } },
    { path: '/students', component: StudentsView, meta: { title: '学员管理' } },
    { path: '/schedule', component: ScheduleView, meta: { title: '课表与上课' } },
    { path: '/analytics', component: AnalyticsView, meta: { title: '经营统计' } },
    { path: '/profile', component: ProfileView, meta: { title: '个人中心' } },
    { path: '/management/:section', component: ManagementView, meta: { title: '机构管理', adminOnly: true } },
    { path: '/login', component: LoginView, meta: { title: '登录', standalone: true, public: true } },
    { path: '/account/:section', component: SupportView, meta: { title: '账号与帮助' } },
    { path: '/poster-editor', component: PosterEditorView, meta: { title: '海报编辑器', standalone: true, adminOnly: true } },
    { path: '/courses/:id', component: CourseDetailView, meta: { title: '课程详情', adminOnly: true } },
    { path: '/classes/:id', component: ClassDetailView, meta: { title: '班级详情', adminOnly: true } },
    { path: '/share/course/:id', component: CourseLandingView, meta: { title: '课程介绍', standalone: true, public: true } },
    { path: '/:pathMatch(.*)*', redirect: () => { const store=useAppStore();return !store.session.authenticated?'/login':'/organization' } },
  ],
})
const managementSections=new Set(['courses','classes','classrooms','staff','enrollments','debts','imports','settings'])
router.beforeEach((to)=>{ const store=useAppStore(); if((!to.meta.public||(store.online&&to.path!=='/login'))&&!store.session.authenticated)return '/login'; if(to.path==='/login'&&store.session.authenticated)return '/organization'; if(to.meta.adminOnly&&store.session.role==='老师')return '/organization'; if(to.path.startsWith('/management/')&&!managementSections.has(String(to.params.section)))return '/organization' })
export default router
