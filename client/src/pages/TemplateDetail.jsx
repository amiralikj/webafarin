import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth, useCart } from '../context/AppContext';
import TemplateCard from '../components/TemplateCard';
import { formatDate, formatPrice, toast } from '../utils';

export default function TemplateDetail() {
  const { id } = useParams();
  const [template, setTemplate] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [owned, setOwned] = useState(false);
  const { user } = useAuth();
  const cart = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError('');
      setOwned(false);
      try {
        const data = await api.get(`/api/templates/${id}`);
        if (cancelled) return;
        setTemplate(data.template);
        const list = await api.get(
          `/api/templates?category=${encodeURIComponent(data.template.category)}&sort=popular`,
        );
        if (!cancelled) setRelated(list.templates.filter((t) => t.id !== data.template.id).slice(0, 3));
      } catch (e) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  useEffect(() => {
    if (!user || !template) return;
    let cancelled = false;
    api
      .get('/api/user/orders')
      .then((d) => {
        if (cancelled) return;
        const has = d.orders.some(
          (o) =>
            o.type === 'purchase' &&
            (o.status === 'paid' || o.status === 'delivered') &&
            o.items.some((i) => i.templateId === template.id),
        );
        setOwned(has);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user, template]);

  if (loading) return <div className="spinner" />;

  if (error || !template) {
    return (
      <div className="container">
        <div className="empty card" style={{ margin: '60px 0' }}>
          <div className="big">😕</div>
          <h2>قالب یافت نشد</h2>
          <p>{error || 'این قالب وجود ندارد یا منتشر نشده است.'}</p>
          <Link to="/templates" className="btn btn-primary">بازگشت به فروشگاه قالب</Link>
        </div>
      </div>
    );
  }

  const discount =
    template.oldPrice && template.oldPrice > template.price && template.price > 0
      ? Math.round((1 - template.price / template.oldPrice) * 100)
      : 0;
  const inCart = cart.has(template.id);

  function handleAdd() {
    cart.add(template);
    toast(`«${template.title}» به سبد خرید اضافه شد.`);
  }

  function handleBuyNow() {
    cart.add(template);
    navigate('/cart');
  }

  return (
    <div className="container" style={{ padding: '44px 20px 80px' }}>
      <p style={{ fontSize: 13, color: 'var(--muted)' }}>
        <Link to="/templates">قالب‌ها</Link> ← {template.category} ← <span style={{ color: 'var(--ink)', fontWeight: 700 }}>{template.title}</span>
      </p>

      <div className="detail-grid">
        <div>
          <div className="detail-img">
            <img src={template.imageUrl} alt={template.title} />
          </div>
          <div className="card" style={{ marginTop: 26 }}>
            <h2>درباره این قالب</h2>
            <p style={{ color: 'var(--muted)' }}>{template.description}</p>
            <h3 style={{ marginTop: 26 }}>امکانات قالب</h3>
            <ul className="feature-list">
              {template.features.map((f) => <li key={f}>{f}</li>)}
            </ul>
            <div className="meta-grid" style={{ marginTop: 20 }}>
              <span>دسته‌بندی: <b>{template.category}</b></span>
              <span>تعداد فروش: <b>{(template.sales || 0).toLocaleString('fa-IR')}</b></span>
              <span>تاریخ انتشار: <b>{formatDate(template.createdAt)}</b></span>
              <span>جهت: <b>راست‌چین (RTL)</b></span>
              <span>واکنش‌گرا: <b>موبایل، تبلت، دسکتاپ</b></span>
              <span>پشتیبانی: <b>۶ ماه</b></span>
            </div>
          </div>
        </div>

        <aside className="card buy-box">
          <span className="badge">{template.category}</span>
          {template.price === 0 && <span className="badge badge-free" style={{ marginInlineStart: 8 }}>رایگان 🎁</span>}
          {discount > 0 && <span className="badge badge-red" style={{ marginInlineStart: 8 }}>{discount.toLocaleString('fa-IR')}٪ تخفیف</span>}
          <h1 style={{ fontSize: 26, margin: '14px 0 6px' }}>{template.title}</h1>
          <p style={{ color: 'var(--muted)', margin: 0 }}>{template.shortDesc}</p>

          <div className="big-price">
            {template.oldPrice && template.price > 0 && (
              <span style={{ color: 'var(--muted)', fontSize: 17, textDecoration: 'line-through', fontWeight: 400, marginInlineEnd: 10, unicodeBidi: 'isolate' }}>
                {template.oldPrice.toLocaleString('fa-IR')}
              </span>
            )}
            {formatPrice(template.price)}
          </div>
          <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 0 }}>
            پرداخت امن • تحویل آنی پس از خرید در پنل کاربری
          </p>

          {owned ? (
            <Link to="/dashboard?tab=purchases" className="btn btn-primary btn-block" style={{ marginTop: 14 }}>
              ✓ شما این قالب را خریده‌اید — دانلود از پنل
            </Link>
          ) : inCart ? (
            <Link to="/cart" className="btn btn-primary btn-block" style={{ marginTop: 14 }}>
              مشاهده سبد خرید ({cart.count.toLocaleString('fa-IR')})
            </Link>
          ) : (
            <div style={{ display: 'grid', gap: 10, marginTop: 14 }}>
              <button type="button" className="btn btn-primary btn-block" onClick={handleBuyNow}>
                خرید سریع ⚡
              </button>
              <button type="button" className="btn btn-outline btn-block" onClick={handleAdd}>
                افزودن به سبد خرید
              </button>
            </div>
          )}

          {template.demoUrl && (
            <a
              href={template.demoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-ghost btn-block"
              style={{ marginTop: 10 }}
            >
              مشاهده دموی زنده ↗
            </a>
          )}

          <ul className="feature-list" style={{ marginTop: 22, fontSize: 14 }}>
            <li>تحویل آنی فایل پس از پرداخت</li>
            <li>۶ ماه پشتیبانی و آموزش نصب</li>
            <li>مستندات فارسی راه‌اندازی</li>
            <li>لایسنس استفاده روی یک دامنه</li>
          </ul>

          <Link to="/request-design" style={{ fontSize: 14 }}>
            این قالب را می‌خواهید اما با تغییرات اختصاصی؟ سفارش طراحی ثبت کنید ←
          </Link>
        </aside>
      </div>

      {related.length > 0 && (
        <section style={{ marginTop: 60 }}>
          <h2 style={{ marginBottom: 24 }}>قالب‌های مرتبط</h2>
          <div className="grid grid-3">
            {related.map((t) => <TemplateCard key={t.id} template={t} />)}
          </div>
        </section>
      )}
    </div>
  );
}
