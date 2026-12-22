import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AppContext';
import { formatDate, formatPrice, ORDER_STATUS_FA, PACKAGE_FA, toast } from '../utils';

const CATEGORY_OPTIONS = ['فروشگاهی', 'شرکتی', 'شخصی', 'رستوران', 'پزشکی', 'آموزشی', 'املاک', 'خبری', 'سایر'];
const STATUS_OPTIONS = Object.keys(ORDER_STATUS_FA);

const EMPTY_TPL_FORM = {
  title: '',
  category: 'شرکتی',
  price: '',
  oldPrice: '',
  imageUrl: '',
  shortDesc: '',
  description: '',
  featuresText: '',
  demoUrl: '',
  isActive: true,
};

export default function Admin() {
  const { user } = useAuth();
  const [tab, setTab] = useState('stats');
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [users, setUsers] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState(EMPTY_TPL_FORM);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [s, o, u, t] = await Promise.all([
        api.get('/api/admin/stats'),
        api.get('/api/admin/orders'),
        api.get('/api/admin/users'),
        api.get('/api/admin/templates'),
      ]);
      setStats(s.stats);
      setOrders(o.orders);
      setUsers(u.users);
      setTemplates(t.templates);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function setField(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function startEdit(t) {
    setEditingId(t.id);
    setForm({
      title: t.title,
      category: t.category,
      price: String(t.price),
      oldPrice: t.oldPrice ? String(t.oldPrice) : '',
      imageUrl: t.imageUrl,
      shortDesc: t.shortDesc,
      description: t.description,
      featuresText: (t.features || []).join('، '),
      demoUrl: t.demoUrl || '',
      isActive: t.isActive !== false,
    });
    setFormError('');
    setTab('templates');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetForm() {
    setForm(EMPTY_TPL_FORM);
    setEditingId(null);
    setFormError('');
  }

  async function saveTemplate(e) {
    e.preventDefault();
    setFormError('');
    const payload = {
      title: form.title.trim(),
      category: form.category,
      price: Number(form.price),
      oldPrice: form.oldPrice === '' ? null : Number(form.oldPrice),
      imageUrl: form.imageUrl.trim(),
      shortDesc: form.shortDesc.trim(),
      description: form.description.trim(),
      features: form.featuresText.split(/[،,]/).map((x) => x.trim()).filter(Boolean).slice(0, 15),
      demoUrl: form.demoUrl.trim(),
      isActive: form.isActive,
    };
    setSaving(true);
    try {
      if (editingId) {
        await api.put(`/api/admin/templates/${editingId}`, payload);
        toast('قالب با موفقیت به‌روزرسانی شد.');
      } else {
        await api.post('/api/admin/templates', payload);
        toast('قالب جدید منتشر شد 🎉');
      }
      resetForm();
      await loadAll();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteTemplate(t) {
    if (!window.confirm(`قالب «${t.title}» حذف شود؟ این کار قابل بازگشت نیست.`)) return;
    try {
      await api.del(`/api/admin/templates/${t.id}`);
      toast('قالب حذف شد.');
      if (editingId === t.id) resetForm();
      await loadAll();
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  async function changeOrderStatus(order, status) {
    try {
      const data = await api.patch(`/api/admin/orders/${order.id}/status`, { status });
      setOrders((prev) => prev.map((o) => (o.id === order.id ? data.order : o)));
      toast('وضعیت سفارش به‌روز شد.');
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  async function patchUser(target, patch) {
    try {
      const data = await api.patch(`/api/admin/users/${target.id}`, patch);
      setUsers((prev) => prev.map((u) => (u.id === target.id ? data.user : u)));
      toast('کاربر به‌روز شد.');
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  if (user && user.role !== 'admin') {
    return (
      <div className="container">
        <div className="empty card" style={{ margin: '60px 0' }}>
          <div className="big">⛔</div>
          <h2>دسترسی مجاز نیست</h2>
          <p>پنل مدیریت فقط برای مدیران سیستم قابل دسترسی است.</p>
        </div>
      </div>
    );
  }

  const tabs = [
    { id: 'stats', label: '📊 آمار کلی' },
    { id: 'orders', label: `📦 سفارش‌ها (${orders.length.toLocaleString('fa-IR')})` },
    { id: 'templates', label: `🧩 قالب‌ها (${templates.length.toLocaleString('fa-IR')})` },
    { id: 'users', label: `👥 کاربران (${users.length.toLocaleString('fa-IR')})` },
    { id: 'security', label: '🔒 امنیت سیستم' },
  ];

  return (
    <div className="container" style={{ padding: '40px 20px 80px' }}>
      <h1 style={{ marginTop: 0 }}>پنل مدیریت ⚙️</h1>
      <p style={{ color: 'var(--muted)' }}>خوش آمدید، {user?.name}. از اینجا کل فروشگاه و سفارش‌ها را مدیریت کنید.</p>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="tabs">
        {tabs.map((t) => (
          <button key={t.id} type="button" className={`tab-btn ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="spinner" />
      ) : (
        <>
          {tab === 'stats' && stats && (
            <>
              <div className="stat-grid">
                <div className="stat-card"><div className="n">{stats.users.toLocaleString('fa-IR')}</div><div className="l">کاربران ثبت‌شده</div></div>
                <div className="stat-card"><div className="n">{stats.templates.toLocaleString('fa-IR')}</div><div className="l">قالب منتشرشده</div></div>
                <div className="stat-card"><div className="n">{stats.orders.toLocaleString('fa-IR')}</div><div className="l">سفارش‌ها (طراحی + خرید)</div></div>
                <div className="stat-card"><div className="n">{stats.pendingOrders.toLocaleString('fa-IR')}</div><div className="l">در انتظار اقدام</div></div>
                <div className="stat-card"><div className="n" style={{ fontSize: 22 }}>{formatPrice(stats.revenue)}</div><div className="l">درآمد خریدهای پرداخت‌شده</div></div>
              </div>
              <div className="card">
                <h3 style={{ marginTop: 0 }}>آخرین سفارش‌ها</h3>
                {orders.length === 0 ? (
                  <p style={{ color: 'var(--muted)', margin: 0 }}>هنوز سفارشی ثبت نشده است.</p>
                ) : (
                  orders.slice(0, 5).map((o) => (
                    <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', padding: '10px 0', borderBottom: '1px solid var(--line)' }}>
                      <span>
                        <b>{o.type === 'design' ? '🎨 طراحی سایت' : '🧩 خرید قالب'}</b>
                        <span style={{ color: 'var(--muted)', fontSize: 13, marginInlineStart: 10, unicodeBidi: 'isolate' }}>
                          {o.customer?.name} · {formatDate(o.createdAt)}
                        </span>
                      </span>
                      <span className="badge badge-gray">{ORDER_STATUS_FA[o.status] || o.status}</span>
                    </div>
                  ))
                )}
              </div>
            </>
          )}

          {tab === 'orders' && (
            <>
              {orders.length === 0 ? (
                <div className="empty card"><div className="big">📦</div><p>هنوز سفارشی ثبت نشده است.</p></div>
              ) : (
                orders.map((o) => (
                  <div key={o.id} className="order-card">
                    <div className="order-head">
                      <span style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                        <b>{o.type === 'design' ? '🎨 سفارش طراحی سایت' : '🧩 سفارش خرید قالب'}</b>
                        <span className="badge badge-blue">{ORDER_STATUS_FA[o.status] || o.status}</span>
                      </span>
                      <span className="mono badge badge-gray">{o.trackingCode}</span>
                    </div>
                    <div className="meta-grid">
                      <span>مشتری: <b>{o.customer?.name}</b></span>
                      <span>ایمیل: <b>{o.customer?.email}</b></span>
                      {o.customer?.phone && <span>موبایل: <b>{o.customer.phone}</b></span>}
                      <span>تاریخ: <b>{formatDate(o.createdAt)}</b></span>
                      {o.type === 'purchase' && <span>مبلغ: <b>{formatPrice(o.total)}</b></span>}
                      {o.type === 'design' && <span>پکیج: <b>{PACKAGE_FA[o.details?.packageId] || o.details?.packageId}</b></span>}
                    </div>
                    {o.type === 'purchase' && (
                      <p style={{ margin: '10px 0 0', fontSize: 14, color: 'var(--muted)' }}>
                        اقلام: {o.items.map((i) => `${i.title} (${formatPrice(i.price)})`).join('، ')}
                      </p>
                    )}
                    {o.type === 'design' && o.details && (
                      <details style={{ marginTop: 10 }}>
                        <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: 14 }}>جزئیات درخواست</summary>
                        <div className="meta-grid" style={{ marginTop: 10 }}>
                          <span>کسب‌وکار: <b>{o.details.businessType}</b></span>
                          <span>بودجه: <b>{o.details.budget}</b></span>
                          <span>صفحات: <b>{(o.details.pagesCount || 0).toLocaleString('fa-IR')}</b></span>
                          <span>مهلت: <b>{o.details.deadline}</b></span>
                          <span>امکانات: <b>{(o.details.features || []).join('، ') || '—'}</b></span>
                          <span>سبک: <b>{o.details.preferredStyle || '—'}</b></span>
                        </div>
                        <p style={{ color: 'var(--muted)', fontSize: 14 }}>{o.details.description}</p>
                      </details>
                    )}
                    <div style={{ marginTop: 14, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                      <label htmlFor={`status-${o.id}`} style={{ fontSize: 13, fontWeight: 700 }}>تغییر وضعیت:</label>
                      <select
                        id={`status-${o.id}`}
                        className="input sm"
                        value={o.status}
                        onChange={(e) => changeOrderStatus(o, e.target.value)}
                      >
                        {STATUS_OPTIONS.map((s) => (
                          <option key={s} value={s}>{ORDER_STATUS_FA[s]}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))
              )}
            </>
          )}

          {tab === 'templates' && (
            <>
              <div className="card" style={{ marginBottom: 24 }}>
                <h3 style={{ marginTop: 0 }}>{editingId ? 'ویرایش قالب' : 'افزودن قالب جدید'}</h3>
                {formError && <div className="alert alert-error">{formError}</div>}
                <form onSubmit={saveTemplate}>
                  <div className="grid grid-2" style={{ gap: 16 }}>
                    <div className="field">
                      <label htmlFor="t-title">عنوان قالب *</label>
                      <input id="t-title" className="input" value={form.title} onChange={(e) => setField('title', e.target.value)} required />
                    </div>
                    <div className="field">
                      <label htmlFor="t-cat">دسته‌بندی *</label>
                      <select id="t-cat" className="input" value={form.category} onChange={(e) => setField('category', e.target.value)}>
                        {CATEGORY_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="t-price">قیمت (تومان) *</label>
                      <input id="t-price" type="number" min="0" step="1" className="input" value={form.price} onChange={(e) => setField('price', e.target.value)} placeholder="۰ یعنی رایگان" required />
                    </div>
                    <div className="field">
                      <label htmlFor="t-old">قیمت قبل از تخفیف (اختیاری)</label>
                      <input id="t-old" type="number" min="0" step="1" className="input" value={form.oldPrice} onChange={(e) => setField('oldPrice', e.target.value)} />
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="t-img">آدرس تصویر *</label>
                    <input id="t-img" className="input mono" dir="ltr" style={{ textAlign: 'left' }} value={form.imageUrl} onChange={(e) => setField('imageUrl', e.target.value)} placeholder="https://…" required />
                    <p className="hint">فقط لینک‌های https مجاز هستند.</p>
                  </div>
                  <div className="field">
                    <label htmlFor="t-short">توضیح کوتاه *</label>
                    <input id="t-short" className="input" value={form.shortDesc} onChange={(e) => setField('shortDesc', e.target.value)} required />
                  </div>
                  <div className="field">
                    <label htmlFor="t-desc">توضیح کامل *</label>
                    <textarea id="t-desc" className="input" value={form.description} onChange={(e) => setField('description', e.target.value)} required />
                  </div>
                  <div className="grid grid-2" style={{ gap: 16 }}>
                    <div className="field">
                      <label htmlFor="t-feats">امکانات (با کاما جدا کنید)</label>
                      <input id="t-feats" className="input" value={form.featuresText} onChange={(e) => setField('featuresText', e.target.value)} placeholder="سبد خرید، پنل مدیریت، …" />
                    </div>
                    <div className="field">
                      <label htmlFor="t-demo">لینک دموی زنده (اختیاری)</label>
                      <input id="t-demo" className="input mono" dir="ltr" style={{ textAlign: 'left' }} value={form.demoUrl} onChange={(e) => setField('demoUrl', e.target.value)} placeholder="https://demo.example.com" />
                    </div>
                  </div>
                  <label className="check-row" style={{ marginBottom: 18 }}>
                    <input type="checkbox" checked={form.isActive} onChange={(e) => setField('isActive', e.target.checked)} />
                    قالب منتشر شده (فعال در فروشگاه)
                  </label>
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <button type="submit" className="btn btn-primary" disabled={saving}>
                      {saving ? 'در حال ذخیره…' : editingId ? 'ذخیره تغییرات' : 'انتشار قالب'}
                    </button>
                    {(editingId || Object.values(form).some(Boolean)) && (
                      <button type="button" className="btn btn-outline" onClick={resetForm}>انصراف / قالب جدید</button>
                    )}
                  </div>
                </form>
              </div>

              <div className="table-wrap">
                <table className="stack-table">
                  <thead>
                    <tr><th>قالب</th><th>دسته</th><th>قیمت</th><th>فروش</th><th>وضعیت</th><th>عملیات</th></tr>
                  </thead>
                  <tbody>
                    {templates.map((t) => (
                      <tr key={t.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <img src={t.imageUrl} alt="" style={{ width: 54, height: 36, objectFit: 'cover', borderRadius: 8 }} />
                            <b>{t.title}</b>
                          </div>
                        </td>
                        <td data-label="دسته">{t.category}</td>
                        <td data-label="قیمت">{formatPrice(t.price)}</td>
                        <td data-label="فروش">{(t.sales || 0).toLocaleString('fa-IR')}</td>
                        <td data-label="وضعیت">{t.isActive === false ? <span className="badge badge-gray">غیرفعال</span> : <span className="badge badge-green">فعال</span>}</td>
                        <td>
                          <div className="row-actions">
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => startEdit(t)}>ویرایش</button>
                            <button type="button" className="btn btn-danger btn-sm" onClick={() => deleteTemplate(t)}>حذف</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {templates.length === 0 && <div className="empty"><p>قالبی ثبت نشده است.</p></div>}
              </div>
            </>
          )}

          {tab === 'users' && (
            <div className="table-wrap">
              <table className="stack-table">
                <thead>
                  <tr><th>کاربر</th><th>ایمیل</th><th>نقش</th><th>تاریخ عضویت</th><th>وضعیت</th><th>عملیات</th></tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const isSelf = u.id === user?.id;
                    return (
                      <tr key={u.id}>
                        <td>
                          <span style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                            <span className="avatar" style={{ width: 30, height: 30, fontSize: 13 }}>{u.name.trim().charAt(0)}</span>
                            <b>{u.name}</b>
                            {isSelf && <span className="badge badge-blue">شما</span>}
                          </span>
                        </td>
                        <td data-label="ایمیل"><span className="mono" style={{ direction: 'ltr' }}>{u.email}</span></td>
                        <td data-label="نقش">{u.role === 'admin' ? <span className="badge">مدیر 👑</span> : <span className="badge badge-gray">کاربر</span>}</td>
                        <td data-label="تاریخ عضویت">{formatDate(u.createdAt)}</td>
                        <td data-label="وضعیت">{u.isActive ? <span className="badge badge-green">فعال</span> : <span className="badge badge-red">مسدود</span>}</td>
                        <td>
                          {!isSelf ? (
                            <div className="row-actions">
                              {u.isActive ? (
                                <button type="button" className="btn btn-danger btn-sm" onClick={() => patchUser(u, { isActive: false })}>مسدود کردن</button>
                              ) : (
                                <button type="button" className="btn btn-ghost btn-sm" onClick={() => patchUser(u, { isActive: true })}>رفع مسدودی</button>
                              )}
                              {u.role === 'admin' ? (
                                <button type="button" className="btn btn-outline btn-sm" onClick={() => patchUser(u, { role: 'user' })}>حذف مدیریت</button>
                              ) : (
                                <button type="button" className="btn btn-outline btn-sm" onClick={() => patchUser(u, { role: 'admin' })}>ارتقا به مدیر</button>
                              )}
                            </div>
                          ) : (
                            <span className="hint">حساب خودتان</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'security' && (
            <>
              <div className="alert alert-info">
                امنیت «خط قرمز» این پروژه است. موارد زیر همین حالا روی سرور پیاده‌سازی شده‌اند؛
                چک‌لیست production هم در فایل README پروژه نوشته شده است.
              </div>
              <ul className="security-check">
                {[
                  ['ok', 'رمزهای عبور با روش امن هش ذخیره می‌شوند و هرگز به‌صورت ساده نگهداری نمی‌شوند.'],
                  ['ok', 'ورود به حساب با کوکی امن انجام می‌شود که اسکریپت‌های صفحه به آن دسترسی ندارند؛ یعنی حساب از راه کدهای مخرب صفحه دزدیده نمی‌شود.'],
                  ['ok', 'محافظت CSRF دولایه: هدر اجباری X-Requested-With + بررسی Origin در همه درخواست‌های تغییردهنده.'],
                  ['ok', 'محدودیت نرخ (Rate Limit): ورود و ثبت‌نام ۱۰ تلاش در ۱۵ دقیقه، فراموشی رمز ۵ در ساعت، سفارش ۲۰ در ساعت.'],
                  ['ok', 'هدرهای امنیتی Helmet و CSP سخت‌گیرانه (در production: frameAncestors none و X-Frame-Options ضد Clickjacking؛ در پیش‌نمایش توسعه فریم preview آزاد است).'],
                  ['ok', 'اعتبارسنجی سمت سرور با Zod و رد فیلدهای اضافی؛ نقش کاربر از کلاینت قابل ست شدن نیست (ضد Privilege Escalation).'],
                  ['ok', 'قیمت خرید سمت سرور از دیتابیس محاسبه می‌شود؛ مرورگر نمی‌تواند مبلغ را دستکاری کند.'],
                  ['ok', 'دانلود قالب فقط برای مالک سفارش پرداخت‌شده (یا ادمین) با بررسی سمت سرور.'],
                  ['ok', 'لینک بازیابی رمز فقط ۳۰ دقیقه اعتبار دارد و یک‌بارمصرف است؛ پاسخ صفحه فراموشی رمز هم طوری نوشته شده که مشخص نشود کدام ایمیل‌ها در سایت ثبت شده‌اند.'],
                  ['ok', 'بعد از تغییر رمز، بازنشانی رمز یا خروج از حساب، ورودهای قبلی همان حساب خودکار لغو می‌شوند.'],
                  ['ok', 'سیاست رمز قوی: حداقل ۱۰ کاراکتر شامل بزرگ، کوچک، عدد و نماد — سمت کلاینت و سرور.'],
                  ['warn', 'قبل از production: ست کردن JWT_SECRET قوی (سرور بدون آن در حالت production اصلا بالا نمی‌آید).'],
                  ['warn', 'قبل از production: اتصال SMTP واقعی برای ارسال ایمیل بازیابی رمز (در حالت توسعه لینک در کنسول سرور لاگ می‌شود).'],
                  ['warn', 'قبل از production: اتصال درگاه پرداخت و تأیید تراکنش سمت سرور قبل از فعال شدن دانلود.'],
                  ['warn', 'قبل از production: فعال‌سازی HTTPS (کوکی Secure خودکار در production فعال می‌شود) و بک‌آپ منظم از دیتابیس.'],
                ].map(([kind, text]) => (
                  <li key={text}>
                    <span className={kind === 'ok' ? 'ok-ic' : 'warn-ic'}>{kind === 'ok' ? '✓' : '⚠'}</span>
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  );
}
