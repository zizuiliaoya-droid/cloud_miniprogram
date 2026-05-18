// ===== 主应用 =====

// CloudBase HTTP API 配置
const TCB_ENV = 'cloud1-6gln3lvse738d152';
const API_BASE = `https://${TCB_ENV}.api.tcloudbasegateway.com`;

// 设备ID（匿名登录需要，缓存在 localStorage）
function getDeviceId() {
  let id = localStorage.getItem('tcb_device_id');
  if (!id) {
    id = 'web_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem('tcb_device_id', id);
  }
  return id;
}

// access_token 管理
let accessToken = '';
let tokenExpireAt = 0;

async function ensureAccessToken() {
  // token 还有 5 分钟以上有效期就复用
  if (accessToken && Date.now() < tokenExpireAt - 300000) return accessToken;
  try {
    const res = await fetch(`${API_BASE}/auth/v1/signin/anonymously`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-device-id': getDeviceId() },
      body: '{}'
    });
    const data = await res.json();
    accessToken = data.access_token;
    tokenExpireAt = Date.now() + (data.expires_in || 7200) * 1000;
    return accessToken;
  } catch (e) {
    console.error('Anonymous login failed:', e);
    return null;
  }
}

async function callAdminAPI(action, data = {}, token = '') {
  try {
    const at = await ensureAccessToken();
    if (!at) return { code: -1, msg: '无法连接云服务' };
    const res = await fetch(`${API_BASE}/v1/functions/adminAPI`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${at}`
      },
      body: JSON.stringify({ action, data, token })
    });
    return await res.json();
  } catch (e) {
    console.error('API error:', e);
    return { code: -1, msg: '网络错误: ' + (e.message || e) };
  }
}

const app = Vue.createApp({
  setup() {
    const token = Vue.ref(localStorage.getItem('admin_token') || '');
    const username = Vue.ref(localStorage.getItem('admin_user') || '');
    const page = Vue.ref('overview');
    const lf = Vue.reactive({ u: '', p: '' });
    const lLoading = Vue.ref(false);
    const lErr = Vue.ref('');

    const navs = [
      { k: 'overview',     l: '概览',     i: '📊' },
      { k: 'doctors',      l: '医生管理', i: '👨‍⚕️' },
      { k: 'clinics',      l: '门店管理', i: '🏥' },
      { k: 'symptoms',     l: '科室管理', i: '🩺' },
      { k: 'banners',      l: '轮播图',   i: '🖼️' },
      { k: 'schedules',    l: '排班管理', i: '📆' },
      { k: 'appointments', l: '预约记录', i: '📋' },
      { k: 'refunds',      l: '退款审核', i: '💰' },
    ];

    const login = async () => {
      if (!lf.u || !lf.p) { lErr.value = '请输入用户名和密码'; return; }
      lLoading.value = true; lErr.value = '';
      const r = await callAdminAPI('login', { username: lf.u, password: lf.p });
      lLoading.value = false;
      if (r?.code === 0) {
        token.value = r.token;
        username.value = r.username;
        localStorage.setItem('admin_token', r.token);
        localStorage.setItem('admin_user', r.username);
      } else {
        lErr.value = r?.msg || '登录失败';
      }
    };

    const logout = () => {
      token.value = ''; username.value = '';
      localStorage.removeItem('admin_token');
      localStorage.removeItem('admin_user');
    };

    const api = (action, data = {}) => callAdminAPI(action, data, token.value);

    return { token, username, page, lf, lLoading, lErr, navs, login, logout, api };
  }
});

app.component('overview-page', OverviewPage);
app.component('doctors-page', DoctorsPage);
app.component('clinics-page', ClinicsPage);
app.component('symptoms-page', SymptomsPage);
app.component('banners-page', BannersPage);
app.component('schedules-page', SchedulesPage);
app.component('appointments-page', AppointmentsPage);
app.component('refunds-page', RefundsPage);
app.mount('#app');
