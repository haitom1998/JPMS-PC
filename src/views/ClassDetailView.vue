<script setup lang="ts">
import PersonAvatar from '../components/PersonAvatar.vue'
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import dayjs from 'dayjs'
import { ArrowLeft, CalendarDays, CheckCircle2, Plus, Trash2, UserPlus, Users } from '@lucide/vue'
import AppModal from '../components/AppModal.vue'
import { useAppStore } from '../stores/app'

const route=useRoute(), router=useRouter(), store=useAppStore()
const group=computed(()=>store.classes.find(c=>c.id===Number(route.params.id)))
const showAdd=ref(false), selectedIds=ref<number[]>([]), saved=ref(false), generationResult=ref(''), saveError=ref(''), memberError=ref('')
const addStep=ref<'select'|'review'>('select')
const addDraft=reactive<Record<number,{total:number;used:number;paid:number}>>({})
const form=reactive({name:'',course:'',type:'班级' as '班级'|'1对1'|'试听'|'预约课',teacher:'',assistant:'',room:'',schedule:'',deduction:1,status:'开课中' as '开课中'|'已结课'})
const rule=reactive({startDate:dayjs().format('YYYY-MM-DD'),period:'一个月' as '永久'|'一个月'|'两个月'|'半年',skipHoliday:true})
const scheduleSlots=ref([{weekday:4,start:'09:00',end:'10:00'}])

function parseSchedule(schedule:string){const weekdayMap:Record<string,number>={一:1,二:2,三:3,四:4,五:5,六:6,日:7,天:7};const slots:Array<{weekday:number;start:string;end:string}>=[];for(const match of schedule.matchAll(/每周([一二三四五六日天])\s*(\d{2}:\d{2})[—-](\d{2}:\d{2})/g))slots.push({weekday:weekdayMap[match[1]],start:match[2],end:match[3]});return slots}
watch(group,value=>{if(value){Object.assign(form,{...value,deduction:value.deduction||1});const parsed=parseSchedule(value.schedule);if(parsed.length)scheduleSlots.value=parsed}},{immediate:true})
const members=computed(()=>store.students.filter(s=>s.className===group.value?.name))
const candidates=computed(()=>store.students.filter(s=>s.className!==group.value?.name))
const reviewRows=computed(()=>selectedIds.value.map(id=>store.students.find(s=>s.id===id)).filter(Boolean))
const memberLimit=computed(()=>form.type==='1对1'?1:(store.classrooms.find(room=>room.name===form.room)?.capacity||Number.POSITIVE_INFINITY))

function save(){
  if(!group.value)return
  saveError.value='';form.name=form.name.trim()
  if(!form.name||!form.course||!form.teacher||!form.room){saveError.value='请完整填写班级名称、课程、主教老师和教室';return}
  if(Number(form.deduction)<=0){saveError.value='每节扣减课次必须大于 0';return}
  if(store.classes.some(item=>item.id!==group.value!.id&&item.name===form.name)){saveError.value='班级名称已存在';return}
  const oldName=group.value.name,memberList=store.students.filter(student=>student.className===oldName),today=dayjs().format('YYYY-MM-DD'),closing=group.value.status!=='已结课'&&form.status==='已结课'
  if(memberList.length>memberLimit.value){saveError.value=form.type==='1对1'?'1 对 1 班级最多保留 1 名学员':`当前教室容量为 ${memberLimit.value} 人，请先调整教室或移出学员`;return}
  const futureLessons=store.lessons.filter(lesson=>lesson.name===oldName&&lesson.date>=today&&lesson.status!=='已完成')
  const assignedStaff=[form.teacher,form.assistant].filter(Boolean)
  const conflict=!closing&&futureLessons.find(lesson=>store.lessons.some(other=>other.id!==lesson.id&&other.date===lesson.date&&other.status!=='已停课'&&lesson.start<other.end&&lesson.end>other.start&&(other.room===form.room||[other.teacher,other.assistant].filter(Boolean).some(name=>assignedStaff.includes(name!)))))
  if(conflict){saveError.value=`新的教师或教室与 ${conflict.date} ${conflict.start} 的其他课节冲突`;return}
  store.updateRecord(store.classes,group.value.id,{...form,students:memberList.length})
  memberList.forEach(student=>{student.className=form.name;student.course=form.course})
  store.enrollments.filter(item=>(item.targetType||'按班级')==='按班级'&&item.target===oldName).forEach(item=>item.target=form.name)
  if(closing){const futureIds=new Set(futureLessons.map(lesson=>lesson.id));store.lessons.splice(0,store.lessons.length,...store.lessons.filter(lesson=>!futureIds.has(lesson.id)));store.pushMessage('系统',`${form.name}已结课`,'后续未完成课节已停止，历史上课记录保持不变。')}else store.lessons.filter(lesson=>lesson.name===oldName&&lesson.date>=today&&lesson.status!=='已完成').forEach(lesson=>Object.assign(lesson,{name:form.name,type:form.type,teacher:form.teacher,assistant:form.assistant,room:form.room,deduction:Number(form.deduction)||1}))
  saved.value=true;setTimeout(()=>saved.value=false,1600)
}
function openAdd(){selectedIds.value=[];memberError.value='';Object.keys(addDraft).forEach(key=>delete addDraft[Number(key)]);addStep.value='select';showAdd.value=true}
function reviewStudents(){memberError.value='';if(members.value.length+selectedIds.value.length>memberLimit.value){memberError.value=form.type==='1对1'?'1 对 1 班级最多添加 1 名学员':`所选学员超出教室容量（最多 ${memberLimit.value} 人）`;return}selectedIds.value.forEach(id=>{const student=store.students.find(s=>s.id===id);if(student&&!addDraft[id])addDraft[id]={total:student.total,used:student.used,paid:student.paid}});addStep.value='review'}
function addStudents(){
  if(!group.value)return
  const date=dayjs().format('YYYY-MM-DD')
  selectedIds.value.forEach(id=>{const student=store.students.find(s=>s.id===id),draft=addDraft[id];if(student&&draft){const oldClass=student.className;if(oldClass&&oldClass!=='未分班'&&oldClass!==group.value!.name){const oldGroup=store.classes.find(item=>item.name===oldClass);if(oldGroup)oldGroup.students=Math.max(0,oldGroup.students-1);store.lessons.filter(lesson=>lesson.name===oldClass&&lesson.date>=date&&lesson.status!=='已完成').forEach(lesson=>lesson.students=lesson.students.filter(studentId=>studentId!==id))}student.className=group.value!.name;student.course=group.value!.course;student.total=Number(draft.total);student.used=Number(draft.used);student.paid=Number(draft.paid);student.status=store.studentStatus(student);store.lessons.filter(lesson=>lesson.name===group.value!.name&&lesson.date>=date&&lesson.status!=='已完成').forEach(lesson=>{if(!lesson.students.includes(id))lesson.students.push(id)});store.addRecord(store.enrollments,{student:student.name,type:'新报名',targetType:'按班级',target:group.value!.name,sessions:Number(draft.total),gift:0,previousUsed:Number(draft.used),historyImage:'',price:Number(draft.paid),paid:Number(draft.paid),date,note:'班级批量添加'})}})
  group.value.students=store.students.filter(student=>student.className===group.value!.name).length;selectedIds.value=[];showAdd.value=false
}
function removeStudent(id:number){const student=store.students.find(s=>s.id===id);if(student&&window.confirm(`确定将${student.name}移出班级吗？后续未完成课节将同步移除该学员。`)){store.lessons.filter(lesson=>lesson.name===group.value!.name&&lesson.date>=dayjs().format('YYYY-MM-DD')&&lesson.status!=='已完成').forEach(lesson=>lesson.students=lesson.students.filter(studentId=>studentId!==id));student.className='未分班';group.value!.students=Math.max(0,group.value!.students-1)}}
function finish(){if(!group.value||!window.confirm('结课后将停止该班后续未完成课节，历史记录保持不变。确定结课吗？'))return;const futureIds=new Set(store.lessons.filter(lesson=>lesson.name===group.value!.name&&lesson.date>=dayjs().format('YYYY-MM-DD')&&lesson.status!=='已完成').map(lesson=>lesson.id));store.lessons.splice(0,store.lessons.length,...store.lessons.filter(lesson=>!futureIds.has(lesson.id)));group.value.status='已结课';form.status='已结课';store.pushMessage('系统',`${group.value.name}已结课`,'后续未完成课节已停止，历史上课记录保持不变。')}
function addScheduleSlot(){const last=scheduleSlots.value.at(-1)||{weekday:4,start:'09:00',end:'10:00'};scheduleSlots.value.push({...last,weekday:last.weekday===7?1:last.weekday+1})}
function removeScheduleSlot(index:number){if(scheduleSlots.value.length>1)scheduleSlots.value.splice(index,1)}
function isHoliday(dateText:string){return(dateText>='2026-10-01'&&dateText<='2026-10-07')||(dateText>='2027-02-06'&&dateText<='2027-02-12')}
function generateSchedule(){
  if(!group.value)return
  if(scheduleSlots.value.some(slot=>slot.start>=slot.end)){generationResult.value='结束时间必须晚于开始时间';return}
  const weeks={永久:52,一个月:4,两个月:8,半年:26}[rule.period]
  let created=0,conflicts=0,skipped=0
  scheduleSlots.value.forEach(slot=>{let first=dayjs(rule.startDate),target=slot.weekday%7;while(first.day()!==target)first=first.add(1,'day');for(let i=0;i<weeks;i++){const day=first.add(i,'week'),dateText=day.format('YYYY-MM-DD');if(rule.skipHoliday&&isHoliday(dateText)){skipped++;continue}const assignedStaff=[form.teacher,form.assistant].filter(Boolean);const conflict=store.lessons.some(l=>l.date===dateText&&l.status!=='已停课'&&(l.name===group.value!.name||l.room===form.room||[l.teacher,l.assistant].filter(Boolean).some(name=>assignedStaff.includes(name!)))&&slot.start<l.end&&slot.end>l.start);if(conflict){conflicts++;continue}store.addLesson({date:dateText,start:slot.start,end:slot.end,name:group.value!.name,type:form.type,teacher:form.teacher,assistant:form.assistant,room:form.room,students:members.value.map(s=>s.id),status:'待上课',color:'#1769e8',deduction:Number(form.deduction)||1});created++}})
  form.schedule=scheduleSlots.value.map(slot=>`每周${['日','一','二','三','四','五','六'][slot.weekday%7]} ${slot.start}—${slot.end}`).join('；');group.value.schedule=form.schedule
  generationResult.value=`已生成 ${created} 节课${conflicts?`，${conflicts} 节因教师或教室冲突跳过`:''}${skipped?`，${skipped} 节法定假期已跳过`:''}`
}
</script>

<template>
  <div v-if="group" class="data-page detail-page">
    <Transition name="toast"><div v-if="saved" class="toast-message"><CheckCircle2 :size="15"/>班级已保存</div></Transition>
    <button class="back-link" @click="router.push('/management/classes')"><ArrowLeft :size="16"/>返回班级管理</button>
    <section class="class-detail-hero card"><div class="class-icon"><Users :size="30"/></div><div><span>{{ form.type }}</span><h2>{{ form.name }}</h2><p>{{ form.course }} · {{ form.schedule }}</p></div><div><button v-if="form.status==='开课中'" class="button secondary" @click="finish">结课</button><button class="button primary" @click="save">保存设置</button></div></section>
    <div class="detail-layout">
      <section class="card settings-form">
        <div class="section-heading"><div><h3>班级设置</h3><p>教师、教室和固定排课规则</p></div></div>
        <div class="form-grid">
          <label><span>班级名称</span><input v-model="form.name"/></label><label><span>班级类型</span><select v-model="form.type"><option>班级</option><option>1对1</option><option>试听</option><option>预约课</option></select></label>
          <label><span>关联课程</span><select v-model="form.course"><option v-for="item in store.courses" :key="item.id">{{ item.name }}</option></select></label><label><span>每节扣减课次</span><input v-model.number="form.deduction" type="number" min="0.5" step="0.5"/></label>
          <label><span>主教老师</span><select v-model="form.teacher"><option v-for="item in store.staff.filter(s=>s.status==='正常')" :key="item.id">{{ item.name }}</option></select></label><label><span>助教</span><select v-model="form.assistant"><option value="">无</option><option v-for="item in store.staff.filter(s=>s.status==='正常')" :key="item.id">{{ item.name }}</option></select></label>
          <label><span>上课教室</span><select v-model="form.room"><option v-for="item in store.classrooms.filter(r=>r.status==='可用')" :key="item.id">{{ item.name }}</option></select></label><label><span>状态</span><select v-model="form.status"><option>开课中</option><option>已结课</option></select></label><label class="span-2"><span>固定上课时间</span><input v-model="form.schedule"/></label>
        </div>
        <p v-if="saveError" class="form-error">{{ saveError }}</p><div class="schedule-note"><CalendarDays :size="18"/><div><strong>周期排课</strong><span>按周自动生成课表，并检查教师和教室时间冲突。</span></div></div>
        <div class="schedule-rule multi-rule"><label><span>开始日期</span><input v-model="rule.startDate" type="date"/></label><label><span>排课周期</span><select v-model="rule.period"><option>永久</option><option>一个月</option><option>两个月</option><option>半年</option></select></label><label class="holiday-check"><input v-model="rule.skipHoliday" type="checkbox"/><span>自动跳过春节、国庆等法定节假日</span></label><div class="schedule-slots"><div class="slot-heading"><strong>每周上课时间</strong><button class="text-button" :disabled="form.status==='已结课'" @click="addScheduleSlot"><Plus :size="13"/>新增时间段</button></div><div v-for="(slot,index) in scheduleSlots" :key="index" class="schedule-slot"><select v-model.number="slot.weekday"><option :value="1">周一</option><option :value="2">周二</option><option :value="3">周三</option><option :value="4">周四</option><option :value="5">周五</option><option :value="6">周六</option><option :value="7">周日</option></select><input v-model="slot.start" type="time"/><span>至</span><input v-model="slot.end" type="time"/><button :disabled="scheduleSlots.length===1" title="删除时间段" @click="removeScheduleSlot(index)"><Trash2 :size="13"/></button></div></div><button class="button secondary" :disabled="form.status==='已结课'" @click="generateSchedule"><CalendarDays :size="15"/>生成 {{ rule.period }} 周期课表</button><p v-if="generationResult">{{ generationResult }}</p></div>
      </section>
      <aside class="card member-panel"><div class="section-heading"><div><h3>班级学员</h3><p>共 {{ members.length }} 人</p></div><button class="text-button" @click="openAdd"><UserPlus :size="14"/>添加学员</button></div><div class="member-list"><article v-for="student in members" :key="student.id"><PersonAvatar class="student-avatar" :src="student.avatar" :name="student.name"/><div><strong>{{ student.name }}</strong><small>剩余 {{ Math.max(store.remainingLessons(student),0) }} 课次</small></div><button @click="removeStudent(student.id)"><Trash2 :size="14"/></button></article><div v-if="!members.length" class="empty-state"><img class="state-illustration" src="/ui/states/empty.png" alt="" />班级中暂无学员</div></div></aside>
    </div>
    <AppModal :open="showAdd" :title="addStep==='select'?'批量添加学员':'核对报名课次'" width="760px" @close="showAdd=false">
      <template #subtitle><p>{{ addStep==='select'?`勾选学员后统一加入 ${group.name}`:'提交前请核对每名学员的报名、已上课次与费用' }}</p></template>
      <div v-if="addStep==='select'" class="candidate-list"><label v-for="student in candidates" :key="student.id"><input v-model="selectedIds" type="checkbox" :value="student.id"/><PersonAvatar class="student-avatar" :src="student.avatar" :name="student.name"/><span><strong>{{ student.name }}</strong><small>{{ student.className }}</small></span><em>剩余 {{ Math.max(store.remainingLessons(student),0) }} 次</em></label><p v-if="memberError" class="form-error">{{ memberError }}</p></div>
      <div v-else class="enrollment-review"><div class="review-head"><span>学员</span><span>报名课次</span><span>历史已上</span><span>报名费用</span><span>剩余</span></div><div v-for="student in reviewRows" :key="student!.id" class="review-row"><strong>{{ student!.name }}</strong><input v-model.number="addDraft[student!.id].total" type="number" min="1"/><input v-model.number="addDraft[student!.id].used" type="number" min="0"/><input v-model.number="addDraft[student!.id].paid" type="number" min="0"/><em>{{ Math.max(addDraft[student!.id].total-addDraft[student!.id].used,0) }} 次</em></div><p><CheckCircle2 :size="14"/>提交后将同步更新课时余额并生成报名记录。</p></div>
      <template #footer><span class="selection-count">已选择 {{ selectedIds.length }} 人</span><button v-if="addStep==='review'" class="button secondary" @click="addStep='select'">上一步</button><button v-else class="button secondary" @click="showAdd=false">取消</button><button v-if="addStep==='select'" class="button primary" :disabled="!selectedIds.length" @click="reviewStudents">下一步：核对</button><button v-else class="button primary" @click="addStudents"><Plus :size="15"/>确认添加</button></template>
    </AppModal>
  </div>
  <div v-else class="empty-state"><img class="state-illustration" src="/ui/states/error.png" alt="" />班级不存在</div>
</template>
