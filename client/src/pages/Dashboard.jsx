import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AppContext';
import PasswordInput from '../components/PasswordInput';
import TemplateCard from '../components/TemplateCard';
import { formatDate, formatPrice, ORDER_STATUS_FA, PACKAGE_FA, toast } from '../utils';

const TABS = [
  { id: 'overview', label: '📊 نمای کلی' },
  { id: 'orders', label: '🎨 سفارش‌های طراحی' },
  { id: 'purchases', label: '📥 خریدهای من' },
  { id: 'favorites', label: '♥ علاقه‌مندی‌ها' },
  { id: 'security', label: '🔒 رمز عبور و امنیت' },
];

function statusBadge(status) {
  const map = {
    in_progress: 'badge-blue',
    delivered: 'badge-green',
    paid: 'badge-green',
    pending_payment: 'badge-amber',
    cancelled: 'badge-red',
  };
  return <span className={`badge ${map[status] || 'badge-gray'}`}>{ORDER_STATUS_FA[status] || status}</span>;
}

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = TABS.some((t) => t.id === searchParams.get('tab')) ? searchParams.get('tab') : 'overview';
  const [orders, setOrders] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const navigate = useNavigate();

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [o, f] = await Promise.all([
        api.get('/api/user/orders'),
        api.get('/api/user/favorites'),
      ]);
      setOrders(o.orders);
      setFavorites(f.templates);
    } catch (e) {
      setLoadError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function switchTab(id) {
    const next = new URLSearchParams(searchParams);
    if (id === 'overview') next.delete('tab');
    else next.set('tab', id);
    setSearchParams(next, { replace: true });
  }

  async function removeFavorite(tpl) {
    try {
      await api.post('/api/user/favorites/toggle', { templateId: tpl.id });
      setFavorites((prev) => prev.filter((t) => t.id !== tpl.id));
      toast('از علاقه‌مندی‌ها حذف شد.');
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  async function handleLogout() {
    await logout();
    toast('از حساب خود خارج شدید.');
    navigate('/');
  }

  if (!user) return <div className="spinner" />;

  const designOrders = orders.filter((o) => o.type === 'design');
  const purchases = orders.filter((o) => o.type === 'purchase');

  return (
    <div className="container">
      <div className="dash-layout">
        <aside className="side-nav">
          <div style={{ padding: '8px 12px 16px', borderBottom: '1px solid var(--line)', marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="avatar" style={{ width: 42, height: 42, fontSize: 18 }}>{user.name.trim().charAt(0)}</span>
              <span>
                <b style={{ display: 'block', lineHeight: 1.4 }}>{user.name}</b>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>{user.email}</span>
              </span>
            </div>
            {user.role === 'admin' && (
              <span className="badge" style={{ marginTop: 10 }}>مدیر سیستم 👑</span>
            )}
          </div>
          {TABS.map((t) => (
            <button key={t.id} type="button" className={activeTab === t.id ? 'active' : ''} onClick={() => switchTab(t.id)}>
              {t.label}
            </button>
          ))}
          {user.role === 'admin' && (
            <Link to="/admin">⚙️ پنل مدیریت</Link>
          )}
          <button type="button" onClick={handleLogout}>🚪 خروج از حساب</button>
        </aside>

        <main>
          {loadError && <div className="alert alert-error">{loadError}</div>}
          {loading ? (
            <div className="spinner" />
          ) : (
            <>
              {activeTab === 'overview' && (
                <>
                  <h1 style={{ marginTop: 0 }}>سلام {user.name} 👋</h1>
                  <p style={{ color: 'var(--muted)' }}>از اینجا می‌توانید سفارش‌های طراحی، خریدهای قالب و تنظیمات حساب‌تان را مدیریت کنید.</p>
                  <div className="stat-grid">
                    <div className="stat-card"><div className="n">{designOrders.length.toLocaleString('fa-IR')}</div><div className="l">سفارش طراحی سایت</div></div>
                    <div className="stat-card"><div className="n">{purchases.length.toLocaleString('fa-IR')}</div><div className="l">خرید قالب</div></div>
                    <div className="stat-card"><div className="n">{favorites.length.toLocaleString('fa-IR')}</div><div className="l">قالب علاقه‌مند</div></div>
                    <div className="stat-card"><div className="n">{orders.length.toLocaleString('fa-IR')}</div><div className="l">کل فعالیت‌ها</div></div>
                  </div>

                  <h2 style={{ marginTop: 34 }}>آخرین فعالیت‌ها</h2>
                  {orders.length === 0 ? (
                    <div className="card empty" style={{ padding: 40 }}>
                      <div className="big">🌱</div>
                      <h3>هنوز فعالیتی ندارید</h3>
                      <p>یک قالب آماده انتخاب کنید یا سفارش طراحی سایت اختصاصی ثبت کنید.</p>
                      <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
                        <Link to="/templates" className="btn btn-primary btn-sm">مشاهده قالب‌ها</Link>
                        <Link to="/request-design" className="btn btn-outline btn-sm">سفارش طراحی سایت</Link>
                      </div>
                    </div>
                  ) : (
                    orders.slice(0, 3).map((o) => (
                      <div key={o.id} className="order-card">
                        <OrderHead order={o} />
                        <p style={{ margin: 0, color: 'var(--muted)', fontSize: 14 }}>
                          {o.type === 'design'
                            ? `پکیج ${PACKAGE_FA[o.details?.packageId] || ''} ـ ${o.details?.businessType || ''}`
                            : o.items.map((i) => i.title).join('، ')}
                        </p>
                      </div>
                    ))
                  )}
                </>
              )}

              {activeTab === 'orders' && (
                <>
                  <h1 style={{ marginTop: 0 }}>سفارش‌های طراحی سایت 🎨</h1>
                  <p style={{ color: 'var(--muted)' }}>وضعیت درخواست‌های طراحی اختصاصی شما در این بخش نمایش داده می‌شود.</p>
                  {designOrders.length === 0 ? (
                    <EmptyState
                      icon="🎨"
                      title="هنوز سفارش طراحی ثبت نکرده‌اید"
                      text="با چند سؤال کوتاه، نیاز سایت‌تان را به ما بگویید تا بهترین پیشنهاد را دریافت کنید."
                      cta={<Link to="/request-design" className="btn btn-primary btn-sm">ثبت سفارش طراحی</Link>}
                    />
                  ) : (
                    designOrders.map((o) => (
                      <div key={o.id} className="order-card">
                        <OrderHead order={o} />
                        <div className="meta-grid">
                          <span>پکیج: <b>{PACKAGE_FA[o.details?.packageId] || o.details?.packageId}</b></span>
                          <span>نوع کسب‌وکار: <b>{o.details?.businessType}</b></span>
                          <span>تعداد صفحه: <b>{(o.details?.pagesCount || 0).toLocaleString('fa-IR')}</b></span>
                          <span>تاریخ ثبت: <b>{formatDate(o.createdAt)}</b></span>
                        </div>
                        {o.details?.description && (
                          <p style={{ marginBottom: 0, color: 'var(--muted)', fontSize: 14 }}>
                            <b style={{ color: 'var(--ink)' }}>توضیحات شما:</b> {o.details.description}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </>
              )}

              {activeTab === 'purchases' && (
                <>
                  <h1 style={{ marginTop: 0 }}>خریدهای من 📥</h1>
                  <p style={{ color: 'var(--muted)' }}>قالب‌های خریداری‌شده پس از پرداخت آماده دانلود هستند؛ لینک دانلود فقط برای شما فعال است.</p>
                  {purchases.length === 0 ? (
                    <EmptyState
                      icon="🧩"
                      title="هنوز قالبی نخریده‌اید"
                      text="قالب‌های آماده‌ی راست‌چین ما را ببینید؛ گزینه‌های رایگان هم داریم."
                      cta={<Link to="/templates" className="btn btn-primary btn-sm">رفتن به فروشگاه قالب</Link>}
                    />
                  ) : (
                    purchases.map((o) => (
                      <div key={o.id} className="order-card">
                        <OrderHead order={o} />
                        <div className="meta-grid" style={{ marginBottom: 14 }}>
                          <span>مبلغ کل: <b>{formatPrice(o.total)}</b></span>
                          <span>تاریخ خرید: <b>{formatDate(o.createdAt)}</b></span>
                        </div>
                        <div style={{ display: 'grid', gap: 10 }}>
                          {o.items.map((item) => (
                            <div
                              key={item.templateId}
                              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', background: '#faf8ff', border: '1px solid var(--line)', borderRadius: 12, padding: '10px 16px' }}
                            >
                              <span>
                                <b>{item.title}</b>
                                <span style={{ color: 'var(--muted)', fontSize: 13, marginInlineStart: 10, unicodeBidi: 'isolate' }}>{formatPrice(item.price)}</span>
                              </span>
                              {(o.status === 'paid' || o.status === 'delivered') ? (
                                <a
                                  href={`/api/user/downloads/${o.id}/${item.templateId}`}
                                  className="btn btn-primary btn-sm"
                                >
                                  ⬇ دانلود قالب
                                </a>
                              ) : o.status === 'cancelled' ? (
                                <span className="badge badge-red">لغو شده</span>
                              ) : (
                                <span className="badge badge-amber">در انتظار پرداخت</span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </>
              )}

              {activeTab === 'favorites' && (
                <>
                  <h1 style={{ marginTop: 0 }}>قالب‌های علاقه‌مند ♥</h1>
                  <p style={{ color: 'var(--muted)' }}>قالب‌هایی که با قلب مشخص کرده‌اید برای خرید بعدی اینجا ذخیره می‌شوند.</p>
                  {favorites.length === 0 ? (
                    <EmptyState
                      icon="♡"
                      title="علاقه‌مندی‌ای ندارید"
                      text="روی قلب کنار هر قالب کلیک کنید تا اینجا ذخیره شود."
                      cta={<Link to="/templates" className="btn btn-primary btn-sm">مرور قالب‌ها</Link>}
                    />
                  ) : (
                    <div className="grid grid-3">
                      {favorites.map((t) => (
                        <TemplateCard key={t.id} template={t} isFavorite onToggleFavorite={removeFavorite} />
                      ))}
                    </div>
                  )}
                </>
              )}

              {activeTab === 'security' && <SecurityTab user={user} onLoggedOut={handleLogout} />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

function OrderHead({ order }) {
  return (
    <div className="order-head">
      <span style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <b>{order.type === 'design' ? '🎨 سفارش طراحی سایت' : '🧩 خرید قالب'}</b>
        {statusBadge(order.status)}
      </span>
      <span className="mono badge badge-gray" style={{ direction: 'ltr' }}>{order.trackingCode}</span>
    </div>
  );
}

function EmptyState({ icon, title, text, cta }) {
  return (
    <div className="card empty" style={{ padding: 44 }}>
      <div className="big">{icon}</div>
      <h3>{title}</h3>
      <p>{text}</p>
      {cta}
    </div>
  );
}

function SecurityTab({ user, onLoggedOut }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleChange(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const data = await api.post('/api/auth/change-password', { currentPassword, newPassword });
      setSuccess(data.message);
      setCurrentPassword('');
      setNewPassword('');
      toast('رمز عبور با موفقیت تغییر کرد 🔒');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <h1 style={{ marginTop: 0 }}>امنیت حساب 🔒</h1>
      <div className="card" style={{ marginBottom: 20 }}>
        <h3 style={{ marginTop: 0 }}>اطلاعات حساب</h3>
        <div className="meta-grid">
          <span>نام: <b>{user.name}</b></span>
          <span>ایمیل: <b>{user.email}</b></span>
          <span>نقش: <b>{user.role === 'admin' ? 'مدیر سیستم' : 'کاربر عادی'}</b></span>
          <span>تاریخ عضویت: <b>{formatDate(user.createdAt)}</b></span>
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>تغییر رمز عبور</h3>
        <p className="hint" style={{ marginBottom: 16 }}>
          رمز جدید باید دست‌کم ۱۰ حرف داشته باشد و ترکیبی از حروف بزرگ و کوچک، عدد و نشانه باشد.
          بعد از تغییر رمز، اگر در دستگاه دیگری هم وارد حساب شده باشید، باید دوباره وارد شوید.
        </p>
        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}
        <form onSubmit={handleChange} style={{ maxWidth: 460 }}>
          <div className="field">
            <label htmlFor="currentPassword">رمز عبور فعلی</label>
            <PasswordInput id="currentPassword" name="currentPassword" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="newPassword">رمز عبور جدید</label>
            <PasswordInput id="newPassword" name="newPassword" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" />
          </div>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'در حال ذخیره…' : 'تغییر رمز عبور'}
          </button>
        </form>
      </div>

      <div className="card" style={{ marginTop: 20, borderColor: '#fecaca' }}>
        <h3 style={{ marginTop: 0, color: 'var(--danger)' }}>خروج از حساب</h3>
        <p className="hint" style={{ marginBottom: 14 }}>
          اگر با گوشی یا کامپیوتر شخص دیگری وارد حساب شده‌اید، بعد از تمام شدن کارتان حتماً از حساب خارج شوید تا کس دیگری به حساب شما دسترسی نداشته باشد.
        </p>
        <button type="button" className="btn btn-danger" onClick={onLoggedOut}>🚪 خروج از حساب</button>
      </div>
    </>
  );
}
