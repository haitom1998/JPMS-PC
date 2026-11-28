<script setup lang="ts">
import PersonAvatar from '../components/PersonAvatar.vue'
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import dayjs from 'dayjs'
import { ArrowLeft, BookOpen, CheckCircle2, Download, Eye, FileSpreadsheet, Pencil, Plus, Search, Trash2, Upload, UserPlus, WalletCards, XCircle } from '@lucide/vue'
import AppModal from '../components/AppModal.vue'
import { useAppStore } from '../stores/app'

type Field = { key: string; label: string; type?: string; options?: string[]; required?: boolean; span?: boolean }
const route = useRoute(); const router = useRouter(); const store = useAppStore()
const key = computed(() => String(route.params.section)); const keyword = ref(''); const showModal = ref(false); const editingId = ref<number | null>(null); const toast = ref('')
const detailRow = ref<any|null>(null)
const locationTab = ref<'classrooms' | 'campuses'>('classrooms')
const draft = reactive<Record<string, any>>({}); const fileInput = ref<HTMLInputElement>(); const importRows = ref<any[]>([]); const importErrors = ref<string[]>([])
const logoInput = ref<HTMLInputElement>()
const historyInput = ref<HTMLInputElement>()
const organizationForm = reactive({ ...store.organization })
const posterCategory = ref('全部')
const posterOrgType = ref('全部机构')
const posterSubType = ref('全部细分')
const importFileName = ref('')
const IMPORT_TEMPLATE_VERSION = '2.0'
const importTemplateVersion = ref('')
const importNotice = ref('')
const enrollmentMonth = ref('all')
const lessonMonth = ref('all')
const enrollmentListMonth = ref('全部时间')
const enrollmentListTarget = ref('全部课程 / 班级')
const monthOptions = computed(() => Array.from(new Set([...store.enrollments.map(i=>i.date.slice(0,7)), ...store.lessons.map(i=>i.date.slice(0,7))])).sort().reverse())
const enrollmentTargets = computed(() => Array.from(new Set(store.enrollments.map(i=>i.target))))

const configs: Record<string, any> = {
  organization: { title: '机构信息', desc: '维护机构的品牌与联系信息', action: '保存资料', type: 'form' },
  staff: { title: '机构人员', desc: '管理员工账号、角色和权限', action: '邀请人员', columns: [['name','人员'],['role','角色'],['phone','手机号'],['status','状态'],['joined','加入时间'],['invitedBy','邀请人']] },
  courses: { title: '课程管理', desc: '配置课程信息、价格与售卖状态', action: '新增课程', columns: [['name','课程名称'],['sessions','课次'],['unitPrice','单课时'],['price','现价'],['originalPrice','划线价'],['validity','有效期'],['status','状态']] },
  classes: { title: '班级管理', desc: '查看班级、教师、教室和排课规则', action: '新增班级', columns: [['name','班级名称'],['course','课程'],['type','类型'],['teacher','教师'],['room','教室'],['students','学员'],['status','状态']] },
  classrooms: { title: '教室管理', desc: '管理场地容量、设备和使用情况', action: '新增教室', columns: [['name','教室名称'],['capacity','容量'],['note','设备 / 备注'],['status','状态']] },
  enrollment: { title: '报名收费', desc: '登记新学员报名与老学员续费', action: '新增报名', columns: [['student','学员'],['type','类型'],['target','课程 / 班级'],['sessions','课次'],['gift','赠送'],['price','应收'],['paid','实收'],['date','报名时间']] },
  debts: { title: '欠费学员', desc: '跟进已上课但课时不足的学员', action: '办理续费', derived: true, columns: [['name','学员'],['className','班级'],['remaining','剩余课次'],['extra','额外上课'],['amount','预计欠费'],['parentPhone','家长电话']] },
  imports: { title: '批量导入', desc: '通过标准 Excel 模板批量导入课程、班级和学员', action: '选择文件', type: 'import' },
  exports: { title: '数据导出', desc: '按月份导出报名记录和上课记录', action: '创建导出', type: 'export' },
  posters: { title: '获客海报', desc: '节日、招生、励志与招聘海报素材', action: '创建海报', type: 'posters' },
}
const fields: Record<string, Field[]> = {
  staff: [{key:'name',label:'姓名',required:true},{key:'role',label:'角色',options:['超级管理员','管理员','老师']},{key:'phone',label:'手机号',required:true},{key:'status',label:'状态',options:['正常','停用']},{key:'joined',label:'加入日期',type:'date'},{key:'invitedBy',label:'邀请人'}],
  courses: [{key:'name',label:'课程名称',required:true},{key:'sessions',label:'包含课次',type:'number'},{key:'price',label:'现价',type:'number'},{key:'originalPrice',label:'划线价',type:'number'},{key:'validity',label:'有效期',options:['无限期','一年','半年','三个月']},{key:'status',label:'状态',options:['正常','已下架']},{key:'description',label:'课程简介',span:true},{key:'purchaseNotice',label:'购买须知',span:true}],
  classes: [{key:'name',label:'班级名称',required:true},{key:'type',label:'班级类型',options:['班级','1对1','试听','预约课']},{key:'course',label:'关联课程',options:[],required:true},{key:'deduction',label:'每节扣减课次',type:'number',required:true},{key:'teacher',label:'主教老师',options:[],required:true},{key:'assistant',label:'助教',options:[]},{key:'room',label:'教室',options:[],required:true},{key:'schedule',label:'固定上课时间',span:true},{key:'status',label:'状态',options:['开课中','已结课']}],
  classrooms: [{key:'name',label:'教室名称',required:true},{key:'capacity',label:'容量',type:'number'},{key:'note',label:'设备与备注',span:true,required:true},{key:'status',label:'状态',options:['可用','停用']}],
  enrollment: [{key:'student',label:'学员',options:[]},{key:'type',label:'业务类型',options:['新报名','续费']},{key:'targetType',label:'报名类型',options:['按班级','按课程']},{key:'target',label:'课程 / 班级',options:[]},{key:'sessions',label:'报名课次',type:'number'},{key:'gift',label:'赠送课次',type:'number'},{key:'previousUsed',label:'历史已上课次',type:'number'},{key:'price',label:'应收金额',type:'number'},{key:'paid',label:'实收金额',type:'number'},{key:'date',label:'报名日期',type:'date'},{key:'note',label:'备注',span:true}],
}
const config = computed(() => configs[key.value] || configs.courses)
const resolvedFields = computed(() => (fields[key.value] || []).map(field => {
  if (key.value === 'classes' && field.key === 'course') return { ...field, options: store.courses.map(i=>i.name) }
  if (key.value === 'classes' && ['teacher','assistant'].includes(field.key)) return { ...field, options: ['',...store.staff.filter(i=>i.status==='正常').map(i=>i.name)] }
  if (key.value === 'classes' && field.key === 'room') return { ...field, options: store.classrooms.filter(i=>i.status==='可用').map(i=>i.name) }
  if (key.value === 'enrollment' && field.key === 'student') return { ...field, options: store.students.map(i=>i.name) }
  if (key.value === 'enrollment' && field.key === 'target') return { ...field, options: draft.targetType==='按课程'?store.courses.map(i=>i.name):store.classes.map(i=>i.name) }
  return field
}))
const records = computed<any[]>(() => {
  if (key.value === 'staff') return store.staff
  if (key.value === 'courses') return store.courses
  if (key.value === 'classes') return store.classes
  if (key.value === 'classrooms') return store.classrooms
  if (key.value === 'enrollment') return store.enrollments
  if (key.value === 'debts') return store.students.filter(s=>s.status==='欠费'||store.remainingLessons(s)<0).map(s=>{const extra=Math.max(-store.remainingLessons(s),0),course=store.courses.find(item=>item.name===s.course),unitPrice=course?.sessions?course.price/course.sessions:0;return{id:s.id,name:s.name,className:s.className,remaining:Math.max(store.remainingLessons(s),0),extra,amount:Math.round(extra*unitPrice),parentPhone:s.parentPhone}})
  return []
})
const filteredRows = computed(() => records.value.filter(r => (!keyword.value || Object.values(r).some(v=>String(v).includes(keyword.value))) && (key.value!=='enrollment'||enrollmentListMonth.value==='全部时间'||r.date.startsWith(enrollmentListMonth.value)) && (key.value!=='enrollment'||enrollmentListTarget.value==='全部课程 / 班级'||r.target===enrollmentListTarget.value)))
const debtStats=computed(()=>({count:records.value.length,extra:records.value.reduce((sum,row)=>sum+Number(row.extra||0),0),amount:records.value.reduce((sum,row)=>sum+Number(row.amount||0),0),contactable:records.value.filter(row=>row.parentPhone&&row.parentPhone!=='待补充').length}))
const posters:Array<{title:string;category:string;orgType:string;subType?:string;color:string;date?:string}> = [
  {title:'秋季招生计划',category:'招生',orgType:'综合素养',subType:'素质成长',color:'#7567ed'}, {title:'元旦快乐',category:'节日',orgType:'通用',color:'#e85e68',date:'2027-01-01'},
  {title:'每一笔都是成长',category:'励志',orgType:'美术书法',color:'#14a27b'}, {title:'优秀老师招募中',category:'招聘',orgType:'通用',color:'#ec9b2a'},
  {title:'美术体验课',category:'招生',orgType:'美术书法',subType:'少儿美术',color:'#4f80e5'}, {title:'硬笔书法招生',category:'招生',orgType:'美术书法',subType:'硬笔书法',color:'#9a6a43'},
  {title:'中国舞新班开课',category:'招生',orgType:'舞蹈类',subType:'中国舞',color:'#de5d9a'}, {title:'少儿街舞体验营',category:'招生',orgType:'舞蹈类',subType:'街舞',color:'#a34fca'},
  {title:'少儿钢琴启蒙',category:'招生',orgType:'乐器类',subType:'钢琴',color:'#a25edb'}, {title:'古筝雅韵体验课',category:'招生',orgType:'乐器类',subType:'古筝',color:'#b47745'},
  {title:'少儿编程体验营',category:'招生',orgType:'科技类',subType:'少儿编程',color:'#2c90cb'}, {title:'机器人创造营',category:'招生',orgType:'科技类',subType:'机器人',color:'#3975b9'},
  {title:'运动让成长更有力量',category:'励志',orgType:'体育运动',color:'#ec7b3e'}, {title:'少儿篮球训练营',category:'招生',orgType:'体育运动',subType:'篮球',color:'#e27435'},
  {title:'语言表达训练营',category:'招生',orgType:'语言类',subType:'口才表达',color:'#388c78'}, {title:'英语自然拼读',category:'招生',orgType:'语言类',subType:'少儿英语',color:'#3e7dc2'},
  {title:'幼小衔接成长营',category:'招生',orgType:'幼小衔接',subType:'幼小衔接',color:'#ef8f48'}, {title:'数学思维提升班',category:'招生',orgType:'学科辅导',subType:'数学思维',color:'#5c79d8'},
]
const posterCategories=['全部','节日','招生','励志','招聘']
const posterOrgTypes=["全部机构", "乐器类", "舞蹈类", "美术书法", "科技类", "体育运动", "语言类", "幼小衔接", "学科辅导", "综合素养"]
const posterSubTypes:Record<string,string[]>={"乐器类": ["尤克里里", "钢琴", "古筝", "葫芦丝", "小提琴", "架子鼓", "吉他", "二胡", "琵琶", "萨克斯", "电子琴", "长笛", "唢呐", "竹笛", "声乐"], "舞蹈类": ["中国舞", "街舞", "芭蕾舞", "拉丁舞", "爵士舞", "Hiphop", "Breaking", "Popping", "Locking", "恰恰", "伦巴", "桑巴", "现代舞", "踢踏舞", "肚皮舞", "韩舞"], "美术书法": ["创意美术", "素描", "硬笔书法", "国画", "漫画插画", "软笔书法", "水彩画", "油画", "手工制作", "陶艺"], "科技类": ["编程", "乐高搭建", "机器人编程", "机器人", "AI启蒙", "记忆训练", "魔方", "创意电子", "3D设计打印", "无人机操控"], "体育运动": ["篮球", "游泳", "足球", "跳绳", "平衡车", "体能训练", "羽毛球", "乒乓球", "跆拳道", "中国武术", "网球", "轮滑", "滑板", "瑜伽", "攀岩", "滑雪滑冰", "体操", "帆船", "匹克球", "太极", "摩托车"], "语言类": ["英语", "口才演讲", "播音主持", "朗诵", "小语种"], "幼小衔接": ["语文", "数学", "综合能力", "英语"], "学科辅导": ["小学语文", "小学数学", "小学英语", "初中语文", "初中数学", "初中英语", "初中物理", "初中化学", "高中语文", "高中数学", "高中物理", "高中英语", "高中化学", "科学"], "综合素养": ["托管", "围棋", "专注力训练", "烘焙烹饪", "国学启蒙", "其他"]}
const availablePosterSubTypes=computed(()=>posterSubTypes[posterOrgType.value]||[])
const filteredPosters=computed(()=>posters.filter(item=>(posterCategory.value==='全部'||item.category===posterCategory.value)&&(posterOrgType.value==='全部机构'||item.orgType==='通用'||item.orgType===posterOrgType.value)&&(posterSubType.value==='全部细分'||item.subType===posterSubType.value)))
function festivalCountdown(date?:string){if(!date)return'';const days=dayjs(date).startOf('day').diff(dayjs().startOf('day'),'day');return days>0?`距节日 ${days} 天`:days===0?'今天':'节日已过'}

watch(key, () => { locationTab.value='classrooms'; showModal.value=false; keyword.value=''; importRows.value=[]; importErrors.value=[]; importTemplateVersion.value=''; importNotice.value='' })
watch(posterOrgType,()=>posterSubType.value='全部细分')
watch(()=>draft.targetType, value=>{if(key.value==='enrollment'&&value){const options=value==='按课程'?store.courses:store.classes;if(!options.some(item=>item.name===draft.target))draft.target=options[0]?.name||''}})
function notify(message:string){ toast.value=message; window.setTimeout(()=>toast.value='',2200) }
function defaultDraft(){
  const defaults:any = { status:key.value==='classes'?'开课中':key.value==='classrooms'?'可用':'正常', role:'老师', type:key.value==='enrollment'?'新报名':'班级', targetType:'按班级', student:store.students[0]?.name||'', target:store.classes[0]?.name||'', course:store.courses.find(item=>item.status==='正常')?.name||store.courses[0]?.name||'', teacher:store.staff.find(item=>item.status==='正常')?.name||'', assistant:'', room:store.classrooms.find(item=>item.status==='可用')?.name||'', schedule:'待设置', sessions:24, gift:0, previousUsed:0, historyImage:'', price:0, originalPrice:0, paid:0, capacity:20, students:0, deduction:1, validity:'一年', joined:dayjs().format('YYYY-MM-DD'), date:dayjs().format('YYYY-MM-DD') }
  Object.keys(draft).forEach(k=>delete draft[k]); Object.assign(draft,defaults)
}
function openCreate(){ if (key.value==='imports'){ fileInput.value?.click(); return } if(key.value==='exports') return; defaultDraft(); editingId.value=null; showModal.value=true }
function openEdit(row:any){ Object.keys(draft).forEach(k=>delete draft[k]); Object.assign(draft,JSON.parse(JSON.stringify(row))); editingId.value=row.id; showModal.value=true }
function collection(){ return key.value==='staff'?store.staff:key.value==='courses'?store.courses:key.value==='classes'?store.classes:key.value==='classrooms'?store.classrooms:store.enrollments }
function detachFromClass(studentName:string,className:string){const student=store.students.find(item=>item.name===studentName);if(!student||student.className!==className)return;const group=store.classes.find(item=>item.name===className);if(group)group.students=Math.max(0,group.students-1);store.lessons.filter(lesson=>lesson.name===className&&lesson.date>=dayjs().format('YYYY-MM-DD')&&lesson.status!=='已完成').forEach(lesson=>lesson.students=lesson.students.filter(id=>id!==student.id));student.className='未分班'}
function assignToClass(studentName:string,className:string){const student=store.students.find(item=>item.name===studentName),group=store.classes.find(item=>item.name===className);if(!student||!group)return;if(student.className!==className){if(student.className!=='未分班')detachFromClass(student.name,student.className);student.className=className;student.course=group.course;group.students+=1}store.lessons.filter(lesson=>lesson.name===className&&lesson.date>=dayjs().format('YYYY-MM-DD')&&lesson.status!=='已完成').forEach(lesson=>{if(!lesson.students.includes(student.id))lesson.students.push(student.id)})}
function saveRecord(){
  if(typeof draft.name==='string')draft.name=draft.name.trim()
  const required=resolvedFields.value.find(f=>f.required&&!String(draft[f.key]||'').trim()); if(required){ notify(`请填写${required.label}`); return }
  if(key.value==='courses'&&(Number(draft.sessions)<=0||Number(draft.price)<0||Number(draft.originalPrice)<0)){notify('课程课次必须大于 0，价格不能为负数');return}
  if(key.value==='classes'&&Number(draft.deduction)<=0){notify('每节扣减课次必须大于 0');return}
  if(key.value==='classrooms'&&Number(draft.capacity)<=0){notify('教室容量必须大于 0');return}
  if(key.value==='enrollment'&&(Number(draft.sessions)<=0||Number(draft.gift)<0||Number(draft.previousUsed)<0||Number(draft.price)<0||Number(draft.paid)<0)){notify('课次必须有效，赠送、历史课次及金额不能为负数');return}
  if(['staff','courses','classes','classrooms'].includes(key.value)&&collection().some((item:any)=>item.id!==editingId.value&&item.name===String(draft.name||'').trim())){notify(`${config.value.title.replace('管理','')}名称已存在`);return}
  const creating=editingId.value===null
  const original=key.value==='enrollment'&&editingId.value?structuredClone(store.enrollments.find(item=>item.id===editingId.value)):null
  const originalCourse=key.value==='courses'&&editingId.value?structuredClone(store.courses.find(item=>item.id===editingId.value)):null
  const originalClass=key.value==='classes'&&editingId.value?structuredClone(store.classes.find(item=>item.id===editingId.value)):null
  const originalStaff=key.value==='staff'&&editingId.value?structuredClone(store.staff.find(item=>item.id===editingId.value)):null
  const originalRoom=key.value==='classrooms'&&editingId.value?structuredClone(store.classrooms.find(item=>item.id===editingId.value)):null
  if(editingId.value) store.updateRecord(collection() as any[],editingId.value,draft); else store.addRecord(collection() as any[],draft as any)
  if(originalCourse&&originalCourse.name!==draft.name){store.classes.filter(group=>group.course===originalCourse.name).forEach(group=>group.course=draft.name);store.students.filter(student=>student.course===originalCourse.name).forEach(student=>student.course=draft.name);store.enrollments.filter(item=>(item.targetType||'按班级')==='按课程'&&item.target===originalCourse.name).forEach(item=>item.target=draft.name)}
  if(originalClass){const today=dayjs().format('YYYY-MM-DD');store.students.filter(student=>student.className===originalClass.name).forEach(student=>{student.className=draft.name;student.course=draft.course});store.enrollments.filter(item=>(item.targetType||'按班级')==='按班级'&&item.target===originalClass.name).forEach(item=>item.target=draft.name);store.lessons.filter(lesson=>lesson.name===originalClass.name&&lesson.date>=today&&lesson.status!=='已完成').forEach(lesson=>Object.assign(lesson,{name:draft.name,type:draft.type,teacher:draft.teacher,assistant:draft.assistant,room:draft.room,deduction:Number(draft.deduction)||1}))}
  if(originalStaff&&originalStaff.name!==draft.name){store.classes.forEach(group=>{if(group.teacher===originalStaff.name)group.teacher=draft.name;if(group.assistant===originalStaff.name)group.assistant=draft.name});store.lessons.forEach(lesson=>{if(lesson.teacher===originalStaff.name)lesson.teacher=draft.name;if(lesson.assistant===originalStaff.name)lesson.assistant=draft.name});store.performances.filter(item=>item.teacher===originalStaff.name).forEach(item=>item.teacher=draft.name);if(store.session.name===originalStaff.name)store.session.name=draft.name}
  if(originalRoom&&originalRoom.name!==draft.name){store.classes.filter(group=>group.room===originalRoom.name).forEach(group=>group.room=draft.name);store.lessons.filter(lesson=>lesson.room===originalRoom.name).forEach(lesson=>lesson.room=draft.name)}
  if(key.value==='enrollment') {
    if(original){
      const previousStudent=store.students.find(i=>i.name===original.student)
      if(previousStudent){ previousStudent.total=Math.max(0,previousStudent.total-Number(original.sessions||0)-Number(original.gift||0)); previousStudent.used=Math.max(0,previousStudent.used-Number(original.previousUsed||0)); previousStudent.paid=Math.max(0,previousStudent.paid-Number(original.paid||0));previousStudent.status=store.studentStatus(previousStudent) }
      const oldClass=(original.targetType||'按班级')==='按班级'?original.target:''
      if(oldClass&&(original.student!==draft.student||draft.targetType!=='按班级'||original.target!==draft.target))detachFromClass(original.student,oldClass)
    }
    const student=store.students.find(i=>i.name===draft.student)
    if(student){
      student.total+=Number(draft.sessions||0)+Number(draft.gift||0)
      student.used+=Number(draft.previousUsed||0)
      student.paid+=Number(draft.paid||0)
      student.status=store.studentStatus(student)
      if(draft.targetType==='按班级')assignToClass(student.name,draft.target)
      else student.course=draft.target
    }
    store.pushMessage('报名',`${draft.student}${draft.type==='续费'?'续费':'报名'}${original?'已更新':'成功'}`,`${original?'调整为':'新增'} ${draft.sessions||0} 课次，历史已上 ${draft.previousUsed||0} 次，实收 ¥${draft.paid||0}。`)
  }
  const createdClassId=creating&&key.value==='classes'?store.classes[0]?.id:null
  showModal.value=false; notify(creating?'新增成功':'修改已保存');if(createdClassId)router.push(`/classes/${createdClassId}`)
}
function deleteRecord(row:any){
  if(key.value==='courses'&&(store.classes.some(group=>group.course===row.name)||store.students.some(student=>student.course===row.name)||store.enrollments.some(item=>(item.targetType||'按班级')==='按课程'&&item.target===row.name))){notify('该课程仍有关联班级、学员或报名记录，暂不能删除');return}
  if(key.value==='staff'&&(store.classes.some(group=>group.teacher===row.name||group.assistant===row.name)||store.lessons.some(lesson=>lesson.teacher===row.name||lesson.assistant===row.name))){notify('该人员仍有关联班级或课节，请先完成调整');return}
  if(key.value==='classrooms'&&(store.classes.some(group=>group.room===row.name)||store.lessons.some(lesson=>lesson.room===row.name))){notify('该教室仍被班级或课节使用，请先完成调整');return}
  if(!window.confirm(key.value==='enrollment'?`确定删除“${row.student}”的这笔报名记录吗？对应课次与实付将从学员账户冲回。`:`确定删除“${row.name||row.student}”吗？`))return
  if(key.value==='enrollment'){
    const student=store.students.find(item=>item.name===row.student)
    if(student){student.total=Math.max(0,student.total-Number(row.sessions||0)-Number(row.gift||0));student.used=Math.max(0,student.used-Number(row.previousUsed||0));student.paid=Math.max(0,student.paid-Number(row.paid||0));student.status=store.studentStatus(student)}
    store.removeRecord(store.enrollments,row.id)
    const stillEnrolled=store.enrollments.some(item=>item.student===row.student&&(item.targetType||'按班级')==='按班级'&&item.target===row.target)
    if(!stillEnrolled&&(row.targetType||'按班级')==='按班级')detachFromClass(row.student,row.target)
  }else if(key.value==='classes'){
    store.students.filter(student=>student.className===row.name).forEach(student=>student.className='未分班')
    store.lessons.splice(0,store.lessons.length,...store.lessons.filter(lesson=>lesson.name!==row.name||lesson.date<dayjs().format('YYYY-MM-DD')||lesson.status==='已完成'))
    store.removeRecord(store.classes,row.id)
  }else store.removeRecord(collection() as any[],row.id)
  notify('已删除')
}
function cellValue(row:any,column:string){if(column==='unitPrice')return row.sessions?Math.round(row.price/row.sessions):0;if(key.value==='classes'&&column==='students')return store.students.filter(student=>student.className===row.name).length;return row[column]}
function format(value:any,column:string){ if(['price','originalPrice','paid','amount','unitPrice'].includes(column)) return `¥ ${Number(value).toLocaleString()}`; if(['sessions','gift','previousUsed'].includes(column)) return `${value} 次`; if(column==='students'||column==='capacity') return `${value} 人`; return value }
function saveOrganization(){ Object.assign(store.organization,organizationForm); notify('机构资料已保存') }
function changeLogo(event:Event){const file=(event.target as HTMLInputElement).files?.[0];if(!file)return;const reader=new FileReader();reader.onload=()=>{organizationForm.logo=String(reader.result||'');store.organization.logo=organizationForm.logo;notify('机构 Logo 已更新')};reader.readAsDataURL(file)}
function uploadHistoryImage(event:Event){const file=(event.target as HTMLInputElement).files?.[0];if(!file)return;const reader=new FileReader();reader.onload=()=>draft.historyImage=String(reader.result||'');reader.readAsDataURL(file)}
async function renewDebt(row:any){const student=store.students.find(s=>s.id===row.id);if(!student)return;await router.push('/management/enrollment');defaultDraft();const course=store.courses.find(item=>item.name===student.course),unitPrice=course?.sessions?course.price/course.sessions:0;Object.assign(draft,{student:student.name,type:'续费',targetType:'按班级',target:student.className,sessions:24,gift:0,previousUsed:0,price:Math.round(unitPrice*24),paid:Math.round(unitPrice*24),date:dayjs().format('YYYY-MM-DD'),note:'欠费续费'});editingId.value=null;showModal.value=true}
async function downloadTemplate(){
  const XLSX=await import('xlsx')
  const ws=XLSX.utils.json_to_sheet([{姓名:'示例学员',性别:'女',年龄:8,学员手机:'',家长姓名:'示例妈妈',家长手机:'13800000000',课程:'少儿创意美术',班级:'少儿创意美术 A 班',报名课次:24,实收金额:2880}])
  const info=XLSX.utils.aoa_to_sheet([['模板名称','小课通学员批量导入'],['模板版本',IMPORT_TEMPLATE_VERSION],['生成日期',dayjs().format('YYYY-MM-DD')],['使用说明','请勿修改“学员导入”工作表的表头；每行填写一位学员。']])
  const wb=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb,ws,'学员导入'); XLSX.utils.book_append_sheet(wb,info,'模板说明'); XLSX.writeFile(wb,`小课通学员导入模板-v${IMPORT_TEMPLATE_VERSION}.xlsx`)
}
function validateImportRows(rows:any[]){
  const errors:string[]=[];const requiredHeaders=['姓名','性别','年龄','家长姓名','家长手机','课程','班级','报名课次','实收金额'];const headers=Object.keys(rows[0]||{});requiredHeaders.filter(header=>!headers.includes(header)).forEach(header=>errors.push(`模板缺少“${header}”列`));const seen=new Set<string>(),seenNames=new Set<string>()
  rows.forEach((r,i)=>{const line=i+2,name=String(r['姓名']||'').trim(),parent=String(r['家长姓名']||'').trim(),parentPhone=String(r['家长手机']||'').trim(),course=String(r['课程']||'').trim(),className=String(r['班级']||'').trim(),age=Number(r['年龄']),sessions=Number(r['报名课次']),paid=Number(r['实收金额']),identity=`${name}|${parentPhone}`;if(!name)errors.push(`第 ${line} 行：缺少姓名`);if(!['男','女'].includes(String(r['性别']).trim()))errors.push(`第 ${line} 行：性别应为男或女`);if(!Number.isFinite(age)||age<3||age>18)errors.push(`第 ${line} 行：年龄应为 3—18 岁`);if(!parent)errors.push(`第 ${line} 行：缺少家长姓名`);if(!parentPhone)errors.push(`第 ${line} 行：缺少家长手机`);if(!course)errors.push(`第 ${line} 行：缺少课程`);if(!className)errors.push(`第 ${line} 行：缺少班级`);if(!Number.isFinite(sessions)||sessions<1)errors.push(`第 ${line} 行：报名课次无效`);if(!Number.isFinite(paid)||paid<0)errors.push(`第 ${line} 行：实收金额应为不小于 0 的数字`);if(seen.has(identity)||seenNames.has(name))errors.push(`第 ${line} 行：与文件内其他学员重复`);seen.add(identity);seenNames.add(name);if(store.students.some(s=>s.name===name))errors.push(`第 ${line} 行：学员姓名已存在，请在原档案中续费`)})
  const incomingByClass=new Map<string,number>()
  rows.forEach(row=>{const className=String(row['班级']||'').trim(),course=String(row['课程']||'').trim();if(!className)return;incomingByClass.set(className,(incomingByClass.get(className)||0)+1);const existing=store.classes.find(group=>group.name===className);if(existing&&course&&existing.course!==course)errors.push(`班级“${className}”已关联课程“${existing.course}”，不能导入为“${course}”`)})
  incomingByClass.forEach((incoming,className)=>{const group=store.classes.find(item=>item.name===className);const room=store.classrooms.find(item=>item.name===(group?.room||store.classrooms[0]?.name));const limit=group?.type==='1对1'?1:(room?.capacity||Number.POSITIVE_INFINITY);const current=store.students.filter(student=>student.className===className).length;if(current+incoming>limit)errors.push(`班级“${className}”导入后将有 ${current+incoming} 人，超过容量 ${limit} 人`)})
  return Array.from(new Set(errors))
}
async function handleFile(event:Event){
  const file=(event.target as HTMLInputElement).files?.[0]; if(!file)return; importErrors.value=[]; importFileName.value=file.name;importTemplateVersion.value='';importNotice.value=''
  try { const XLSX=await import('xlsx'); const workbook=XLSX.read(await file.arrayBuffer()); const dataSheet=workbook.Sheets['学员导入']||workbook.Sheets[workbook.SheetNames[0]]; const rows:any[]=XLSX.utils.sheet_to_json(dataSheet,{defval:''}); importRows.value=rows
    const infoSheet=workbook.Sheets['模板说明'];if(infoSheet){const infoRows:any[][]=XLSX.utils.sheet_to_json(infoSheet,{header:1,defval:''});importTemplateVersion.value=String(infoRows.find(row=>row[0]==='模板版本')?.[1]||'')}
    importNotice.value=importTemplateVersion.value?`已识别官方模板 v${importTemplateVersion.value}`:'未发现版本信息，将按兼容模板校验'
    importErrors.value=rows.length?validateImportRows(rows):['文件中没有可导入的数据']
    if(importTemplateVersion.value&&importTemplateVersion.value!==IMPORT_TEMPLATE_VERSION)importErrors.value.unshift(`模板版本 v${importTemplateVersion.value} 不受支持，请下载 v${IMPORT_TEMPLATE_VERSION} 模板`)
  } catch { importErrors.value=['文件无法读取，请使用官方模板重新上传'] }
}
function confirmImport(){
  if(!importRows.value.length)return;importErrors.value=validateImportRows(importRows.value);if(importErrors.value.length)return
  const snapshot={students:structuredClone(store.students),courses:structuredClone(store.courses),classes:structuredClone(store.classes),enrollments:structuredClone(store.enrollments),lessons:structuredClone(store.lessons)};const importedAt=new Date().toLocaleString('zh-CN',{hour12:false})
  try{
    const courseNames=Array.from(new Set(importRows.value.map(r=>String(r['课程']).trim()).filter(Boolean)));courseNames.forEach(name=>{if(!store.courses.some(c=>c.name===name))store.addRecord(store.courses,{name,sessions:24,price:0,originalPrice:0,validity:'一年',status:'正常',description:'由批量导入创建',purchaseNotice:''})})
    const classNames=Array.from(new Set(importRows.value.map(r=>String(r['班级']).trim()).filter(Boolean)));classNames.forEach(name=>{if(!store.classes.some(c=>c.name===name)){const row=importRows.value.find(r=>String(r['班级']).trim()===name);store.addRecord(store.classes,{name,course:String(row?.['课程']||'未分配'),type:'班级',teacher:store.staff[0]?.name||'待分配',assistant:'',room:store.classrooms[0]?.name||'待分配',students:0,schedule:'待设置',deduction:1,status:'开课中'})}})
    importRows.value.forEach(r=>{const name=String(r['姓名']).trim(),className=String(r['班级']||'未分班'),sessions=Number(r['报名课次']),paid=Number(r['实收金额']||0),date=dayjs().format('YYYY-MM-DD');store.addStudent({name,gender:r['性别'],age:Number(r['年龄']||8),phone:String(r['学员手机']||'无'),parent:String(r['家长姓名']||'待补充'),parentPhone:String(r['家长手机']||'待补充'),course:String(r['课程']||'未分配'),className,total:sessions,used:0,leave:0,paid,status:'在读',joined:date});const created=store.students[0];store.addRecord(store.enrollments,{student:name,type:'新报名',targetType:'按班级',target:className,sessions,gift:0,previousUsed:0,historyImage:'',price:paid,paid,date,note:'批量导入'});store.lessons.filter(l=>l.name===className&&l.date>=date&&l.status!=='已完成').forEach(l=>{if(!l.students.includes(created.id))l.students.push(created.id)})})
    store.classes.forEach(group=>group.students=store.students.filter(s=>s.className===group.name).length);const count=importRows.value.length;store.addRecord(store.importHistory,{fileName:importFileName.value||'学员导入.xlsx',count,importedAt,status:'成功',templateVersion:importTemplateVersion.value||'兼容'});importRows.value=[];importFileName.value='';importTemplateVersion.value='';importNotice.value='';notify(`成功导入 ${count} 位学员`)
  }catch{store.students.splice(0,store.students.length,...snapshot.students);store.courses.splice(0,store.courses.length,...snapshot.courses);store.classes.splice(0,store.classes.length,...snapshot.classes);store.enrollments.splice(0,store.enrollments.length,...snapshot.enrollments);store.lessons.splice(0,store.lessons.length,...snapshot.lessons);store.addRecord(store.importHistory,{fileName:importFileName.value||'学员导入.xlsx',count:0,importedAt,status:'失败',templateVersion:importTemplateVersion.value||'兼容'});importErrors.value=['导入事务失败，所有变更已自动回滚']}
}
async function exportFile(type:'enrollment'|'lesson'){
  const XLSX=await import('xlsx')
  const month=type==='enrollment'?enrollmentMonth.value:lessonMonth.value
  const data=type==='enrollment'?store.enrollments.filter(i=>month==='all'||i.date.startsWith(month)).map(i=>{const student=store.students.find(item=>item.name===i.student);return{报名时间:i.date,学员:i.student,业务类型:i.type,报名类型:i.targetType||'按班级',课程班级:i.target,报名课次:i.sessions,赠送课次:i.gift,历史已上:i.previousUsed||0,本次记录剩余:Math.max(i.sessions+i.gift-(i.previousUsed||0),0),账户当前剩余:student?Math.max(store.remainingLessons(student),0):'',应收:i.price,实收:i.paid,备注:i.note}}):store.lessons.filter(i=>month==='all'||i.date.startsWith(month)).map(l=>{const result=store.attendance[l.id]||{},ids=(status:string)=>Object.entries(result).filter(([,value])=>value===status).map(([id])=>Number(id)),names=(studentIds:number[])=>studentIds.map(id=>store.students.find(student=>student.id===id)?.name||`学员${id}`).join('、'),arrivedIds=ids('到课'),leaveIds=ids('请假'),skipIds=ids('跳过');return{上课日期:l.date,开始时间:l.start,结束时间:l.end,班级:l.name,类型:l.type,教师:l.teacher,助教:l.assistant||'',教室:l.room,排课学员数:l.students.length,到课人次:arrivedIds.length,到课人员:names(arrivedIds),请假人次:leaveIds.length,请假人员:names(leaveIds),跳过人次:skipIds.length,跳过人员:names(skipIds),每人扣减课次:l.deduction||1,实际消耗课次:arrivedIds.length*(l.deduction||1),状态:l.status}})
  if(!data.length){notify('所选月份暂无可导出记录');return}
  const wb=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(data),type==='enrollment'?'报名记录':'上课记录'); XLSX.writeFile(wb,`小课通${type==='enrollment'?'报名':'上课'}记录-${month==='all'?'全部':month}.xlsx`); notify(`已导出 ${data.length} 条记录`)
}
</script>

<template><div class="data-page management-page">
  <Transition name="toast"><div v-if="toast" class="toast-message"><CheckCircle2 :size="16"/>{{ toast }}</div></Transition>
  <button class="back-link" @click="router.push('/organization')"><ArrowLeft :size="16" />返回机构工作台</button>
  <section class="page-intro"><div><div v-if="key==='classrooms'" class="location-tabs" role="tablist" aria-label="教室与校区"><button v-for="tab in [{key:'classrooms',label:'教室'},{key:'campuses',label:'校区'}] as const" :id="tab.key+'-tab'" :key="tab.key" type="button" role="tab" :aria-selected="locationTab===tab.key" aria-controls="location-panel" :class="{active:locationTab===tab.key}" @click="locationTab=tab.key;keyword=''">{{ tab.label }}</button></div><h2 v-else>{{ config.title }}</h2><p>{{ key==='classrooms'&&locationTab==='campuses'?'管理校区信息':config.desc }}</p></div><button v-if="(key!=='classrooms'||locationTab==='classrooms')&&config.type!=='form'&&config.type!=='posters'&&config.type!=='export'&&!config.derived" class="button primary" @click="openCreate"><component :is="key==='imports'?Upload:Plus" :size="17" />{{ config.action }}</button></section>

  <section v-if="key==='staff'" class="role-explanation"><article><strong>超级管理员</strong><span>管理机构资料、人员、收费与全部经营数据</span></article><article><strong>管理员</strong><span>管理日常教务与招生数据，不可移交机构所有权</span></article><article><strong>老师</strong><span>查看本人课表、点名并维护课堂表现</span></article></section>
  <section v-if="key==='debts'" class="mini-stats"><article><span>待跟进学员</span><strong>{{ debtStats.count }}</strong><WalletCards :size="18"/></article><article><span>累计额外上课</span><strong>{{ debtStats.extra }}</strong><span class="dot orange-bg"/></article><article><span>预计欠费金额</span><strong class="danger">¥ {{ debtStats.amount.toLocaleString() }}</strong><span class="dot danger-bg"/></article><article><span>可联系家长</span><strong>{{ debtStats.contactable }}</strong><UserPlus :size="18"/></article></section>

  <section v-if="key==='classrooms'&&locationTab==='campuses'" id="location-panel" class="card empty-state" role="tabpanel" aria-labelledby="campuses-tab"><p>暂无校区数据</p></section>
  <section v-else-if="!config.type" :id="key==='classrooms'?'location-panel':undefined" :role="key==='classrooms'?'tabpanel':undefined" :aria-labelledby="key==='classrooms'?'classrooms-tab':undefined" class="card table-card"><div class="table-toolbar"><label class="field-search"><Search :size="16"/><input v-model="keyword" :placeholder="'搜索'+config.title" /></label><select v-if="key==='enrollment'" v-model="enrollmentListMonth" aria-label="报名月份"><option>全部时间</option><option v-for="month in monthOptions" :key="month" :value="month">{{ month.replace('-', '年') }}月</option></select><select v-if="key==='enrollment'" v-model="enrollmentListTarget" aria-label="课程或班级"><option>全部课程 / 班级</option><option v-for="target in enrollmentTargets" :key="target">{{ target }}</option></select><span class="table-count">共 {{ filteredRows.length }} 条</span></div><div class="table-wrap"><table><thead><tr><th v-for="column in config.columns" :key="column[0]">{{ column[1] }}</th><th>操作</th></tr></thead><tbody><tr v-for="row in filteredRows" :key="row.id"><td v-for="(column,j) in config.columns" :key="column[0]"><div v-if="key==='courses'&&column[0]==='name'" class="course-table-cell"><span><img v-if="row.cover" :src="row.cover" alt="课程封面"/><BookOpen v-else :size="17"/></span><strong>{{ row.name }}</strong></div><div v-else-if="key==='staff'&&column[0]==='name'" class="student-cell"><PersonAvatar :src="row.avatar" :name="row.name"/><strong>{{ row.name }}</strong></div><strong v-else-if="j===0" class="cell-primary">{{ format(cellValue(row,column[0]),column[0]) }}</strong><span v-else :class="{'positive':['正常','可用','开课中'].includes(cellValue(row,column[0]))}">{{ format(cellValue(row,column[0]),column[0]) }}</span></td><td><div class="row-actions"><template v-if="key==='debts'"><button class="text-button" @click="renewDebt(row)">办理续费</button></template><template v-else><button v-if="key==='staff'" title="查看人员详情" @click="detailRow=row"><Eye :size="15"/></button><button v-if="key==='courses'||key==='classes'" title="查看详情" @click="router.push(`/${key}/${row.id}`)"><Eye :size="15"/></button><button title="编辑" @click="key==='courses'||key==='classes'?router.push(`/${key}/${row.id}`):openEdit(row)"><Pencil :size="15"/></button><button title="删除" class="danger-action" @click="deleteRecord(row)"><Trash2 :size="15"/></button></template></div></td></tr></tbody></table></div></section>

  <section v-else-if="config.type==='form'" class="card settings-form"><div class="organization-logo"><img v-if="organizationForm.logo" :src="organizationForm.logo" alt="机构 Logo"/><template v-else>青</template><input ref="logoInput" hidden type="file" accept="image/*" @change="changeLogo"/><button @click="logoInput?.click()">更换 Logo</button></div><div class="form-grid"><label><span>机构名称</span><input v-model="organizationForm.name" /></label><label><span>Slogan</span><input v-model="organizationForm.slogan" /></label><label><span>所在地区</span><input v-model="organizationForm.region" /></label><label><span>联系电话</span><input v-model="organizationForm.phone" /></label><label class="span-2"><span>详细地址</span><input v-model="organizationForm.address" /></label></div><button class="button primary" @click="saveOrganization">保存机构资料</button></section>

  <section v-else-if="config.type==='import'" class="import-grid"><input ref="fileInput" hidden type="file" accept=".xlsx,.xls,.csv" @change="handleFile"/><article class="card import-drop"><div><FileSpreadsheet :size="31" /></div><h3>{{ importRows.length?'文件校验完成':'上传 Excel 导入文件' }}</h3><p>{{ importRows.length?`识别到 ${importRows.length} 行学员数据`:`支持 .xlsx 格式，当前官方模板 v${IMPORT_TEMPLATE_VERSION}` }}</p><template v-if="!importRows.length"><button class="button primary" @click="fileInput?.click()"><Upload :size="16"/>选择文件</button><button class="text-button" @click="downloadTemplate"><Download :size="14"/>下载 v{{ IMPORT_TEMPLATE_VERSION }} 导入模板</button></template><template v-else><p v-if="importNotice" class="scope-notice">{{ importNotice }}</p><div v-if="importErrors.length" class="import-errors"><p v-for="error in importErrors" :key="error"><XCircle :size="13"/>{{ error }}</p></div><button class="button primary" :disabled="!!importErrors.length" @click="confirmImport">确认导入 {{ importRows.length }} 条</button><button class="text-button" @click="importRows=[];importErrors=[];importTemplateVersion='';importNotice=''">重新选择</button></template></article><article class="card import-guide"><h3>导入流程</h3><ol><li><i>1</i><div><strong>下载标准模板 v{{ IMPORT_TEMPLATE_VERSION }}</strong><span>请勿修改“学员导入”表头和字段顺序</span></div></li><li><i>2</i><div><strong>填写并上传数据</strong><span>系统自动识别版本、校验必填项和重复数据</span></div></li><li><i>3</i><div><strong>确认导入结果</strong><span>修复错误后一次性提交</span></div></li></ol><div v-if="store.importHistory.length" class="import-history"><h4>最近导入</h4><article v-for="item in store.importHistory.slice(0,4)" :key="item.id"><FileSpreadsheet :size="15"/><span><strong>{{ item.fileName }}</strong><small>{{ item.importedAt }} · {{ item.count }} 条 · v{{ item.templateVersion||'旧版' }}</small></span><em>{{ item.status }}</em></article></div></article></section>

  <section v-else-if="config.type==='export'" class="export-grid"><article class="card export-card"><span class="export-icon"><Download :size="22"/></span><div><h3>报名记录</h3><p>导出报名课次、金额、实收与备注</p></div><select v-model="enrollmentMonth"><option value="all">全部时间</option><option v-for="month in monthOptions" :key="month" :value="month">{{ month.replace('-', '年') }}月</option></select><button class="button primary" @click="exportFile('enrollment')">立即导出</button></article><article class="card export-card"><span class="export-icon green"><FileSpreadsheet :size="22"/></span><div><h3>上课记录</h3><p>导出课节、班级、教师与点名明细</p></div><select v-model="lessonMonth"><option value="all">全部时间</option><option v-for="month in monthOptions" :key="month" :value="month">{{ month.replace('-', '年') }}月</option></select><button class="button primary" @click="exportFile('lesson')">立即导出</button></article></section>

  <section v-else class="poster-library"><div class="poster-toolbar card"><div class="poster-tabs"><button v-for="item in posterCategories" :key="item" :class="{active:posterCategory===item}" @click="posterCategory=item">{{ item }}</button></div><label><span>机构类型</span><select v-model="posterOrgType"><option v-for="item in posterOrgTypes" :key="item">{{ item }}</option></select></label><label v-if="availablePosterSubTypes.length"><span>细分类</span><select v-model="posterSubType"><option>全部细分</option><option v-for="item in availablePosterSubTypes" :key="item">{{ item }}</option></select></label><em>共 {{ filteredPosters.length }} 个模板</em></div><div class="poster-grid"><article v-for="poster in filteredPosters" :key="poster.title" class="poster-card" :style="{'--poster-color':poster.color}"><div><span>{{ poster.category }}</span><b v-if="poster.date" class="festival-countdown">{{ festivalCountdown(poster.date) }}</b><h3>{{ poster.title }}</h3><p>{{ store.organization.name }} · {{ poster.orgType }}{{ poster.subType?` · ${poster.subType}`:'' }}</p></div><button @click="router.push({path:'/poster-editor',query:{template:poster.title,category:poster.category,orgType:poster.subType?`${poster.orgType} · ${poster.subType}`:poster.orgType}})">使用模板</button></article><div v-if="!filteredPosters.length" class="empty-state"><img class="state-illustration" src="/ui/states/search.png" alt="" />当前筛选下暂无海报模板</div></div></section>

  <AppModal :open="showModal" :title="editingId?'编辑'+config.title:config.action" @close="showModal=false"><template #subtitle><p>{{ config.desc }}</p></template><div class="form-grid"><label v-for="field in resolvedFields" :key="field.key" :class="{'span-2':field.span}"><span>{{ field.label }}{{ field.required?' *':'' }}</span><select v-if="field.options" v-model="draft[field.key]"><option v-for="option in field.options" :key="option" :value="option">{{ option||'无' }}</option></select><input v-else v-model="draft[field.key]" :type="field.type||'text'" :required="field.required" /></label></div><div v-if="key==='enrollment'" class="enrollment-history"><div class="enrollment-formula"><span>剩余总课次</span><strong>{{ Math.max(Number(draft.sessions||0)+Number(draft.gift||0)-Number(draft.previousUsed||0),0) }}</strong><small>报名 {{ draft.sessions||0 }} + 赠送 {{ draft.gift||0 }} − 历史已上 {{ draft.previousUsed||0 }}</small></div><input ref="historyInput" hidden type="file" accept="image/*" @change="uploadHistoryImage"/><div class="history-upload"><img v-if="draft.historyImage" :src="draft.historyImage" alt="历史上课记录"/><div v-else><Upload :size="20"/><span>历史上课记录图片（可选）</span></div><button class="button secondary" @click="historyInput?.click()">{{ draft.historyImage?'更换图片':'上传图片' }}</button></div></div><template #footer><button class="button secondary" @click="showModal=false">取消</button><button class="button primary" @click="saveRecord"><CheckCircle2 :size="15"/>确认保存</button></template></AppModal>
  <AppModal :open="!!detailRow" title="人员详情" @close="detailRow=null"><div v-if="detailRow" class="staff-detail"><PersonAvatar class="student-avatar male" :src="detailRow.avatar" :name="detailRow.name"/><div><h3>{{ detailRow.name }}</h3><em>{{ detailRow.role }}</em></div><dl><div><dt>手机号</dt><dd>{{ detailRow.phone }}</dd></div><div><dt>账号状态</dt><dd :class="{positive:detailRow.status==='正常'}">{{ detailRow.status }}</dd></div><div><dt>加入时间</dt><dd>{{ detailRow.joined }}</dd></div><div><dt>邀请人</dt><dd>{{ detailRow.invitedBy||'机构创建人' }}</dd></div></dl></div><template #footer><button class="button secondary" @click="detailRow=null">关闭</button><button class="button primary" @click="openEdit(detailRow);detailRow=null"><Pencil :size="15"/>编辑人员</button></template></AppModal>
</div></template>

<style scoped>
.location-tabs { display: flex; align-items: center; gap: 24px; }
.location-tabs button { padding: 0 0 9px; border: 0; border-bottom: 3px solid transparent; background: transparent; color: var(--muted); font: inherit; font-size: 20px; font-weight: 600; cursor: pointer; }
.location-tabs button.active { border-bottom-color: var(--primary); color: var(--primary); }
.location-tabs button:focus-visible { outline: 2px solid var(--primary); outline-offset: 4px; border-radius: 3px; }
</style>
