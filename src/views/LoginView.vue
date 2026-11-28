<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, LockKeyhole, Phone, ShieldCheck, UserRound } from '@lucide/vue'
import { useRouter } from 'vue-router'
import { useAppStore } from '../stores/app'

const router = useRouter()
const store = useAppStore()
const phone = ref('')
const password = ref('')
const busy = ref(false)
const role = ref<'超级管理员' | '老师'>('超级管理员')
const staffId = ref<number | undefined>(undefined)
const error = ref('')
const teachers = computed(() => store.staff.filter(item => item.role === '老师' && item.status === '正常'))

async function submit() {
  error.value = ''
  if(store.online){busy.value=true;try{await store.loginRemote(phone.value.trim(),password.value);await router.replace('/organization')}catch(e:any){error.value=e.message}finally{busy.value=false}return}
  if (!/^1\d{10}$/.test(phone.value.trim())) {
    error.value = '请输入正确的 11 位手机号'
    return
  }
  store.login(phone.value.trim(), role.value, role.value === '老师' ? staffId.value : undefined)
  router.replace('/organization')
}
</script>

<template>
  <div class="login-page">
    <aside class="login-brand-panel">
      <div class="login-brand"><span>课</span><strong>小课通</strong></div>
      <div class="login-message">
        <span>PC 教务管理端</span>
        <h1>让机构管理<br/>清晰又高效</h1>
        <p>面向机构管理员与授课老师的桌面工作台，适配课程、班级、学员、课表与经营管理。</p>
        <ul>
          <li><Check :size="14"/>管理员与教师权限隔离</li>
          <li><Check :size="14"/>统一机构和业务数据</li>
          <li><Check :size="14"/>适配独立服务器部署</li>
        </ul>
      </div>
      <small>© 2026 小课通 · PC 教务管理平台</small>
    </aside>

    <main class="login-main">
      <section class="login-card">
        <div class="login-mobile-brand"><span>课</span><strong>小课通</strong></div>
        <h2>登录管理后台</h2>
        <p>使用管理员或教师账号进入机构工作台</p>
        <form @submit.prevent="submit">
          <label>
            <span>{{ store.online ? '账号' : '手机号' }}</span>
            <div><Phone :size="16"/><input v-model="phone"  autocomplete="username" placeholder="请输入登录账号"/></div>
          </label>
          <label v-if="!store.online">
            <span>登录身份</span>
            <select v-model="role"><option value="超级管理员">管理员</option><option value="老师">教师</option></select>
          </label>
          <label v-if="!store.online && role === '老师'">
            <span>教师账号</span>
            <select v-model="staffId"><option :value="undefined">自动匹配教师</option><option v-for="teacher in teachers" :key="teacher.id" :value="teacher.id">{{ teacher.name }}</option></select>
          </label>
          <label>
            <span>登录凭证</span>
            <div><LockKeyhole :size="16"/><input v-if="store.online" v-model="password" type="password" autocomplete="current-password" placeholder="请输入密码" required/><input v-else value="开发环境临时登录" disabled/></div>
          </label>
          <p v-if="error" class="login-error">{{ error }}</p>
          <button class="login-submit" :disabled="busy" type="submit"><UserRound :size="16"/>进入工作台</button>
        </form>
        <div class="login-security"><ShieldCheck :size="14"/>账号权限由服务器验证，机构数据与小程序共享</div>
      </section>
    </main>
  </div>
</template>
