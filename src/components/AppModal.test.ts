// @vitest-environment happy-dom
import { createApp, h, nextTick, ref } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import AppModal from './AppModal.vue'

describe('AppModal 桌面端交互', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    document.body.style.overflow = ''
  })

  it('打开时锁定背景并支持 Escape 关闭和焦点恢复', async () => {
    const trigger = document.createElement('button')
    trigger.textContent = '打开弹窗'
    document.body.appendChild(trigger)
    trigger.focus()
    const mountPoint = document.createElement('div')
    document.body.appendChild(mountPoint)
    const open = ref(true)
    const app = createApp({
      setup: () => () => h(AppModal, { open: open.value, title: '测试弹窗', onClose: () => { open.value = false } }, { default: () => h('input', { 'aria-label': '测试输入' }) }),
    })

    app.mount(mountPoint)
    await nextTick()
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]')
    expect(dialog).toBeTruthy()
    expect(dialog?.getAttribute('aria-modal')).toBe('true')
    expect(dialog?.getAttribute('aria-labelledby')).toBeTruthy()
    expect(document.body.style.overflow).toBe('hidden')
    expect(dialog?.contains(document.activeElement)).toBe(true)

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(open.value).toBe(false)
    expect(document.body.style.overflow).toBe('')
    expect(document.activeElement).toBe(trigger)
    app.unmount()
  })
})
