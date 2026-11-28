<script setup lang="ts">
import { computed, ref, watch } from 'vue'
const props = defineProps<{ src?: string; name?: string }>()
const failed = ref(false)
watch(() => props.src, () => failed.value = false)
const source = computed(() => (props.src || '/api/assets/avatars/sloth-blue.jpg').replace(/^\/(?:images|ui)\/avatars\//, '/api/assets/avatars/'))
</script>
<template><span class="student-avatar"><img v-if="!failed" :src="source" :alt="`${name || ''}头像`" @error="failed=true"/><span v-else>{{ name?.slice(-1) || '人' }}</span></span></template>
<style scoped>.student-avatar{overflow:hidden}.student-avatar img{width:100%;height:100%;object-fit:cover}</style>
