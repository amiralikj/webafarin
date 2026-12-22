import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AppContext';
import { toast } from '../utils';

const FEATURE_OPTIONS = [
  'صفحه اصلی',
  'فروشگاه / سبد خرید',
  'درگاه پرداخت',
  'پنل مدیریت',
  'حساب کاربری مشتریان',
  'وبلاگ',
  'چت آنلاین',
  'رزرو آنلاین',
  'چندزبانه',
  'سئوی پیشرفته',
];

const PACKAGE_OPTIONS = [
  { value: 'basic', label: 'پایه — از ۱۲ میلیون تومان (تا ۵ صفحه)' },
  { value: 'pro', label: 'حرفه‌ای — از ۲۸ میلیون تومان (تا ۱۵ صفحه)' },
  { value: 'enterprise', label: 'اختصاصی سازمانی — صفحات نامحدود' },
  { value: 'custom', label: 'هنوز مطمئن نیستم / نیاز به مشاوره دارم' },
];

const BUDGET_OPTIONS = [
  { value: 'under20', label: 'کمتر از ۲۰ میلیون تومان' },
  { value: '20to50', label: '۲۰ تا ۵۰ میلیون تومان' },
  { value: '50to100', label: '۵۰ تا ۱۰۰ میلیون تومان' },
  { value: 'over100', label: 'بیش از ۱۰۰ میلیون تومان' },
  { value: 'discuss', label: 'بعد از مشاوره مشخص شود' },
];

const DEADLINE_OPTIONS = [
  { value: 'flexible', label: 'انعطاف‌پذیر (کیفیت مهم‌تر از سرعت است)' },
  { value: 'normal', label: 'عادی (۲ تا ۴ هفته)' },
  { value: 'urgent', label: 'فوری (کمتر از یک هفته)' },
];

export default function RequestDesign() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const initialPackage = searchParams.get('package');
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    packageId: ['basic', 'pro', 'enterprise', 'custom'].includes(initialPackage) ? initialPackage : 'pro',
    businessType: '',
    budget: 'discuss',
    description: '',
    pagesCount: 5,
    features: [],
    deadline: 'normal',
    preferredStyle: '',
    websiteUrl: '', // honeypot — must stay empty
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (user) {
      setForm((f) => ({ ...f, name: f.name || user.name, email: f.email || user.email }));
    }
  }, [user]);

  function set(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function toggleFeature(feature) {
    setForm((f) => ({
      ...f,
      features: f.features.includes(feature)
        ? f.features.filter((x) => x !== feature)
        : [...f.features, feature],
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (form.description.trim().length < 20) {
      setError('توضیحات پروژه باید حداقل ۲۰ کاراکتر باشد تا بتوانیم دقیق‌تر راهنمایی‌تان کنیم.');
      return;
    }
    setSubmitting(true);
    try {
      const data = await api.post('/api/orders/design', {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        packageId: form.packageId,
        businessType: form.businessType.trim(),
        budget: form.budget,
        description: form.description.trim(),
        pagesCount: Number(form.pagesCount),
        features: form.features,
        deadline: form.deadline,
        preferredStyle: form.preferredStyle.trim(),
        websiteUrl: form.websiteUrl,
      });
      setResult(data);
      toast('درخواست طراحی سایت شما ثبت شد 🎉');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    return (
      <div className="container narrow" style={{ padding: '56px 20px 80px' }}>
        <div className="form-card" style={{ textAlign: 'center' }}>
          <div className="success-icon">✓</div>
          <h1 style={{ margin: '0 0 8px' }}>درخواست شما ثبت شد!</h1>
          <p style={{ color: 'var(--muted)' }}>{result.message}</p>
          <p style={{ margin: '18px 0 4px', fontWeight: 700 }}>کد پیگیری سفارش شما:</p>
          <div className="tracking-code">{result.trackingCode}</div>
          <p className="hint" style={{ marginBottom: 24 }}>
            این کد را نگه دارید. کارشناسان ما ظرف یک روز کاری برای هماهنگی مشاوره تماس می‌گیرند.
            {user ? ' وضعیت سفارش را هر زمان از پنل کاربری ببینید.' : ' اگر حساب کاربری بسازید، می‌توانید سفارش‌ها و خریدهایتان را در پنل مدیریت کنید.'}
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            {user ? (
              <Link to="/dashboard?tab=orders" className="btn btn-primary">مشاهده در پنل کاربری</Link>
            ) : (
              <Link to="/signup" className="btn btn-primary">ساخت حساب کاربری</Link>
            )}
            <Link to="/" className="btn btn-outline">بازگشت به خانه</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container" style={{ padding: '46px 20px 80px', maxWidth: 920 }}>
      <div className="page-head">
        <h1>سفارش طراحی سایت اختصاصی 🎨</h1>
        <p>
          فرم زیر را کامل کنید تا کارشناسان ما نیازتان را دقیق بررسی کنند و بهترین پیشنهاد را ارائه دهند.
          ثبت درخواست کاملاً رایگان است و تعهدی برای شما ایجاد نمی‌کند.
        </p>
      </div>

      <div className="form-card">
        {error && <div className="alert alert-error">{error}</div>}
        {!user && (
          <div className="alert alert-info">
            💡 اگر ابتدا <Link to="/signup">حساب کاربری بسازید</Link>، سفارش شما مستقیم به پنلتان وصل می‌شود
            و وضعیت پیشرفت پروژه را لحظه‌ای می‌بینید. (ثبت سفارش بدون حساب هم ممکن است.)
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="grid grid-2" style={{ gap: 18 }}>
            <div className="field">
              <label htmlFor="name">نام و نام خانوادگی *</label>
              <input id="name" className="input" value={form.name} onChange={(e) => set('name', e.target.value)} required placeholder="نام شما" />
            </div>
            <div className="field">
              <label htmlFor="phone">شماره موبایل *</label>
              <input
                id="phone"
                className="input"
                value={form.phone}
                onChange={(e) => set('phone', e.target.value)}
                placeholder="09123456789"
                dir="ltr"
                style={{ textAlign: 'left' }}
                inputMode="tel"
                required
              />
              <p className="hint">برای تماس کارشناسان و هماهنگی مشاوره</p>
            </div>
          </div>

          <div className="field">
            <label htmlFor="email">ایمیل *</label>
            <input
              id="email"
              type="email"
              className="input"
              value={form.email}
              onChange={(e) => set('email', e.target.value)}
              placeholder="example@mail.com"
              dir="ltr"
              style={{ textAlign: 'left' }}
              required
            />
          </div>

          <div className="grid grid-2" style={{ gap: 18 }}>
            <div className="field">
              <label htmlFor="packageId">پکیج موردنظر *</label>
              <select id="packageId" className="input" value={form.packageId} onChange={(e) => set('packageId', e.target.value)}>
                {PACKAGE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="budget">بودجه تقریبی</label>
              <select id="budget" className="input" value={form.budget} onChange={(e) => set('budget', e.target.value)}>
                {BUDGET_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-2" style={{ gap: 18 }}>
            <div className="field">
              <label htmlFor="businessType">نوع کسب‌وکار شما *</label>
              <input
                id="businessType"
                className="input"
                value={form.businessType}
                onChange={(e) => set('businessType', e.target.value)}
                placeholder="مثلاً فروشگاه پوشاک، کلینیک، رستوران…"
                list="biz-types"
                required
              />
              <datalist id="biz-types">
                {['فروشگاه اینترنتی', 'شرکت / استارتاپ', 'رستوران و کافی‌شاپ', 'پزشکی و کلینیک', 'آموزشی', 'املاک', 'شخصی / پورتفولیو', 'خبری و مجله'].map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </div>
            <div className="field">
              <label htmlFor="pagesCount">تعداد صفحات تقریبی</label>
              <input
                id="pagesCount"
                type="number"
                min="1"
                max="100"
                className="input"
                value={form.pagesCount}
                onChange={(e) => set('pagesCount', e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <span style={{ display: 'block', fontWeight: 700, fontSize: 14, marginBottom: 9 }}>امکانات موردنیاز</span>
            <div className="checkbox-grid">
              {FEATURE_OPTIONS.map((f) => (
                <label key={f}>
                  <input type="checkbox" checked={form.features.includes(f)} onChange={() => toggleFeature(f)} />
                  {f}
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-2" style={{ gap: 18 }}>
            <div className="field">
              <label htmlFor="deadline">مهلت تحویل</label>
              <select id="deadline" className="input" value={form.deadline} onChange={(e) => set('deadline', e.target.value)}>
                {DEADLINE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="preferredStyle">سبک و رنگ موردعلاقه</label>
              <input
                id="preferredStyle"
                className="input"
                value={form.preferredStyle}
                onChange={(e) => set('preferredStyle', e.target.value)}
                placeholder="مثلاً مدرن و تیره، مینیمال، رنگی و پرانرژی…"
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="description">پروژه‌تان را توضیح دهید *</label>
            <textarea
              id="description"
              className="input"
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              placeholder="کسب‌وکارتان چیست؟ سایت چه کاری باید انجام دهد؟ چه صفحات و امکاناتی نیاز دارید؟ مثال یا سایت مشابه‌ای سراغ دارید؟"
              required
            />
            <p className="hint">{form.description.trim().length.toLocaleString('fa-IR')} کاراکتر — حداقل ۲۰ کاراکتر</p>
          </div>

          {/* Honeypot anti-spam trap: real users never see/fill this field. */}
          <div className="hp-field" aria-hidden="true">
            <label>
              وب‌سایت
              <input
                type="text"
                name="websiteUrl"
                value={form.websiteUrl}
                onChange={(e) => set('websiteUrl', e.target.value)}
                tabIndex={-1}
                autoComplete="off"
              />
            </label>
          </div>

          <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={submitting}>
            {submitting ? 'در حال ثبت درخواست…' : 'ثبت درخواست طراحی سایت 🚀'}
          </button>
          <p className="hint" style={{ textAlign: 'center' }}>
            اطلاعات شما فقط برای پاسخ به همین درخواست استفاده می‌شود و با شخص ثالث به اشتراک گذاشته نمی‌شود.
          </p>
        </form>
      </div>
    </div>
  );
}
