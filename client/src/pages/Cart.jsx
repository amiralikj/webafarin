import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth, useCart } from '../context/AppContext';
import { formatPrice, toast } from '../utils';

export default function Cart() {
  const { items, remove, clear, total, count } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [placed, setPlaced] = useState(null);

  async function handleCheckout() {
    setError('');
    if (!user) {
      toast('برای نهایی کردن خرید ابتدا وارد شوید.', 'error');
      navigate('/login?next=%2Fcart');
      return;
    }
    setSubmitting(true);
    try {
      // Prices are recomputed on the server from the database —
      // the client only sends template IDs, never amounts.
      const data = await api.post('/api/orders/purchase', {
        templateIds: items.map((i) => i.id),
      });
      setPlaced(data.order);
      clear();
      toast(data.message);
    } catch (e) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (placed) {
    const isFree = placed.total === 0;
    return (
      <div className="container narrow" style={{ padding: '56px 20px 80px' }}>
        <div className="form-card" style={{ textAlign: 'center' }}>
          <div className="success-icon">✓</div>
          <h1 style={{ margin: '0 0 8px' }}>{isFree ? 'قالب رایگان فعال شد 🎉' : 'سفارش شما ثبت شد!'}</h1>
          <p style={{ color: 'var(--muted)' }}>
            {isFree
              ? 'دانلود قالب در پنل کاربری شما آماده است.'
              : 'سفارش در وضعیت «در انتظار پرداخت» قرار گرفت. پس از اتصال درگاه پرداخت، پرداخت آنلاین فعال می‌شود و دانلود بلافاصله بعد از پرداخت در پنل شما باز خواهد شد.'}
          </p>
          <p style={{ margin: '16px 0 4px', fontWeight: 700 }}>کد پیگیری:</p>
          <div className="tracking-code">{placed.trackingCode}</div>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/dashboard?tab=purchases" className="btn btn-primary">مشاهده خریدها و دانلود</Link>
            <Link to="/templates" className="btn btn-outline">ادامه خرید</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container" style={{ padding: '46px 20px 80px' }}>
      <div className="page-head">
        <h1>سبد خرید 🛒</h1>
        <p>
          {count > 0
            ? `${count.toLocaleString('fa-IR')} قالب در سبد شماست. مبلغ نهایی سمت سرور و بر اساس قیمت روز قالب‌ها محاسبه می‌شود.`
            : 'سبد خرید شما خالی است.'}
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {items.length === 0 ? (
        <div className="empty card">
          <div className="big">🛒</div>
          <h3>هنوز چیزی انتخاب نکرده‌اید</h3>
          <p>از بین قالب‌های آماده یک گزینه انتخاب کنید یا سفارش طراحی اختصاصی ثبت کنید.</p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/templates" className="btn btn-primary">مشاهده قالب‌ها</Link>
            <Link to="/request-design" className="btn btn-outline">سفارش طراحی اختصاصی</Link>
          </div>
        </div>
      ) : (
        <div className="cart-layout">
          <div style={{ display: 'grid', gap: 16 }}>
            {items.map((item) => (
              <div key={item.id} className="cart-item">
                <img src={item.imageUrl} alt={item.title} />
                <div style={{ flex: 1 }}>
                  <Link to={`/templates/${item.id}`} style={{ fontWeight: 800, color: 'var(--ink)', fontSize: 17 }}>
                    {item.title}
                  </Link>
                  <div style={{ color: 'var(--muted)', fontSize: 13 }}>{item.category}</div>
                  <div style={{ fontWeight: 900, marginTop: 4 }}>{formatPrice(item.price)}</div>
                </div>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => { remove(item.id); toast('از سبد حذف شد.'); }}
                >
                  حذف
                </button>
              </div>
            ))}
            <button type="button" className="btn btn-ghost btn-sm" style={{ justifySelf: 'start' }} onClick={clear}>
              خالی کردن سبد
            </button>
          </div>

          <aside className="card">
            <h3 style={{ marginTop: 0 }}>خلاصه سفارش</h3>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 0', borderBottom: '1px dashed var(--line)' }}>
              <span>تعداد قالب</span>
              <b>{count.toLocaleString('fa-IR')}</b>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', fontSize: 18 }}>
              <span>جمع کل</span>
              <b>{formatPrice(total)}</b>
            </div>
            {total === 0 ? (
              <div className="alert alert-success">🎁 سفارش شما کاملاً رایگان است و دانلود بلافاصله فعال می‌شود.</div>
            ) : (
              <div className="alert alert-info" style={{ fontSize: 13 }}>
                پرداخت آنلاین پس از اتصال درگاه پرداخت (مثل زرین‌پال/زیبال) فعال می‌شود؛
                در حال حاضر سفارش ثبت و برای تکمیل پرداخت پیگیری می‌شود.
              </div>
            )}
            <button type="submit" className="btn btn-primary btn-block btn-lg" onClick={handleCheckout} disabled={submitting}>
              {submitting ? 'در حال ثبت سفارش…' : user ? 'ثبت سفارش و ادامه خرید ←' : 'ورود و ثبت سفارش'}
            </button>
            <p className="hint" style={{ textAlign: 'center', marginTop: 12 }}>
              🔒 قیمت‌ها سمت سرور محاسبه می‌شوند و قابل دستکاری از مرورگر نیستند.
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}
