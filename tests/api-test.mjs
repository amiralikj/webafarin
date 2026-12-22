// End-to-end API + security test suite.
// Run while the server is up:  npm start  (in one terminal)  then  npm run test:api
// Each simulated client gets its own source IP so per-IP rate limits
// don't interfere between independent test scenarios.
const BASE = process.env.TEST_BASE || 'http://127.0.0.1:3000';
let passed = 0;
let failed = 0;
let ipCounter = 10;

function check(name, cond, extra = '') {
  if (cond) {
    passed++;
    console.log(`  ✓ ${name}`);
  } else {
    failed++;
    console.log(`  ✗ FAIL: ${name} ${extra}`);
  }
}

class Client {
  constructor(label) {
    this.label = label;
    this.cookie = '';
    this.ip = `203.0.113.${ipCounter++}`;
  }

  async req(path, { method = 'GET', body, csrf = true, cookie } = {}) {
    const headers = {
      'x-forwarded-for': this.ip,
      'x-requested-with': csrf ? 'fetch' : 'application/x-www-form-urlencoded',
    };
    if (body !== undefined) headers['content-type'] = 'application/json';
    const ck = cookie !== undefined ? cookie : this.cookie;
    if (ck) headers.cookie = ck;

    const res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      redirect: 'manual',
    });
    const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    if (setCookies.length) {
      const pairs = setCookies.map((c) => c.split(';')[0]).filter((p) => !p.endsWith('='));
      this.cookie = pairs.join('; ');
    }
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* not json */ }
    return { status: res.status, json, text, headers: res.headers };
  }
}

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@example.com';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'Admin@2026Secure!';
const stamp = Date.now();
const USER_EMAIL = `testuser${stamp}@example.com`;
const USER2_EMAIL = `testuser2${stamp}@example.com`;
const PW = 'Test@2026Pass!';
const PW2 = 'NewPass@2026Secure!';

async function main() {
  console.log('== Health & security headers ==');
  const pub = new Client('pub');
  const health = await pub.req('/api/health');
  check('health ok', health.status === 200 && health.json.ok === true);
  check('nosniff header', health.headers.get('x-content-type-options') === 'nosniff');
  check('CSP header present', !!health.headers.get('content-security-policy'));
  check('x-powered-by hidden', !health.headers.get('x-powered-by'));
  check('rate-limit headers present', !!health.headers.get('ratelimit-limit') || !!health.headers.get('x-ratelimit-limit'));

  console.log('== Public catalog ==');
  const list = await pub.req('/api/templates');
  check('templates list >= 8', list.status === 200 && list.json.templates.length >= 8, `got ${list.status} ${list.text.slice(0, 120)}`);
  check('no passwordHash leaked in catalog', !list.text.includes('passwordHash'));
  const detail = await pub.req('/api/templates/tpl-corporate');
  check('template detail ok', detail.status === 200 && detail.json.template.id === 'tpl-corporate');
  const missing = await pub.req('/api/templates/does-not-exist');
  check('unknown template 404', missing.status === 404);
  const search = await pub.req(`/api/templates?search=${encodeURIComponent('فروشگاهی')}`);
  check('search filtering works', search.status === 200 && search.json.templates.every((t) => t.category === 'فروشگاهی' || t.title.includes('فروشگاهی')));

  console.log('== Signup validation & security ==');
  const guest = new Client('guest');
  const weak = await guest.req('/api/auth/signup', {
    method: 'POST',
    body: { name: 'تست', email: USER_EMAIL, password: 'weak', confirmPassword: 'weak' },
  });
  check('weak password rejected', weak.status === 400, `got ${weak.status}`);

  const escalate = await guest.req('/api/auth/signup', {
    method: 'POST',
    body: { name: 'تست کاربر', email: `evil${stamp}@example.com`, password: PW, confirmPassword: PW, role: 'admin' },
  });
  check('role injection rejected (strict schema)', escalate.status === 400, `got ${escalate.status} ${escalate.text.slice(0, 120)}`);

  const signup = await guest.req('/api/auth/signup', {
    method: 'POST',
    body: { name: 'کاربر تست', email: USER_EMAIL, password: PW, confirmPassword: PW },
  });
  check('valid signup 201', signup.status === 201, `got ${signup.status} ${signup.text.slice(0, 160)}`);
  check('new user role is user', signup.json?.user?.role === 'user');
  check('signup response has no passwordHash', signup.json && !JSON.stringify(signup.json).includes('passwordHash'));
  check('auth cookie is HttpOnly', (signup.headers.get('set-cookie') || '').includes('HttpOnly'));

  const dup = await new Client('dup').req('/api/auth/signup', {
    method: 'POST',
    body: { name: 'کاربر تست', email: USER_EMAIL, password: PW, confirmPassword: PW },
  });
  check('duplicate email 409', dup.status === 409);

  const me = await guest.req('/api/auth/me');
  check('/me works with cookie', me.status === 200 && me.json.user.email === USER_EMAIL);
  const meAnon = await new Client('anon').req('/api/auth/me');
  check('/me without cookie 401', meAnon.status === 401);

  console.log('== CSRF & change password ==');
  const noCsrf = await guest.req('/api/auth/change-password', {
    method: 'POST',
    body: { currentPassword: PW, newPassword: PW2 },
    csrf: false,
  });
  check('mutating request without CSRF header 403', noCsrf.status === 403, `got ${noCsrf.status}`);

  const wrongCurrent = await guest.req('/api/auth/change-password', {
    method: 'POST',
    body: { currentPassword: 'Wrong@2026Pass!', newPassword: PW2 },
  });
  check('change-password wrong current 401', wrongCurrent.status === 401);

  console.log('== Login ==');
  const badLoginUser = new Client('badlogin');
  const badLogin = await badLoginUser.req('/api/auth/login', {
    method: 'POST',
    body: { email: USER_EMAIL, password: 'Wrong@2026Pass!' },
  });
  check('wrong password 401 generic', badLogin.status === 401 && badLogin.json.error.includes('نادرست'));

  const unknownLogin = await new Client('unknownlogin').req('/api/auth/login', {
    method: 'POST',
    body: { email: `nobody${stamp}@example.com`, password: PW },
  });
  check('unknown email same generic error', unknownLogin.status === 401 && unknownLogin.json.error === badLogin.json.error);

  console.log('== Forgot / reset password ==');
  const forgotUnknown = await new Client('forgot-unknown').req('/api/auth/forgot-password', {
    method: 'POST',
    body: { email: `ghost${stamp}@example.com` },
  });
  check('forgot unknown email still 200 generic', forgotUnknown.status === 200 && !forgotUnknown.json.devResetToken);

  const forgotKnown = await new Client('forgot-known').req('/api/auth/forgot-password', {
    method: 'POST',
    body: { email: USER_EMAIL },
  });
  check('forgot known email 200', forgotKnown.status === 200);
  check('dev reset token issued (development only)', /^[a-f0-9]{64}$/.test(forgotKnown.json.devResetToken || ''));
  const token = forgotKnown.json.devResetToken;

  const resetWeak = await new Client('reset-weak').req('/api/auth/reset-password', {
    method: 'POST',
    body: { token, password: 'weak', confirmPassword: 'weak' },
  });
  check('reset with weak password 400', resetWeak.status === 400);

  const resetBad = await new Client('reset-bad').req('/api/auth/reset-password', {
    method: 'POST',
    body: { token: '0'.repeat(64), password: PW2, confirmPassword: PW2 },
  });
  check('reset with invalid token 400', resetBad.status === 400);

  const oldCookie = guest.cookie;
  const resetOk = await new Client('reset-ok').req('/api/auth/reset-password', {
    method: 'POST',
    body: { token, password: PW2, confirmPassword: PW2 },
  });
  check('reset password success', resetOk.status === 200, `got ${resetOk.status} ${resetOk.text.slice(0, 120)}`);

  const reuse = await new Client('reset-reuse').req('/api/auth/reset-password', {
    method: 'POST',
    body: { token, password: 'Other@2026Pass!', confirmPassword: 'Other@2026Pass!' },
  });
  check('reset token is single-use', reuse.status === 400);

  const stale = await guest.req('/api/auth/me', { cookie: oldCookie });
  check('old sessions invalidated after reset', stale.status === 401);

  const oldPwLogin = await new Client('oldpw').req('/api/auth/login', {
    method: 'POST',
    body: { email: USER_EMAIL, password: PW },
  });
  check('old password no longer works', oldPwLogin.status === 401);

  const userClient = new Client('user');
  const newLogin = await userClient.req('/api/auth/login', {
    method: 'POST',
    body: { email: USER_EMAIL, password: PW2 },
  });
  check('login with new password works', newLogin.status === 200);

  console.log('== Design order (guest + validation) ==');
  const designBody = {
    name: 'کاربر تست',
    email: USER_EMAIL,
    phone: '09123456789',
    packageId: 'pro',
    businessType: 'فروشگاه اینترنتی',
    budget: '20to50',
    description: 'می‌خواهم یک فروشگاه اینترنتی برای فروش پوشاک با درگاه پرداخت و پنل مدیریت داشته باشم.',
    pagesCount: 12,
    features: ['فروشگاه / سبد خرید', 'درگاه پرداخت'],
    deadline: 'normal',
    preferredStyle: 'مدرن و رنگی',
    websiteUrl: '',
  };
  const designGuest = new Client('design-guest');
  const badPhone = await designGuest.req('/api/orders/design', {
    method: 'POST',
    body: { ...designBody, phone: '123' },
  });
  check('design order bad phone 400', badPhone.status === 400);

  const designOk = await designGuest.req('/api/orders/design', { method: 'POST', body: designBody });
  check('design order guest 201 + tracking', designOk.status === 201 && /^TR-/.test(designOk.json.trackingCode || ''), designOk.text.slice(0, 140));
  const designOrderId = null; // id is not returned to guests by design; admin list is used below

  console.log('== Purchase flow (server-side pricing) ==');
  const tamper = await userClient.req('/api/orders/purchase', {
    method: 'POST',
    body: { templateIds: ['tpl-corporate'], total: 1, price: 1 },
  });
  check('price tampering fields rejected', tamper.status === 400, `got ${tamper.status}`);

  const guestBuy = await new Client('guest-buy').req('/api/orders/purchase', {
    method: 'POST',
    body: { templateIds: ['tpl-corporate'] },
  });
  check('guest purchase blocked 401', guestBuy.status === 401);

  const freeBuy = await userClient.req('/api/orders/purchase', {
    method: 'POST',
    body: { templateIds: ['tpl-realestate'] },
  });
  check('free template purchase auto-paid', freeBuy.status === 201 && freeBuy.json.order.status === 'paid' && freeBuy.json.order.total === 0, freeBuy.text.slice(0, 160));
  const freeOrder = freeBuy.json.order;

  const dupBuy = await userClient.req('/api/orders/purchase', {
    method: 'POST',
    body: { templateIds: ['tpl-realestate'] },
  });
  check('re-buying owned template 409', dupBuy.status === 409);

  const paidBuy = await userClient.req('/api/orders/purchase', {
    method: 'POST',
    body: { templateIds: ['tpl-corporate'] },
  });
  check('paid template pending_payment + server total', paidBuy.status === 201 && paidBuy.json.order.status === 'pending_payment' && paidBuy.json.order.total === 1890000, paidBuy.text.slice(0, 180));
  const paidOrder = paidBuy.json.order;

  console.log('== Secure downloads ==');
  const dl = await userClient.req(`/api/user/downloads/${freeOrder.id}/tpl-realestate`);
  check('owner can download paid (free) template', dl.status === 200 && dl.text.includes('قالب:'));
  check('download is attachment + no-store', (dl.headers.get('content-disposition') || '').includes('attachment') && dl.headers.get('cache-control') === 'no-store');

  const dlPending = await userClient.req(`/api/user/downloads/${paidOrder.id}/tpl-corporate`);
  check('unpaid download blocked 403', dlPending.status === 403);

  const user2 = new Client('user2');
  const signup2 = await user2.req('/api/auth/signup', {
    method: 'POST',
    body: { name: 'کاربر دوم', email: USER2_EMAIL, password: PW, confirmPassword: PW },
  });
  check('second user signup', signup2.status === 201);
  const dlOther = await user2.req(`/api/user/downloads/${freeOrder.id}/tpl-realestate`);
  check("other user's download blocked", dlOther.status === 403 || dlOther.status === 404, `got weak ${dlOther.status}`);

  console.log('== Favorites ==');
  const fav1 = await userClient.req('/api/user/favorites/toggle', { method: 'POST', body: { templateId: 'tpl-portfolio' } });
  check('favorite add', fav1.status === 200 && fav1.json.isFavorite === true);
  const favList = await userClient.req('/api/user/favorites');
  check('favorites list contains tpl', favList.status === 200 && favList.json.templates.some((t) => t.id === 'tpl-portfolio'));
  const fav2 = await userClient.req('/api/user/favorites/toggle', { method: 'POST', body: { templateId: 'tpl-portfolio' } });
  check('favorite remove', fav2.status === 200 && fav2.json.isFavorite === false);

  console.log('== Admin authorization ==');
  const userStats = await userClient.req('/api/admin/stats');
  check('regular user cannot access admin stats', userStats.status === 403);

  const admin = new Client('admin');
  const adminLogin = await admin.req('/api/auth/login', {
    method: 'POST',
    body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  check('admin login works', adminLogin.status === 200 && adminLogin.json.user.role === 'admin', adminLogin.text.slice(0, 140));

  const stats = await admin.req('/api/admin/stats');
  check('admin stats ok', stats.status === 200 && typeof stats.json.stats.revenue === 'number');

  // Honeypot check: count design orders before/after a spammy submission.
  const ordersBefore = await admin.req('/api/admin/orders');
  const countBefore = ordersBefore.json.orders.length;
  const honey = await new Client('honey').req('/api/orders/design', {
    method: 'POST',
    body: { ...designBody, websiteUrl: 'http://spam.example' },
  });
  const ordersAfter = await admin.req('/api/admin/orders');
  check('honeypot submission silently dropped', honey.status === 201 && ordersAfter.json.orders.length === countBefore);

  const tplCreated = await admin.req('/api/admin/templates', {
    method: 'POST',
    body: {
      title: `قالب تست ${stamp}`,
      category: 'سایر',
      price: 123000,
      oldPrice: 200000,
      imageUrl: 'https://images.unsplash.com/photo-1467232004584-a241de8bcf5g?auto=format&fit=crop&w=800&q=80',
      shortDesc: 'قالب تستی برای اعتبارسنجی پنل مدیریت',
      description: 'این قالب صرفاً برای تست خودکار پنل مدیریت ساخته شده و پس از تست حذف می‌شود.',
      features: ['تست', 'خودکار'],
      demoUrl: '',
      isActive: true,
    },
  });
  check('admin creates template', tplCreated.status === 201, tplCreated.text.slice(0, 160));
  const newTplId = tplCreated.json?.template?.id;

  const badTpl = await admin.req('/api/admin/templates', {
    method: 'POST',
    body: {
      title: 'قالب بد',
      category: 'سایر',
      price: 1000,
      imageUrl: 'http://insecure.example.com/x.jpg',
      shortDesc: 'توضیح کوتاه',
      description: 'توضیح کامل قالب برای تست رد لینک http',
      features: [],
    },
  });
  check('admin template http image rejected', badTpl.status === 400);

  const publicAfter = await pub.req(`/api/templates/${newTplId}`);
  check('new template visible publicly', publicAfter.status === 200);

  const updatedTpl = await admin.req(`/api/admin/templates/${newTplId}`, {
    method: 'PUT',
    body: {
      title: `قالب تست ${stamp}`,
      category: 'سایر',
      price: 456000,
      oldPrice: null,
      imageUrl: 'https://images.unsplash.com/photo-1467232004584-a241de8bcf5g?auto=format&fit=crop&w=800&q=80',
      shortDesc: 'توضیح به‌روزشده قالب تستی',
      description: 'توضیح کامل قالب برای تست به‌روزرسانی قیمت در پنل مدیریت سیستم.',
      features: ['تست'],
      demoUrl: '',
      isActive: true,
    },
  });
  check('admin updates template price', updatedTpl.status === 200 && updatedTpl.json.template.price === 456000);

  // Move the guest design order to in_progress via admin list (find by tracking code).
  const tracking = designOk.json.trackingCode;
  const allOrders = (await admin.req('/api/admin/orders')).json.orders;
  const designOrder = allOrders.find((o) => o.trackingCode === tracking);
  check('design order visible in admin panel', !!designOrder);
  if (designOrder) {
    const patched = await admin.req(`/api/admin/orders/${designOrder.id}/status`, {
      method: 'PATCH',
      body: { status: 'in_progress' },
    });
    check('admin updates order status', patched.status === 200 && patched.json.order.status === 'in_progress');
    const userOrders = await userClient.req('/api/user/orders');
    const mine = userOrders.json.orders.find((o) => o.id === designOrder.id);
    check('guest design order NOT auto-linked to account', !mine);
  }

  // User management: promote user2, then demote; self-protection.
  const usersList = await admin.req('/api/admin/users');
  check('admin users list has no hashes', usersList.status === 200 && !usersList.text.includes('passwordHash'));
  const user2Record = usersList.json.users.find((u) => u.email === USER2_EMAIL);
  const promote = await admin.req(`/api/admin/users/${user2Record.id}`, { method: 'PATCH', body: { role: 'admin' } });
  check('promote user to admin', promote.status === 200 && promote.json.user.role === 'admin');
  const demote = await admin.req(`/api/admin/users/${user2Record.id}`, { method: 'PATCH', body: { role: 'user' } });
  check('demote admin back to user', demote.status === 200 && demote.json.user.role === 'user');

  const selfPatch = await admin.req(`/api/admin/users/${adminLogin.json.user.id}`, { method: 'PATCH', body: { isActive: false } });
  check('admin cannot deactivate self', selfPatch.status === 400);

  // Mark paid order as paid in admin -> download must unlock for owner.
  const markPaid = await admin.req(`/api/admin/orders/${paidOrder.id}/status`, { method: 'PATCH', body: { status: 'paid' } });
  check('admin marks purchase paid', markPaid.status === 200);
  const dlNow = await userClient.req(`/api/user/downloads/${paidOrder.id}/tpl-corporate`);
  check('download unlocked after payment', dlNow.status === 200);

  const delTpl = await admin.req(`/api/admin/templates/${newTplId}`, { method: 'DELETE' });
  check('admin deletes test template', delTpl.status === 200);
  const goneTpl = await pub.req(`/api/templates/${newTplId}`);
  check('deleted template no longer public', goneTpl.status === 404);

  const logoutRes = await userClient.req('/api/auth/logout', { method: 'POST', body: {} });
  check('logout works', logoutRes.status === 200);
  const meAfterLogout = await userClient.req('/api/auth/me');
  check('session invalid after logout', meAfterLogout.status === 401);

  // Silence unused warning semantics for designOrderId placeholder.
  void designOrderId;

  console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error('Test crashed:', e);
  process.exit(1);
});
