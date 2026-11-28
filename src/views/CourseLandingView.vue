<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { BookOpen, Check, Clock3, MapPin, Phone, ShieldCheck } from '@lucide/vue'
import { useAppStore } from '../stores/app'
import { copyText } from '../utils/clipboard'

const route=useRoute(),store=useAppStore();const copied=ref(false)
const course=computed(()=>store.courses.find(item=>item.id===Number(route.params.id)))
async function contact(){if(!await copyText(store.organization.phone))return;copied.value=true;window.setTimeout(()=>copied.value=false,1800)}
</script>

<template><main class="course-landing"><Transition name="toast"><div v-if="copied" class="toast-message"><Check :size="15"/>联系电话已复制</div></Transition><header><div class="landing-brand"><span>课</span><div><strong>{{ store.organization.name }}</strong><small>{{ store.organization.slogan }}</small></div></div><button @click="contact"><Phone :size="15"/>联系机构</button></header><template v-if="course&&course.status==='正常'"><section class="landing-hero"><div class="landing-cover"><img v-if="course.cover" :src="course.cover" alt="课程封面"/><BookOpen v-else :size="70"/></div><div class="landing-copy"><span>精品课程</span><h1>{{ course.name }}</h1><p>{{ course.description }}</p><div class="landing-price"><strong>¥ {{ course.price.toLocaleString() }}</strong><del v-if="course.originalPrice>course.price">¥ {{ course.originalPrice.toLocaleString() }}</del></div><div class="landing-facts"><span><Clock3 :size="16"/>{{ course.sessions }} 课次</span><span><ShieldCheck :size="16"/>有效期 {{ course.validity }}</span><span><MapPin :size="16"/>{{ store.organization.region }}</span></div><button class="landing-cta" @click="contact"><Phone :size="18"/>咨询报名 · {{ store.organization.phone }}</button></div></section><section class="landing-details"><article><h2>课程介绍</h2><p>{{ course.description }}</p><ul><li><Check :size="15"/>系统化课程内容与学习记录</li><li><Check :size="15"/>课堂表现和作品同步给家长</li><li><Check :size="15"/>课时余额与到课记录清晰可查</li></ul></article><article><h2>购买须知</h2><p>{{ course.purchaseNotice||'具体开班时间和退转课规则，请联系机构确认。' }}</p><div class="landing-org"><strong>{{ store.organization.name }}</strong><span>{{ store.organization.address }}</span><span>{{ store.organization.phone }}</span></div></article></section></template><section v-else class="landing-unavailable"><BookOpen :size="48"/><h1>课程暂不可查看</h1><p>课程可能已下架，请联系机构获取最新信息。</p><button @click="contact">联系机构</button></section><footer>© 2026 {{ store.organization.name }} · 小课通提供技术支持</footer></main></template>
