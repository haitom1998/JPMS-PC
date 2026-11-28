const { syncTabBar } = require('../../utils/tab-bar')
const store = require('../../utils/store')

Page({
  data: { user: {}, institution: {}, menus: [
    { label: '进入家长端', icon: '/images/soft-icons/parent-portal.png', desc: '查看孩子的上课记录' },
    { label: '修改个人信息', icon: '/images/soft-icons/edit-profile.png', desc: '头像、昵称与手机号' },
    { label: '我的消息', icon: '/images/soft-icons/messages.png', desc: '3 条未读消息', badge: '3' },
    { label: '操作教学', icon: '/images/soft-icons/tutorials.png', desc: '观看小课通使用视频' },
    { label: '联系我们', icon: '/images/soft-icons/contact-support.png', desc: '获取产品支持' }
  ] },
  onShow() { syncTabBar(this, 4); const state = store.getState(); const unread = state.messages.filter(item => !item.read).length; let menus = this.data.menus.map(item => item.label === '我的消息' ? { ...item, desc: `${unread} 条未读消息`, badge: unread ? String(unread) : '' } : item); if (state.currentUser.roleKey === 'parent') menus = menus.filter(item => ['进入家长端', '修改个人信息', '我的消息', '联系我们'].includes(item.label)); this.setData({ user: state.currentUser, institution: state.institution, menus }) },
  openMenu(e) {
    const label = e.currentTarget.dataset.label
    if (label === '进入家长端') { wx.navigateTo({ url: '/pages/parent-home/index' }); return }
    if (label === '我的消息') { wx.navigateTo({ url: '/pages/messages/index' }); return }
    if (label === '修改个人信息') { wx.navigateTo({ url: '/pages/user-profile/index' }); return }
    if (label === '操作教学') { wx.navigateTo({ url: '/pages/tutorials/index' }); return }
    if (label === '联系我们') { wx.showModal({ title: '联系我们', content: '客服电话：400-800-2026\n服务时间：周一至周日 09:00-21:00', showCancel: false }); return }
  },
  openStaff() { wx.navigateTo({ url: '/pages/staff/index' }) },
  resetDemo() {
    wx.showModal({ title: '重置体验数据', content: '将恢复最初的学员、课时与点名状态。', success: result => {
      if (result.confirm) { wx.clearStorageSync(); store.ensureState(); wx.showToast({ title: '已重置', icon: 'success' }) }
    } })
  }
})
