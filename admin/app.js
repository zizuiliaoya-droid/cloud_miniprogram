// ===== 配置 =====
// API 调用在 main.js 中的 callAdminAPI 函数

// ===== 概览页 =====
const OverviewPage = {
  props: ['api'],
  template: `
  <div>
    <div class="stat-grid">
      <div class="stat-card" v-for="s in stats" :key="s.l">
        <div class="stat-icon" :style="{background:s.bg}">{{s.i}}</div>
        <div class="stat-info"><p>{{s.l}}</p><h3>{{s.v}}</h3></div>
      </div>
    </div>
    <div class="card">
      <div class="card-hd"><span class="card-title">📅 今日预约</span></div>
      <div v-if="loading" class="loading">加载中...</div>
      <div v-else-if="!list.length" class="empty">今日暂无预约</div>
      <div v-else class="table-wrap">
        <table>
          <thead><tr><th>就诊人</th><th>电话</th><th>医生</th><th>时间段</th><th>状态</th></tr></thead>
          <tbody>
            <tr v-for="a in list" :key="a._id">
              <td>{{a.patientName||'-'}}</td><td>{{a.patientPhone||'-'}}</td><td>{{a.doctorName||'-'}}</td>
              <td>{{a.timeSlot}}</td>
              <td><span class="tag" :class="sc(a.status)">{{sl(a.status)}}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>`,
  setup(props) {
    const stats = Vue.ref([
      {l:'今日预约',v:'-',i:'📅',bg:'#e3f2fd'},{l:'医生数量',v:'-',i:'👨‍⚕️',bg:'#e8f5e9'},
      {l:'门店数量',v:'-',i:'🏥',bg:'#fff3e0'},{l:'总预约数',v:'-',i:'📋',bg:'#fce4ec'}
    ]);
    const list = Vue.ref([]);
    const loading = Vue.ref(true);
    const sc = s => ({paid:'tag-g',pending:'tag-o',cancelled:'tag-r','refund_pending':'tag-o',refunded:'tag-gray'}[s]||'tag-gray');
    const sl = s => ({paid:'已预约',pending:'待支付',cancelled:'已取消','refund_pending':'待退款',refunded:'已退款'}[s]||s);
    Vue.onMounted(async () => {
      const [r1, r2] = await Promise.all([props.api('getStats'), props.api('getTodayAppts')]);
      if (r1?.code === 0) {
        stats.value[0].v = r1.data.todayAppts;
        stats.value[1].v = r1.data.doctors;
        stats.value[2].v = r1.data.clinics;
        stats.value[3].v = r1.data.totalAppts;
      }
      if (r2?.code === 0) list.value = r2.data;
      loading.value = false;
    });
    return { stats, list, loading, sc, sl };
  }
};

// ===== 医生页 =====
const DoctorsPage = {
  props: ['api'],
  template: `
  <div class="card">
    <div class="card-hd">
      <span class="card-title">👨‍⚕️ 医生管理</span>
      <button class="btn btn-g" @click="openAdd">+ 新增医生</button>
    </div>
    <div v-if="loading" class="loading">加载中...</div>
    <div v-else-if="!list.length" class="empty">暂无医生数据</div>
    <div v-else class="table-wrap">
      <table>
        <thead><tr><th>头像</th><th>姓名</th><th>职称</th><th>挂号费</th><th>关联门店</th><th>状态</th><th>排序</th><th>操作</th></tr></thead>
        <tbody>
          <tr v-for="d in list" :key="d._id">
            <td><img v-if="d.photo" :src="d.photo" style="width:40px;height:50px;border-radius:4px;object-fit:cover" /><span v-else style="color:#bbb">无</span></td>
            <td><strong>{{d.name}}</strong></td>
            <td>{{d.title}}</td>
            <td>¥{{d.fee}}</td>
            <td>{{clinicNames(d.clinicIds)}}</td>
            <td><span class="tag" :class="d.status===1?'tag-g':'tag-gray'">{{d.status===1?'上架':'下架'}}</span></td>
            <td>{{d.sort||0}}</td>
            <td>
              <button class="btn btn-b btn-sm" @click="openEdit(d)">编辑</button>
              <button class="btn btn-r btn-sm" style="margin-left:6px" @click="del(d)">删除</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <!-- 弹窗 -->
    <div class="modal-mask" v-if="show" @click.self="show=false">
      <div class="modal modal-lg">
        <div class="modal-hd"><h4>{{form._id?'编辑医生':'新增医生'}}</h4><button class="modal-close" @click="show=false">×</button></div>
        <div class="modal-bd">
          <div class="fgrid">
            <div class="fg"><label>姓名 *</label><input v-model="form.name" placeholder="医生姓名" /></div>
            <div class="fg"><label>挂号费（元）*</label><input v-model.number="form.fee" type="number" placeholder="50" /></div>
            <div class="fg full"><label>职称 *</label><input v-model="form.title" placeholder="如：脉和堂中医馆院长" /></div>
            <div class="fg full"><label>副标题</label><input v-model="form.subtitle" placeholder="如：国家中医执业医师" /></div>
            <div class="fg full">
              <label>头像图片URL（云存储 cloud:// 或 https://）</label>
              <div style="display:flex;gap:8px;align-items:flex-start">
                <input v-model="form.photo" placeholder="cloud://xxx 或 https://xxx" style="flex:1" />
                <button class="btn btn-outline btn-sm" @click="uploadPhoto" style="white-space:nowrap" :disabled="uploading">{{uploading?'上传中...':'选择图片'}}</button>
              </div>
              <img v-if="form.photo" :src="form.photo" style="max-width:120px;max-height:160px;margin-top:8px;border-radius:4px;border:1px solid #eee" />
            </div>
            <div class="fg full"><label>一句话简介</label><input v-model="form.brief" placeholder="简短介绍" /></div>
            <div class="fg full"><label>详细介绍</label><textarea v-model="form.description" placeholder="医生详细介绍"></textarea></div>
            <div class="fg full"><label>坐诊须知</label><textarea v-model="form.notice" placeholder="就诊注意事项"></textarea></div>
            <div class="fg full">
              <label>擅长科室（多选）</label>
              <div style="display:flex;flex-wrap:wrap;gap:8px;padding:6px 0">
                <label v-for="s in symptoms" :key="s._id" style="display:inline-flex;align-items:center;gap:4px;font-size:13px;cursor:pointer">
                  <input type="checkbox" :value="s.name" v-model="form.specialties" />
                  {{s.name}}
                </label>
              </div>
            </div>
            <div class="fg full">
              <label>首页展示标签（多选，建议 1-3 个）</label>
              <div style="display:flex;flex-wrap:wrap;gap:8px;padding:6px 0">
                <label v-for="s in symptoms" :key="s._id" style="display:inline-flex;align-items:center;gap:4px;font-size:13px;cursor:pointer">
                  <input type="checkbox" :value="s.name" v-model="form.tags" />
                  {{s.name}}
                </label>
              </div>
            </div>
            <div class="fg full">
              <label>关联门店（多选）</label>
              <div style="display:flex;flex-wrap:wrap;gap:8px;padding:6px 0">
                <label v-for="c in clinics" :key="c._id" style="display:inline-flex;align-items:center;gap:4px;font-size:13px;cursor:pointer">
                  <input type="checkbox" :value="c._id" v-model="form.clinicIds" />
                  {{c.name}}
                </label>
              </div>
            </div>
            <div class="fg"><label>排序（越小越靠前）</label><input v-model.number="form.sort" type="number" placeholder="1" /></div>
            <div class="fg"><label>状态</label>
              <select v-model.number="form.status"><option :value="1">上架</option><option :value="0">下架</option></select>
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
    const list = Vue.ref([]), loading = Vue.ref(true), show = Vue.ref(false), saving = Vue.ref(false), uploading = Vue.ref(false);
    const form = Vue.ref({});
    const symptoms = Vue.ref([]), clinics = Vue.ref([]);
    const clinicMap = Vue.computed(() => {
      const m = {};
      clinics.value.forEach(c => m[c._id] = c.name);
      return m;
    });
    const clinicNames = ids => {
      if (!ids || !ids.length) return '-';
      return ids.map(id => clinicMap.value[id] || '?').join('、');
    };
    const load = async () => {
      loading.value = true;
      const [r1, r2, r3] = await Promise.all([
        props.api('getDoctors'),
        props.api('getSymptoms'),
        props.api('getClinics')
      ]);
      list.value = r1?.data || [];
      symptoms.value = r2?.data || [];
      clinics.value = r3?.data || [];
      loading.value = false;
    };
    Vue.onMounted(load);
    const openAdd = () => {
      form.value = {
        name:'', title:'', subtitle:'', fee:0, photo:'',
        brief:'', description:'', notice:'',
        specialties: [], tags: [], clinicIds: [],
        sort:1, status:1
      };
      show.value = true;
    };
    const openEdit = d => {
      form.value = {
        ...d,
        specialties: Array.isArray(d.specialties) ? [...d.specialties] : [],
        tags: Array.isArray(d.tags) ? [...d.tags] : [],
        clinicIds: Array.isArray(d.clinicIds) ? [...d.clinicIds] : []
      };
      show.value = true;
    };
    const uploadPhoto = async () => {
      // 通过 input file 上传到云存储
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'image/*';
      inp.onchange = async e => {
        const file = e.target.files[0];
        if (!file) return;
        uploading.value = true;
        try {
          // 转 base64 后调用云函数上传
          const reader = new FileReader();
          reader.onload = async ev => {
            const b64 = ev.target.result.split(',')[1];
            const r = await props.api('uploadImage', { fileName: file.name, base64: b64 });
            uploading.value = false;
            if (r?.code === 0) {
              form.value.photo = r.fileID;
            } else {
              alert(r?.msg || '上传失败');
            }
          };
          reader.readAsDataURL(file);
        } catch (err) {
          uploading.value = false;
          alert('上传失败: ' + err.message);
        }
      };
      inp.click();
    };
    const save = async () => {
      if (!form.value.name || !form.value.fee) return alert('请填写姓名和挂号费');
      saving.value = true;
      const action = form.value._id ? 'updateDoctor' : 'addDoctor';
      const r = await props.api(action, form.value._id ? {...form.value, id: form.value._id} : form.value);
      saving.value = false;
      if (r?.code === 0) { show.value = false; load(); } else alert(r?.msg||'保存失败');
    };
    const del = async d => {
      if (!confirm(`确定删除医生「${d.name}」？`)) return;
      await props.api('deleteDoctor', {id: d._id}); load();
    };
    return { list, loading, show, form, saving, uploading, symptoms, clinics, clinicNames, openAdd, openEdit, save, del, uploadPhoto };
  }
};

// ===== 门店页 =====
const ClinicsPage = {
  props: ['api'],
  template: `
  <div class="card">
    <div class="card-hd"><span class="card-title">🏥 门店管理</span><button class="btn btn-g" @click="openAdd">+ 新增门店</button></div>
    <div v-if="loading" class="loading">加载中...</div>
    <div v-else-if="!list.length" class="empty">暂无门店数据</div>
    <div v-else class="table-wrap">
      <table>
        <thead><tr><th>门店名称</th><th>地址</th><th>电话</th><th>操作</th></tr></thead>
        <tbody>
          <tr v-for="c in list" :key="c._id">
            <td><strong>{{c.name}}</strong></td><td>{{c.address}}</td><td>{{c.phone||'-'}}</td>
            <td>
              <button class="btn btn-b btn-sm" @click="openEdit(c)">编辑</button>
              <button class="btn btn-r btn-sm" style="margin-left:6px" @click="del(c)">删除</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="modal-mask" v-if="show" @click.self="show=false">
      <div class="modal">
        <div class="modal-hd"><h4>{{form._id?'编辑门店':'新增门店'}}</h4><button class="modal-close" @click="show=false">×</button></div>
        <div class="modal-bd">
          <div class="fg"><label>门店名称 *</label><input v-model="form.name" placeholder="如：脉和堂中医馆（总馆）" /></div>
          <div class="fg"><label>地址 *</label><input v-model="form.address" placeholder="详细地址" /></div>
          <div class="fg"><label>联系电话</label><input v-model="form.phone" placeholder="0731-88888888" /></div>
          <div class="fgrid" style="margin-top:0">
            <div class="fg"><label>纬度</label><input v-model.number="form.latitude" type="number" placeholder="28.1792" /></div>
            <div class="fg"><label>经度</label><input v-model.number="form.longitude" type="number" placeholder="112.9718" /></div>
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
    const load = async () => { loading.value = true; const r = await props.api('getClinics'); list.value = r?.data||[]; loading.value = false; };
    Vue.onMounted(load);
    const openAdd = () => { form.value = {name:'',address:'',phone:'',latitude:0,longitude:0}; show.value = true; };
    const openEdit = c => { form.value = {...c}; show.value = true; };
    const save = async () => {
      if (!form.value.name || !form.value.address) return alert('请填写门店名称和地址');
      saving.value = true;
      const r = await props.api(form.value._id ? 'updateClinic' : 'addClinic', form.value._id ? {...form.value, id: form.value._id} : form.value);
      saving.value = false;
      if (r?.code === 0) { show.value = false; load(); } else alert(r?.msg||'保存失败');
    };
    const del = async c => { if (!confirm(`确定删除「${c.name}」？`)) return; await props.api('deleteClinic', {id: c._id}); load(); };
    return { list, loading, show, form, saving, openAdd, openEdit, save, del };
  }
};
