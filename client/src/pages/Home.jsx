import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AppContext';
import TemplateCard from '../components/TemplateCard';
import { formatPrice, toast } from '../utils';

const CATEGORY_CARDS = [
  { name: 'فروشگاهی', icon: '🛍️', desc: 'سبد خرید، درگاه پرداخت و مدیریت محصول' },
  { name: 'شرکتی', icon: '🏢', desc: 'معرفی خدمات، تیم و نمونه‌کارها' },
  { name: 'رستوران', icon: '🍽️', desc: 'منوی دیجیتال و رزرو آنلاین میز' },
  { name: 'پزشکی', icon: '🩺', desc: 'نوبت‌دهی آنلاین کلینیک و پزشکان' },
  { name: 'آموزشی', icon: '🎓', desc: 'فروش دوره و پنل دانشجو' },
  { name: 'شخصی', icon: '🎨', desc: 'پورتفولیو و رزومه آنلاین' },
  { name: 'املاک', icon: '🏠', desc: 'جست‌وجوی ملک و مشاور آنلاین' },
  { name: 'خبری', icon: '📰', desc: 'مجله و وب‌سایت خبری پرترافیک' },
];

const FEATURES = [
  {
    icon: '🔒',
    title: 'امنیت در اولویت',
    desc: 'رمزهای عبور با bcrypt هش می‌شوند، نشست‌ها HttpOnly هستند و سرور در برابر حملات رایج (CSRF، Brute-Force و تزریق) محافظت شده است.',
  },
  {
    icon: '⚡',
    title: 'سرعت بالا و سئو',
    desc: 'بهینه‌سازی کامل سرعت بارگذاری و ساختار سئوی استاندارد تا در نتایج گوگل بدرخشید و کاربر منتظر نماند.',
  },
  {
    icon: '📱',
    title: 'کاملاً واکنش‌گرا',
    desc: 'تجربه‌ای بی‌نقص روی موبایل، تبلت و دسکتاپ؛ قالب‌های راست‌چین فارسی با فونت وزیرمتن.',
  },
  {
    icon: '🎨',
    title: 'طراحی اختصاصی',
    desc: 'از قالب آماده تا طراحی کاملاً سفارشی بر اساس هویت بصری برند شما؛ بدون قالب‌های تکراری.',
  },
  {
    icon: '💬',
    title: 'پشتیبانی واقعی',
    desc: 'پاسخ‌گویی سریع در فرم سفارش و پنل کاربری، همراه با آموزش استفاده و تحویل مستندات.',
  },
  {
    icon: '🔧',
    title: 'قابل توسعه',
    desc: 'معماری ماژولار فرانت‌اند و بک‌اند؛ هر زمان قابلیت جدیدی خواستید بدون بازنویسی اضافه می‌شود.',
  },
];

const PACKAGES = [
  {
    id: 'basic',
    name: 'پایه',
    price: 'از ۱۲ میلیون تومان',
    desc: 'برای کسب‌وکارهای کوچک و شروع سریع',
    features: ['تا ۵ صفحه', 'طراحی واکنش‌گرا', 'فرم تماس', 'سئوی پایه', 'پشتیبانی ۱ ماهه'],
  },
  {
    id: 'pro',
    name: 'حرفه‌ای',
    price: 'از ۲۸ میلیون تومان',
    desc: 'مناسب فروشگاه‌ها و کسب‌وکارهای در حال رشد',
    features: ['تا ۱۵ صفحه', 'فروشگاه یا رزرو آنلاین', 'پنل مدیریت', 'سئوی پیشرفته', 'پشتیبانی ۳ ماهه'],
    featured: true,
  },
  {
    id: 'enterprise',
    name: 'اختصاصی سازمانی',
    price: 'تماس بگیرید',
    desc: 'پلتفرم‌های بزرگ با نیازهای خاص',
    features: ['صفحات نامحدود', 'امکانات کاملاً اختصاصی', 'یکپارچه‌سازی با سیستم‌ها', 'امنیت و تست نفوذ', 'پشتیبانی ۱۲ ماهه SLA'],
  },
];

const FAQS = [
  {
    q: 'تحویل سایت چقدر طول می‌کشد؟',
    a: 'بسته به پکیج، بین ۱ تا ۴ هفته. پس از ثبت درخواست، کارشناسان ما ظرف یک روز کاری با شما تماس می‌گیرند و جدول زمانی دقیق را اعلام می‌کنند.',
  },
  {
    q: 'قالب‌های آماده را چطور دریافت می‌کنم؟',
    a: 'پس از پرداخت سفارش، لینک دانلود قالب بلافاصله در پنل کاربری شما فعال می‌شود. سفارش‌های رایگان بدون پرداخت به‌صورت خودکار فعال می‌شوند.',
  },
  {
    q: 'آیا می‌توانم قالب آماده را شخصی‌سازی کنم؟',
    a: 'بله؛ می‌توانید در فرم سفارش طراحی سایت، نوع کسب‌وکار و تغییرات مدنظرتان را بنویسید تا تیم ما قالب را دقیقاً بر اساس نیازتان تنظیم و تحویل دهد.',
  },
  {
    q: 'امنیت سایت و اطلاعات من چطور تضمین می‌شود؟',
    a: 'رمزهای عبور هرگز به‌صورت متن ساده ذخیره نمی‌شوند و با bcrypt هش می‌شوند. ورود با محدودیت تلاش، کوکی امن HttpOnly، محافظت در برابر CSRF و اعتبارسنجی سمت سرور از خطوط دفاعی ماست.',
  },
  {
    q: 'پشتیبانی بعد از تحویل چطور است؟',
    a: 'همه پکیج‌ها شامل دوره پشتیبانی هستند؛ در این مدت رفع اشکال و آموزش استفاده رایگان است و پس از آن می‌توانید قرارداد پشتیبانی تمدید کنید.',
  },
];

const TESTIMONIALS = [
  {
    text: 'فروشگاه اینترنتی‌مان را با قالب فروشگاهی راه انداختیم؛ سرعت سایت فوق‌العاده است و پشتیبانی در کمتر از یک ساعت پاسخ می‌دهد.',
    name: 'سارا محمدی',
    role: 'مدیر فروشگاه پوشاک',
  },
  {
    text: 'سیستم نوبت‌دهی کلینیک دقیقاً همان چیزی بود که می‌خواستیم. مراجعات منظم‌تر شده و تماس‌های تلفنی نوبت‌گیری به صفر رسیده است.',
    name: 'دکتر امین رضایی',
    role: 'مدیر کلینیک درمانی',
  },
  {
    text: 'از فرم سفارش تا تحویل نهایی، همه‌چیز شفاف بود. کد.tracking سفارش را در پنل می‌دیدم و همیشه می‌دانستم پروژه در چه مرحله‌ای است.',
    name: 'کیان کریمی',
    role: 'بنیان‌گذار استارتاپ آموزشی',
  },
];

export default function Home() {
  const [templates, setTemplates] = useState([]);
  const [favIds, setFavIds] = useState(new Set());
  const [openFaq, setOpenFaq] = useState(0);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api.get('/api/templates?sort=popular');
        if (!cancelled) setTemplates(data.templates.slice(0, 6));
      } catch {
        if (!cancelled) setTemplates([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!user) {
      setFavIds(new Set());
      return;
    }
    let cancelled = false;
    api
      .get('/api/user/favorites')
      .then((d) => { if (!cancelled) setFavIds(new Set(d.templates.map((t) => t.id))); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user]);

  async function toggleFavorite(tpl) {
    if (!user) {
      toast('برای افزودن به علاقه‌مندی ابتدا وارد شوید.', 'error');
      navigate(`/login?next=${encodeURIComponent('/')}`);
      return;
    }
    try {
      const data = await api.post('/api/user/favorites/toggle', { templateId: tpl.id });
      setFavIds((prev) => {
        const next = new Set(prev);
        if (data.isFavorite) next.add(tpl.id);
        else next.delete(tpl.id);
        return next;
      });
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  return (
    <>
      {/* Hero */}
      <section className="hero">
        <div className="container">
          <span className="badge" style={{ background: 'rgba(255,255,255,0.14)', color: '#ffd9ec' }}>
            ✨ طراحی سایت اختصاصی + قالب‌های آماده
          </span>
          <h1 style={{ marginTop: 22 }}>
            کسب‌وکار خود را با یک
            <br />
            <span className="grad-text">وب‌سایت حرفه‌ای</span> به سطح بعدی ببرید
          </h1>
          <p>
            چه به یک سایت اختصاصی نیاز داشته باشید و چه بخواهید سریع با یک قالب آماده شروع کنید،
            ما امن، سریع و با پشتیبانی واقعی کنارتان هستیم.
          </p>
          <div className="hero-cta">
            <Link to="/templates" className="btn btn-primary btn-lg">مشاهده قالب‌ها 🧩</Link>
            <Link to="/request-design" className="btn btn-ghost btn-lg">ثبت سفارش طراحی سایت ←</Link>
          </div>
          <div className="hero-stats">
            <div className="stat"><div className="num">+۱۲۰۰</div><div className="lbl">سایت تحویل‌شده</div></div>
            <div className="stat"><div className="num">۹۸٪</div><div className="lbl">رضایت مشتریان</div></div>
            <div className="stat"><div className="num">۷ روز</div><div className="lbl">تحویل سریع قالب</div></div>
            <div className="stat"><div className="num">۲۴/۷</div><div className="lbl">پشتیبانی آنلاین</div></div>
          </div>
          <div className="security-strip">
            <span>🔒 رمزنگاری امن اطلاعات</span>
            <span>🛡️ محافظت در برابر هک</span>
            <span>⚡ سرور بهینه و سریع</span>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="section">
        <div className="container">
          <h2 className="section-title">برای چه کسب‌وکاری سایت می‌سازی؟</h2>
          <p className="section-sub">دسته موردنظرتان را انتخاب کنید؛ قالب‌های آماده آن حوزه را ببینید یا مستقیم سفارش طراحی اختصاصی ثبت کنید.</p>
          <div className="grid grid-4">
            {CATEGORY_CARDS.map((c) => (
              <Link
                key={c.name}
                to={`/templates?category=${encodeURIComponent(c.name)}`}
                className="card"
                style={{ color: 'var(--ink)' }}
              >
                <div className="feature-icon">{c.icon}</div>
                <h3 style={{ margin: '0 0 6px' }}>{c.name}</h3>
                <p style={{ color: 'var(--muted)', margin: 0, fontSize: 14 }}>{c.desc}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Featured templates */}
      <section className="section" style={{ background: '#fff', borderBlock: '1px solid var(--line)' }}>
        <div className="container">
          <h2 className="section-title">پرفروش‌ترین قالب‌ها</h2>
          <p className="section-sub">قالب‌های آماده‌ی راست‌چین و فارسی؛ پیش‌نمایش و جزئیات هر قالب را ببینید، به سبد اضافه کنید و بعد از پرداخت دانلود کنید.</p>
          {loading ? (
            <div className="spinner" />
          ) : templates.length === 0 ? (
            <div className="empty">
              <div className="big">🧩</div>
              <p>در حال حاضر قالبی برای نمایش وجود ندارد.</p>
            </div>
          ) : (
            <div className="grid grid-3">
              {templates.map((t) => (
                <TemplateCard key={t.id} template={t} isFavorite={favIds.has(t.id)} onToggleFavorite={toggleFavorite} />
              ))}
            </div>
          )}
          <div style={{ textAlign: 'center', marginTop: 36 }}>
            <Link to="/templates" className="btn btn-outline btn-lg">مشاهده همه قالب‌ها ←</Link>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="section">
        <div className="container">
          <h2 className="section-title">چرا وب‌آفرین؟</h2>
          <p className="section-sub">ترکیبی از طراحی زیبا، امنیت جدی و سرعت واقعی؛ دقیقاً همان سه چیزی که یک سایت موفق به آن نیاز دارد.</p>
          <div className="grid grid-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="card">
                <div className="feature-icon">{f.icon}</div>
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Process */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <h2 className="section-title">مسیر سفارش طراحی سایت در ۴ قدم</h2>
          <p className="section-sub">شفاف و بدون پیچیدگی؛ در هر مرحله از طریق پنل کاربری از وضعیت پروژه باخبر می‌شوید.</p>
          <div className="grid grid-4 steps">
            <div className="card step-card"><div className="step-num">۱</div><h3>ثبت درخواست</h3><p>فرم سفارش را با نیازتان پر کنید و کد پیگیری بگیرید.</p></div>
            <div className="card step-card"><div className="step-num">۲</div><h3>مشاوره و برآورد</h3><p>کارشناسان ما تماس می‌گیرند و قیمت و زمان دقیق را اعلام می‌کنند.</p></div>
            <div className="card step-card"><div className="step-num">۳</div><h3>طراحی و توسعه</h3><p>پیش‌نمایش طرح را می‌بینید و تا تحویل نهایی بازخورد می‌دهید.</p></div>
            <div className="card step-card"><div className="step-num">۴</div><h3>تحویل و پشتیبانی</h3><p>سایت روی دامنه شما منتشر می‌شود و دوره پشتیبانی آغاز می‌گردد.</p></div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="section" style={{ background: '#fff', borderBlock: '1px solid var(--line)' }}>
        <div className="container">
          <h2 className="section-title">پکیج‌های طراحی سایت</h2>
          <p className="section-sub">هر پکیج قابل شخصی‌سازی است؛ برای قیمت دقیق، فرم سفارش را پر کنید تا کارشناسان ما برآورد نهایی را اعلام کنند.</p>
          <div className="grid grid-3" style={{ marginTop: 44 }}>
            {PACKAGES.map((p) => (
              <div key={p.id} className={`card price-card ${p.featured ? 'featured' : ''}`}>
                {p.featured && <span className="popular-tag">پیشنهاد وب‌آفرین ★</span>}
                <h3 style={{ marginTop: p.featured ? 12 : 0 }}>{p.name}</h3>
                <div className="amount">{p.price}</div>
                <p style={{ color: 'var(--muted)' }}>{p.desc}</p>
                <ul>
                  {p.features.map((f) => <li key={f}>{f}</li>)}
                </ul>
                <Link to={`/request-design?package=${p.id}`} className={`btn btn-block ${p.featured ? 'btn-primary' : 'btn-outline'}`}>
                  سفارش این پکیج
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="section">
        <div className="container">
          <h2 className="section-title">نظر مشتریان ما</h2>
          <p className="section-sub">تجربه واقعی کسب‌وکارهایی که مسیر آنلاین شدنشان را از وب‌آفرین شروع کردند.</p>
          <div className="grid grid-3">
            {TESTIMONIALS.map((t) => (
              <div key={t.name} className="card">
                <div className="testi-stars">★★★★★</div>
                <p style={{ margin: '12px 0 18px' }}>«{t.text}»</p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span className="avatar">{t.name.charAt(0)}</span>
                  <span>
                    <b style={{ display: 'block', lineHeight: 1.4 }}>{t.name}</b>
                    <span style={{ color: 'var(--muted)', fontSize: 13 }}>{t.role}</span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container" style={{ maxWidth: 820 }}>
          <h2 className="section-title">سؤالات پرتکرار</h2>
          <p className="section-sub">پاسخ سؤال‌های رایج مشتریان؛ اگر سؤال دیگری دارید در فرم سفارش بپرسید.</p>
          {FAQS.map((f, i) => (
            <div key={f.q} className="faq-item">
              <button type="button" className="faq-q" onClick={() => setOpenFaq(openFaq === i ? -1 : i)}>
                <span>{f.q}</span>
                <span>{openFaq === i ? '▴' : '▾'}</span>
              </button>
              {openFaq === i && <div className="faq-a">{f.a}</div>}
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section style={{ paddingBottom: 80 }}>
        <div className="container">
          <div className="cta-band">
            <h2>آماده‌اید آنلاین شوید؟ 🚀</h2>
            <p>همین امروز درخواستتان را ثبت کنید؛ کارشناسان ما ظرف یک روز کاری با شما تماس می‌گیرند.</p>
            <div style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link to="/request-design" className="btn btn-lg">شروع سفارش طراحی سایت</Link>
              <Link to="/templates" className="btn btn-lg" style={{ background: 'rgba(255,255,255,0.18)', color: '#fff', border: '1px solid rgba(255,255,255,0.5)' }}>
                یا یک قالب آماده انتخاب کنید
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
