<script setup lang="ts">
import { computed } from 'vue'
import { Bell, ChevronRight, CircleHelp, LogOut, MessageSquare, Phone, PlayCircle, RefreshCcw, ShieldCheck, UserRound } from '@lucide/vue'
import { useRouter } from 'vue-router'
import { useAppStore } from '../stores/app'
const store=useAppStore(), router=useRouter()
const items=computed(()=>[
  {icon:UserRound,label:'个人信息',desc:'头像、昵称与手机号',path:'profile'},
  {icon:Bell,label:'我的消息',desc:'点名、停课与系统通知',badge:store.messages.filter(m=>!m.read).length||'',path:'messages'},
  {icon:PlayCircle,label:'操作教学',desc:'快速了解常用功能',path:'tutorials'},
  {icon:Phone,label:'联系我们',desc:'客服与意见反馈',path:'contact'},
])
async function signOut(){try{await store.logout();router.replace('/login')}catch(e:any){window.alert(e.message)}}
function resetData(){if(window.confirm('确定恢复演示数据吗？当前本地学员、课表、报名及反馈记录将被覆盖。'))store.resetDemo()}
</script>
<template><div class="profile-page">
  <section class="profile-hero card"><div class="profile-avatar"><img :src="store.session.avatar || '/ui/avatars/sloth-green.jpg'" alt="头像"/></div><div><h2>{{ store.session.name }}</h2><p>{{ store.session.phone }} · {{ store.session.role }}</p><span><ShieldCheck :size="14"/>{{ store.organization.name }}</span></div><button class="button secondary" @click="router.push('/account/profile')">编辑个人信息</button></section>
  <div class="profile-layout"><section class="card profile-menu"><button v-for="item in items" :key="item.label" @click="router.push('/account/'+item.path)"><span class="profile-menu-icon"><component :is="item.icon" :size="19"/></span><span><strong>{{ item.label }} <em v-if="item.badge">{{ item.badge }}</em></strong><small>{{ item.desc }}</small></span><ChevronRight :size="17"/></button></section><aside><section class="card system-card"><h3>系统与数据</h3><button v-if="!store.online" @click="resetData"><RefreshCcw :size="17"/><span><strong>重置演示数据</strong><small>恢复最初的学员与课表</small></span></button><button @click="router.push('/account/notifications')"><MessageSquare :size="17"/><span><strong>消息设置</strong><small>配置通知偏好</small></span></button><button @click="router.push('/account/contact')"><CircleHelp :size="17"/><span><strong>关于小课通</strong><small>版本 1.0.0</small></span></button><button class="logout" @click="signOut"><LogOut :size="17"/><span><strong>退出登录</strong></span></button></section></aside></div>
</div></template>
