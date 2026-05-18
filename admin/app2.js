// ===== 科室页 =====
const SymptomsPage = {
  props: ['api'],
  template: `
  <div class="card">
    <div class="card-hd"><span class="card-title">🩺 科室管理</span><button class="btn btn-g" @click="openAdd">+ 新增科室</button></div>
    <div v-if="loading" class="loading">加载中...</div>
    <div v-else-if="!list.length" class="empty">暂无科室数据</div>
    <div v-else class="table-wrap">
      <table>
        <thead><tr><th>科室名称</th><th>分类</th><th>排序</th><th>操作</th></tr></thead>
        <tbody>
          <tr v-for="s in list" :key="s._id">
            <td>{{s.name}}</td><td>{{s.category||'-'}}</td><td>{{s.sort||0}}</td>
            <td>
              <button class="btn btn-b btn-sm" @click="openEdit(s)">编辑</button>
              <button class="btn btn-r btn-sm" style="margin-left:6px" @click="del(s)">删除</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="modal-mask" v-if="show" @click.self="show=false">
      <div class="modal">
        <div class="modal-hd"><h4>{{form._id?'编辑科室':'新增科室'}}</h4><button class="modal-close" @click="show=false">×</button></div>
        <div class="modal-bd">
          <div class="fg"><label>科室名称 *</label><input v-model="form.name" placeholder="如：中医全科" /></div>
          <div class="fg"><label>分类</label><input v-model="form.category" placeholder="科室" /></div>
          <div class="fg"><label>排序（越小越靠前）</label><input v-model.number="form.sort" type="number" placeholder="1" /></div>
        </div>
        <div class="modal-ft">
          <button class="btn btn-gray" @click="show=false">取消</button>
          <button class="btn btn-g" @click="save" :disabled="saving">{{saving?'保存中...':'保存'}}</button>
        </div>
      </div>
    </div>
  </div>`,
  setup(props) {
    const list = Vue.ref([]), loading = Vue.ref(true), show = Vue.ref(false), saving = Vue.ref(false), form = Vue.ref({});
    const load = async () => { loading.value = true; const r = await props.api('getSymptoms'); list.value = r?.data||[]; loading.value = false; };
    Vue.onMounted(load);
    const openAdd = () => { form.value = {name:'',category:'科室',sort:1}; show.value = true; };
    const openEdit = s => { form.value = {...s}; show.value = true; };
    const save = async () => {
      if (!form.value.name) return alert('请填写科室名称');
      saving.value = true;
      const r = await props.api(form.value._id ? 'updateSymptom' : 'addSymptom', form.value._id ? {...form.value, id: form.value._id} : form.value);
      saving.value = false;
      if (r?.code === 0) { show.value = false; load(); } else alert(r?.msg||'保存失败');
    };
    const del = async s => { if (!confirm(`确定删除「${s.name}」？`)) return; await props.api('deleteSymptom', {id: s._id}); load(); };
    return { list, loading, show, form, saving, openAdd, openEdit, save, del };
  }
};

// ===== 轮播图页 =====
const BannersPage = {
  props: ['api'],
  template: `
  <div class="card">
    <div class="card-hd"><span class="card-title">🖼️ 轮播图管理</span><button class="btn btn-g" @click="openAdd">+ 新增轮播图</button></div>
    <div v-if="loading" class="loading">加载中...</div>
    <div v-else-if="!list.length" class="empty">暂无轮播图</div>
    <div v-else class="table-wrap">
      <table>
        <thead><tr><th>标题</th><th>图片链接</th><th>排序</th><th>状态</th><th>操作</th></tr></thead>
        <tbody>
          <tr v-for="b in list" :key="b._id">
            <td>{{b.title||'-'}}</td>
            <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">{{b.imageUrl||'-'}}</td>
            <td>{{b.sort||0}}</td>
            <td><span class="tag" :class="b.status===1?'tag-g':'tag-gray'">{{b.status===1?'显示':'隐藏'}}</span></td>
            <td>
              <button class="btn btn-b btn-sm" @click="openEdit(b)">编辑</button>
              <button class="btn btn-r btn-sm" style="margin-left:6px" @click="del(b)">删除</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="modal-mask" v-if="show" @click.self="show=false">
      <div class="modal">
        <div class="modal-hd"><h4>{{form._id?'编辑轮播图':'新增轮播图'}}</h4><button class="modal-close" @click="show=false">×</button></div>
        <div class="modal-bd">
          <div class="fg"><label>标题</label><input v-model="form.title" placeholder="轮播图标题（可选）" /></div>
          <div class="fg"><label>图片链接 *</label><input v-model="form.imageUrl" placeholder="cloud://... 或 https://..." /></div>
          <div class="fg"><label>链接类型</label>
            <select v-model="form.linkType">
              <option value="none">无链接</option>
              <option value="doctor">医生详情</option>
              <option value="url">外部链接</option>
            </select>
          </div>
          <div class="fg" v-if="form.linkType!=='none'"><label>链接目标ID/URL</label><input v-model="form.linkId" placeholder="医生ID或URL" /></div>
          <div class="fgrid" style="margin-top:0">
            <div class="fg"><label>排序（越小越靠前）</label><input v-model.number="form.sort" type="number" placeholder="1" /></div>
            <div class="fg"><label>状态</label>
              <select v-model.number="form.status"><option :value="1">显示</option><option :value="0">隐藏</option></select>
            </div>
          </div>
        </div>
        <div class="modal-ft">
          <button class="btn btn-gray" @click="show=false">取消</button>
          <button class="btn btn-g" @click="save" :disabled="saving">{{saving?'保存中...':'保存'}}</button>
        </div>
      </div>
    </div>
  </div>`,
  setup(props) {
    const list = Vue.ref([]), loading = Vue.ref(true), show = Vue.ref(false), saving = Vue.ref(false), form = Vue.ref({});
    const load = async () => { loading.value = true; const r = await props.api('getBanners'); list.value = r?.data||[]; loading.value = false; };
    Vue.onMounted(load);
    const openAdd = () => { form.value = {title:'',imageUrl:'',linkType:'none',linkId:'',sort:1,status:1}; show.value = true; };
    const openEdit = b => { form.value = {...b}; show.value = true; };
    const save = async () => {
      if (!form.value.imageUrl) return alert('请填写图片链接');
      saving.value = true;
      const r = await props.api(form.value._id ? 'updateBanner' : 'addBanner', form.value._id ? {...form.value, id: form.value._id} : form.value);
      saving.value = false;
      if (r?.code === 0) { show.value = false; load(); } else alert(r?.msg||'保存失败');
    };
    const del = async b => { if (!confirm('确定删除这条轮播图？')) return; await props.api('deleteBanner', {id: b._id}); load(); };
    return { list, loading, show, form, saving, openAdd, openEdit, save, del };
  }
};

// ===== 排班页 =====
const SchedulesPage = {
  props: ['api'],
  template: `
  <div>
    <div class="card">
      <div class="card-hd"><span class="card-title">📆 排班管理</span></div>
      <div class="sbar">
        <select v-model="selDoctor" @change="load">
          <option value="">-- 选择医生 --</option>
          <option v-for="d in doctors" :key="d._id" :value="d._id">{{d.name}}</option>
        </select>
        <input type="date" v-model="selDate" @change="load" />
        <button class="btn btn-gray" @click="batchOff" :disabled="!selDoctor||!selDate">一键停诊当天</button>
        <button class="btn btn-g" @click="batchOn" :disabled="!selDoctor||!selDate">一键开诊当天</button>
      </div>
      <div v-if="!selDoctor||!selDate" class="empty">请先选择医生和日期</div>
      <div v-else-if="loading" class="loading">加载中...</div>
      <div v-else-if="!slots.length" class="empty">该日期暂无排班</div>
      <div v-else>
        <p style="font-size:13px;color:#999;margin-bottom:12px">点击时间段可切换状态（绿色=可预约，红色=已满，灰色=停诊）</p>
        <div class="slot-grid">
          <div v-for="s in slots" :key="s._id" class="slot" :class="slotClass(s)" @click="toggleSlot(s)">
            <div class="slot-time">{{s.timeSlot}}</div>
            <div class="slot-st" :style="{color: slotColor(s)}">{{slotLabel(s)}}</div>
          </div>
        </div>
      </div>
    </div>
  </div>`,
  setup(props) {
    const doctors = Vue.ref([]), slots = Vue.ref([]), loading = Vue.ref(false);
    const selDoctor = Vue.ref(''), selDate = Vue.ref(new Date().toISOString().split('T')[0]);
    Vue.onMounted(async () => {
      const r = await props.api('getDoctors');
      doctors.value = r?.data || [];
    });
    const load = async () => {
      if (!selDoctor.value || !selDate.value) return;
      loading.value = true;
      const r = await props.api('getSchedules', {doctorId: selDoctor.value, date: selDate.value});
      slots.value = r?.data || [];
      loading.value = false;
    };
    const slotClass = s => {
      if (s.status === 0) return 'off';
      if (s.booked >= s.capacity) return 'full';
      return 'ok';
    };
    const slotColor = s => {
      if (s.status === 0) return '#999';
      if (s.booked >= s.capacity) return '#e53935';
      return '#2e7d32';
    };
    const slotLabel = s => {
      if (s.status === 0) return '停诊';
      if (s.booked >= s.capacity) return '已满';
      return '可预约';
    };
    const toggleSlot = async s => {
      const newStatus = s.status === 0 ? 1 : 0;
      await props.api('updateScheduleStatus', {id: s._id, status: newStatus});
      s.status = newStatus;
    };
    const batchOff = async () => {
      if (!confirm(`确定将 ${selDate.value} 的全部排班设为停诊？`)) return;
      await props.api('batchUpdateSchedules', {doctorId: selDoctor.value, date: selDate.value, status: 0});
      load();
    };
    const batchOn = async () => {
      await props.api('batchUpdateSchedules', {doctorId: selDoctor.value, date: selDate.value, status: 1});
      load();
    };
    return { doctors, slots, loading, selDoctor, selDate, load, slotClass, slotColor, slotLabel, toggleSlot, batchOff, batchOn };
  }
};

// ===== 预约记录页 =====
const AppointmentsPage = {
  props: ['api'],
  template: `
  <div class="card">
    <div class="card-hd"><span class="card-title">📋 预约记录</span></div>
    <div class="sbar">
      <input type="date" v-model="fDate" @change="load" placeholder="按日期筛选" />
      <select v-model="fStatus" @change="load">
        <option value="">全部状态</option>
        <option value="paid">已预约</option>
        <option value="pending">待支付</option>
        <option value="cancelled">已取消</option>
      </select>
      <button class="btn btn-gray" @click="fDate='';fStatus='';load()">重置</button>
    </div>
    <div v-if="loading" class="loading">加载中...</div>
    <div v-else-if="!list.length" class="empty">暂无预约记录</div>
    <div v-else>
      <div class="table-wrap">
        <table>
          <thead><tr><th>就诊人</th><th>电话</th><th>医生</th><th>门店</th><th>日期</th><th>时间段</th><th>挂号费</th><th>状态</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="a in list" :key="a._id">
              <td>{{a.patientName||'-'}}</td>
              <td>{{a.patientPhone||'-'}}</td>
              <td>{{a.doctorName||'-'}}</td>
              <td>{{a.clinicName||'-'}}</td>
              <td>{{a.date}}</td>
              <td>{{a.timeSlot}}</td>
              <td>¥{{a.fee||0}}</td>
              <td><span class="tag" :class="sc(a.status)">{{sl(a.status)}}</span></td>
              <td>
                <button v-if="a.status==='paid'" class="btn btn-r btn-sm" @click="cancel(a)">取消预约</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="pgn">
        <span>共 {{total}} 条</span>
        <button :disabled="page===0" @click="page--;load()">上一页</button>
        <span>第 {{page+1}} 页</span>
        <button :disabled="(page+1)*20>=total" @click="page++;load()">下一页</button>
      </div>
    </div>
  </div>`,
  setup(props) {
    const list = Vue.ref([]), loading = Vue.ref(true), total = Vue.ref(0), page = Vue.ref(0);
    const fDate = Vue.ref(''), fStatus = Vue.ref('');
    const sc = s => ({paid:'tag-g',pending:'tag-o',cancelled:'tag-r','refund_pending':'tag-o',refunded:'tag-gray'}[s]||'tag-gray');
    const sl = s => ({paid:'已预约',pending:'待支付',cancelled:'已取消','refund_pending':'待退款',refunded:'已退款'}[s]||s);
    const load = async () => {
      loading.value = true;
      const r = await props.api('getAppointments', {date: fDate.value, status: fStatus.value, page: page.value});
      list.value = r?.data || []; total.value = r?.total || 0;
      loading.value = false;
    };
    Vue.onMounted(load);
    const cancel = async a => {
      if (!confirm(`确定取消「${a.patientName}」的预约？`)) return;
      await props.api('cancelAppointment', {id: a._id, scheduleId: a.scheduleId});
      load();
    };
    return { list, loading, total, page, fDate, fStatus, sc, sl, load, cancel };
  }
};

// ===== 退款审核页 =====
const RefundsPage = {
  props: ['api'],
  template: `
  <div class="card">
    <div class="card-hd"><span class="card-title">💰 退款审核</span></div>
    <div v-if="loading" class="loading">加载中...</div>
    <div v-else-if="!list.length" class="empty">暂无待审核的退款申请</div>
    <div v-else>
      <div class="table-wrap">
        <table>
          <thead><tr><th>就诊人</th><th>电话</th><th>医生</th><th>预约时间</th><th>金额</th><th>申请原因</th><th>申请时间</th><th>操作</th></tr></thead>
          <tbody>
            <tr v-for="a in list" :key="a._id">
              <td>{{a.patientName||'-'}}</td>
              <td>{{a.patientPhone||'-'}}</td>
              <td>{{a.doctorName||'-'}}</td>
              <td>{{a.date}} {{a.timeSlot}}</td>
              <td>¥{{a.fee||0}}</td>
              <td style="max-width:160px">{{a.refundReason||'-'}}</td>
              <td>{{fmtTime(a.refundRequestTime)}}</td>
              <td>
                <button class="btn btn-g btn-sm" @click="approve(a)" :disabled="processing">批准</button>
                <button class="btn btn-r btn-sm" style="margin-left:6px" @click="reject(a)" :disabled="processing">拒绝</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="pgn">
        <span>共 {{total}} 条</span>
        <button :disabled="page===0" @click="page--;load()">上一页</button>
        <span>第 {{page+1}} 页</span>
        <button :disabled="(page+1)*20>=total" @click="page++;load()">下一页</button>
      </div>
    </div>
  </div>`,
  setup(props) {
    const list = Vue.ref([]), loading = Vue.ref(true), total = Vue.ref(0), page = Vue.ref(0), processing = Vue.ref(false);
    const fmtTime = t => { if (!t) return '-'; const d = new Date(t); return d.toLocaleString('zh-CN', {hour12:false}); };
    const load = async () => {
      loading.value = true;
      const r = await props.api('getRefundRequests', {page: page.value, pageSize: 20});
      list.value = r?.data || []; total.value = r?.total || 0;
      loading.value = false;
    };
    Vue.onMounted(load);
    const approve = async a => {
      if (!confirm(`确定批准「${a.patientName}」的退款申请（¥${a.fee}）？\n批准后将自动发起微信退款。`)) return;
      processing.value = true;
      const r = await props.api('approveRefund', {id: a._id});
      processing.value = false;
      if (r?.code === 0) { alert(r.msg || '已批准'); load(); } else alert(r?.msg || '操作失败');
    };
    const reject = async a => {
      const reason = prompt('请输入拒绝原因（将记录到预约信息中）:');
      if (reason === null) return;
      processing.value = true;
      const r = await props.api('rejectRefund', {id: a._id, rejectReason: reason});
      processing.value = false;
      if (r?.code === 0) { alert(r.msg || '已拒绝'); load(); } else alert(r?.msg || '操作失败');
    };
    return { list, loading, total, page, processing, fmtTime, load, approve, reject };
  }
};
