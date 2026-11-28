<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import { X } from '@lucide/vue'
const props=defineProps<{ open: boolean; title: string; width?: string }>()
const emit=defineEmits<{ close: [] }>()
const card=ref<HTMLElement>();const titleId=`modal-title-${useId()}`;let previousFocus:HTMLElement|null=null;let previousOverflow=''
const focusableSelector='button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
function handleKeydown(event:KeyboardEvent){
  if(!props.open)return
  if(event.key==='Escape'){event.preventDefault();emit('close');return}
  if(event.key!=='Tab'||!card.value)return
  const items=Array.from(card.value.querySelectorAll<HTMLElement>(focusableSelector)).filter(item=>item.offsetParent!==null)
  if(!items.length){event.preventDefault();card.value.focus();return}
  const first=items[0],last=items.at(-1)!;if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
}
function deactivate(){window.removeEventListener('keydown',handleKeydown);document.body.style.overflow=previousOverflow;previousFocus?.focus();previousFocus=null}
watch(()=>props.open,open=>{if(open){previousFocus=document.activeElement as HTMLElement;previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';window.addEventListener('keydown',handleKeydown);nextTick(()=>{const first=card.value?.querySelector<HTMLElement>(focusableSelector);(first||card.value)?.focus()})}else deactivate()},{immediate:true})
onBeforeUnmount(deactivate)
</script>
<template>
  <Teleport to="body"><Transition name="modal"><div v-if="open" class="modal-backdrop" @mousedown.self="emit('close')"><section ref="card" class="modal-card" :style="{ maxWidth: width || '580px' }" role="dialog" aria-modal="true" :aria-labelledby="titleId" tabindex="-1"><header><div><h2 :id="titleId">{{ title }}</h2><slot name="subtitle" /></div><button aria-label="关闭" @click="emit('close')"><X :size="20" /></button></header><div class="modal-body"><slot /></div><footer v-if="$slots.footer"><slot name="footer" /></footer></section></div></Transition></Teleport>
</template>
