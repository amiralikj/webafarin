import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth, useCart } from '../context/AppContext';
import { toast } from '../utils';

export function Logo() {
  return (
    <Link to="/" className="logo">
      <span className="logo-mark" dir="ltr">&lt;/&gt;</span>
      <span>
        وب‌آفرین
        <span style={{ display: 'block', fontSize: 11, fontWeight: 500, color: 'var(--muted)', lineHeight: 1.2 }}>
          طراحی سایت و فروش قالب
        </span>
      </span>
    </Link>
  );
}

export function Header() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    function onDocClick(e) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  async function handleLogout() {
    setUserMenuOpen(false);
    await logout();
    toast('از حساب خود خارج شدید.');
    navigate('/');
  }

  const links = [
    { to: '/', label: 'خانه', end: true },
    { to: '/templates', label: 'قالب‌های آماده' },
    { to: '/request-design', label: 'سفارش طراحی سایت' },
  ];

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Logo />
        <nav className={`main-nav ${menuOpen ? 'open' : ''}`}>
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) => (isActive ? 'active' : '')}
            >
              {l.label}
            </NavLink>
          ))}
          {user?.role === 'admin' && (
            <NavLink to="/admin" onClick={() => setMenuOpen(false)} className={({ isActive }) => (isActive ? 'active' : '')}>
              پنل مدیریت
            </NavLink>
          )}
        </nav>

        <div className="header-actions">
          <Link to="/cart" className="icon-btn" aria-label="سبد خرید" title="سبد خرید">
            🛒
            {count > 0 && <span className="cart-badge">{count.toLocaleString('fa-IR')}</span>}
          </Link>

          {user ? (
            <div className="user-menu" ref={userMenuRef}>
              <button type="button" className="user-chip" onClick={() => setUserMenuOpen((v) => !v)}>
                <span className="avatar">{user.name.trim().charAt(0) || '؟'}</span>
                <span>{user.name}</span>
                <span aria-hidden="true">▾</span>
              </button>
              {userMenuOpen && (
                <div className="dropdown">
                  <Link to="/dashboard" onClick={() => setUserMenuOpen(false)}>👤 پنل کاربری</Link>
                  <Link to="/dashboard?tab=purchases" onClick={() => setUserMenuOpen(false)}>📥 خریدهای من</Link>
                  <Link to="/dashboard?tab=security" onClick={() => setUserMenuOpen(false)}>🔒 امنیت حساب</Link>
                  {user.role === 'admin' && (
                    <Link to="/admin" onClick={() => setUserMenuOpen(false)}>⚙️ پنل مدیریت</Link>
                  )}
                  <button type="button" onClick={handleLogout}>🚪 خروج از حساب</button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm">ورود</Link>
              <Link to="/signup" className="btn btn-primary btn-sm">ثبت‌نام</Link>
            </>
          )}

          <button
            type="button"
            className="icon-btn menu-toggle"
            aria-label="منو"
            onClick={() => setMenuOpen((v) => !v)}
          >
            ☰
          </button>
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  const year = new Date().toLocaleDateString('fa-IR', { year: 'numeric' });
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div className="logo footer-logo" style={{ marginBottom: 14 }}>
              <span className="logo-mark" dir="ltr">&lt;/&gt;</span>
              <span>وب‌آفرین</span>
            </div>
            <p style={{ fontSize: 14, margin: 0 }}>
              طراحی سایت اختصاصی و فروش قالب‌های آماده‌ی راست‌چین، سریع و امن؛
              همراه با پشتیبانی واقعی در تمام مسیر رشد کسب‌وکار شما.
            </p>
          </div>
          <div>
            <h4>خدمات</h4>
            <Link to="/request-design">سفارش طراحی سایت</Link>
            <Link to="/templates">خرید قالب آماده</Link>
            <Link to="/request-design?package=basic">پکیج پایه</Link>
            <Link to="/request-design?package=enterprise">پکیج سازمانی</Link>
          </div>
          <div>
            <h4>دسترسی سریع</h4>
            <Link to="/">خانه</Link>
            <Link to="/templates">فروشگاه قالب</Link>
            <Link to="/cart">سبد خرید</Link>
            <Link to="/dashboard">پنل کاربری</Link>
          </div>
          <div>
            <h4>امنیت و اعتماد</h4>
            <p style={{ fontSize: 14, margin: 0 }}>
              🔒 رمزهای عبور با الگوریتم bcrypt هش می‌شوند.
              <br />
              🛡️ نشست امن HttpOnly و محافظت CSRF و Rate-Limit.
              <br />
              💳 قیمت‌ها همیشه سمت سرور محاسبه می‌شوند.
            </p>
          </div>
        </div>
        <div className="footer-bottom">
          © {year} وب‌آفرین — تمامی حقوق محفوظ است.
        </div>
      </div>
    </footer>
  );
}

/* Toasts listen for `app-toast` events dispatched by utils.toast() */
export function Toasts() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    function onToast(e) {
      const id = Date.now() + Math.random();
      setItems((prev) => [...prev, { id, ...e.detail }]);
      setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 4200);
    }
    window.addEventListener('app-toast', onToast);
    return () => window.removeEventListener('app-toast', onToast);
  }, []);

  return (
    <div className="toasts" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast ${t.type === 'error' ? 'error' : ''}`}>
          {t.message}
        </div>
      ))}
    </div>
  );
}
