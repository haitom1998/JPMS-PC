const saveEnrollmentParents = null
const STORAGE_KEY = 'xiaoketong_demo_state_v1'
const cloudService = null
const schedulingConfig = null

const seed = {
  schemaVersion: 3,
  institution: { name: '星芽成长中心', slogan: '让每一次成长都有记录', region: '上海市 徐汇区', phone: '138 0000 2026', address: '星芽路18号', logo: '/images/avatars/sloth-blue.jpg' },
  currentUser: { id: 'u1', name: '陈老师', role: '机构管理员', roleKey: 'admin', phone: '138 0000 2026', avatar: '/images/avatars/sloth-blue.jpg' },
  members: [
    { id: 'u1', name: '陈老师', role: '机构管理员', roleKey: 'admin', phone: '138 0000 2026', status: '正常', joinedAt: '2026-06-18', inviter: '机构创建人' },
    { id: 'u2', name: '王老师', role: '老师', roleKey: 'teacher', phone: '136 0000 4102', status: '正常', joinedAt: '2026-07-02', inviter: '陈老师' },
    { id: 'u3', name: '张老师', role: '老师', roleKey: 'teacher', phone: '137 0000 6388', status: '正常', joinedAt: '2026-07-08', inviter: '陈老师' },
    { id: 'u4', name: '李老师', role: '老师', roleKey: 'teacher', phone: '139 0000 1726', status: '正常', joinedAt: '2026-07-12', inviter: '陈老师' },
    { id: 'u5', name: '赵老师', role: '老师', roleKey: 'teacher', phone: '135 0000 2841', status: '正常', joinedAt: '2026-08-01', inviter: '陈老师' },
    { id: 'u6', name: '刘老师', role: '教务', roleKey: 'teacher', phone: '133 0000 7356', status: '正常', joinedAt: '2026-08-08', inviter: '陈老师' }
  ],
  courses: [
    { id: 'c1', name: '少儿美术启蒙', price: 2400, originalPrice: 2880, lessons: 24, unitPrice: 100, status: '正常', valid: '无限期', intro: '通过色彩、造型与综合材料激发儿童创造力。', notice: '请提前10分钟到课，自备围裙。', cover: '/images/posters/enrollment-art.jpg' },
    { id: 'c2', name: '素描基础', price: 1800, originalPrice: 2160, lessons: 18, unitPrice: 100, status: '正常', valid: '12个月', intro: '从线条、结构到明暗，建立扎实的造型基础。', notice: '画材由机构统一提供。', cover: '/images/posters/inspiration-growth.jpg' },
    { id: 'c3', name: '动漫创意', price: 2000, originalPrice: 2400, lessons: 20, unitPrice: 100, status: '正常', valid: '12个月', intro: '学习角色设计、分镜和故事表达。', notice: '适合7—12岁学员。', cover: '/images/posters/festival-mid-autumn.jpg' }
  ],
  classrooms: [
    { id: 'r1', name: '画室A', note: '可坐20人 · 多媒体', capacity: 20 },
    { id: 'r2', name: '教室1', note: '可坐16人 · 临窗', capacity: 16 },
    { id: 'r3', name: '教室2', note: '可坐12人 · 投影', capacity: 12 }
  ],
  classes: [
    { id: 'b1', name: '少儿美术启蒙班', type: '班级', courseId: 'c1', teacher: '王老师', assistant: '无', room: '画室A', deduction: 1, period: '永久', schedule: '每周三 16:00-17:00', studentCount: 2, status: '进行中' },
    { id: 'b2', name: '素描基础班', type: '班级', courseId: 'c2', teacher: '张老师', assistant: '无', room: '教室1', deduction: 1, period: '半年', schedule: '每周三 09:00-10:00', studentCount: 1, status: '进行中' },
    { id: 'b3', name: '动漫创意班', type: '班级', courseId: 'c3', teacher: '李老师', assistant: '王老师', room: '教室2', deduction: 1, period: '半年', schedule: '每周三 10:30-11:30', studentCount: 2, status: '进行中' },
    { id: 'b4', name: '儿童国画班', type: '班级', courseId: 'c1', teacher: '赵老师', assistant: '无', room: '画室A', deduction: 1, period: '半年', schedule: '每周六 09:00-10:00', studentCount: 19, status: '进行中' },
    { id: 'b5', name: '创意手工班', type: '班级', courseId: 'c3', teacher: '刘老师', assistant: '无', room: '教室2', deduction: 1, period: '半年', schedule: '每周日 14:00-15:00', studentCount: 18, status: '进行中' }
  ],
  students: [
    { id: 's1', name: '林一诺', gender: '女', age: 8, phone: '138****1023', parentStatus: '已绑定', classId: 'b1', total: 24, attended: 8, leave: 1, remaining: 15, fee: 2400 },
    { id: 's2', name: '周乐乐', gender: '男', age: 7, phone: '136****8821', parentStatus: '未绑定', classId: 'b1', total: 24, attended: 7, leave: 0, remaining: 17, fee: 2400 },
    { id: 's3', name: '顾小满', gender: '女', age: 10, phone: '139****6680', parentStatus: '已绑定', classId: 'b2', total: 18, attended: 5, leave: 1, remaining: 12, fee: 1800 },
    { id: 's4', name: '许星辰', gender: '男', age: 9, phone: '137****9012', parentStatus: '已绑定', classId: 'b3', total: 20, attended: 6, leave: 0, remaining: 14, fee: 2000 },
    { id: 's5', name: '唐可可', gender: '女', age: 8, phone: '135****5612', parentStatus: '已绑定', classId: 'b3', total: 6, attended: 8, leave: 0, remaining: -2, fee: 600 }
  ],
  sessions: [
    { id: 'l1', date: '2026-09-02', time: '09:00-10:00', classId: 'b2', className: '小主持人基础班', teacher: '张老师', room: '教室1', status: '已点名', attendance: { s3: 'present' } },
    { id: 'l2', date: '2026-09-02', time: '10:30-11:30', classId: 'b3', className: '乐高创意搭建班', teacher: '李老师', room: '教室2', status: '已点名', attendance: { s4: 'present' } },
    { id: 'l3', date: '2026-09-02', time: '16:00-17:00', classId: 'b1', className: '少儿美术启蒙班', teacher: '王老师', room: '画室A', status: '待点名', attendance: {} }
  ],
  registrations: [
    { id: 'o1', studentId: 's1', courseId: 'c1', amount: 2400, date: '2026-08-12', confirmed: true },
    { id: 'o2', studentId: 's2', courseId: 'c1', amount: 2400, date: '2026-08-18', confirmed: true },
    { id: 'o3', studentId: 's3', courseId: 'c2', amount: 1800, date: '2026-08-20', confirmed: true },
    { id: 'o4', studentId: 's4', courseId: 'c3', amount: 2000, date: '2026-08-22', confirmed: true },
    { id: 'o5', studentId: 's5', courseId: 'c3', amount: 600, date: '2026-07-20', confirmed: false }
  ],
  parents: [
    { id: 'p1', studentId: 's1', name: '林妈妈', phone: '13800001023', relation: '妈妈' },
    { id: 'p2', studentId: 's3', name: '顾爸爸', phone: '13900006680', relation: '爸爸' },
    { id: 'p3', studentId: 's4', name: '许妈妈', phone: '13700009012', relation: '妈妈' },
    { id: 'p4', studentId: 's5', name: '唐妈妈', phone: '13500005612', relation: '妈妈' }
  ],
  messages: [
    { id: 'm1', type: '点名通知', title: '少儿美术启蒙班待点名', content: '今天16:00的课程尚未完成点名。', time: '今天 15:50', read: false },
    { id: 'm2', type: '课时提醒', title: '唐可可课时不足', content: '已超出2课次，请及时联系家长续费。', time: '今天 10:42', read: false },
    { id: 'm3', type: '报名通知', title: '新增报名待核对', content: '有1条报名记录需要确认实收金额。', time: '昨天 18:20', read: false }
  ],
  importTasks: [
    { id: 'i1', fileName: '2026秋季学员导入.xlsx', total: 28, success: 26, failed: 2, status: '校验未通过', time: '2026-08-28 14:20' }
  ],
  works: [],
  notificationSettings: { attendance: true, suspension: true, balance: true },
  operationLog: []
}


module.exports=seed
