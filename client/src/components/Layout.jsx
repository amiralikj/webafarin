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
        <span className="logo-sub">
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
  const headerRef = useRef(null);
  const userMenuRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    function onDocClick(e) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
      if (headerRef.current && !headerRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    }
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        setUserMenuOpen(false);
        setMenuOpen(false);
      }
    }
    // pointerdown لمس گوشی را هم مطمئن پوشش می‌دهد (mousedown در iOS همیشه اجرا نمی‌شود).
    document.addEventListener('pointerdown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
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
    <header className="site-header" ref={headerRef}>
      <div className="container header-inner">
        <Logo />
        <nav id="main-nav" className={`main-nav ${menuOpen ? 'open' : ''}`}>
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
          {/* در گوشی‌های باریک، ورود و ثبت‌نام به‌جای نوار بالا اینجا دیده می‌شوند. */}
          {!user && (
            <div className="nav-auth">
              <Link to="/login" className="btn btn-ghost" onClick={() => setMenuOpen(false)}>ورود</Link>
              <Link to="/signup" className="btn btn-primary" onClick={() => setMenuOpen(false)}>ثبت‌نام</Link>
            </div>
          )}
        </nav>

        <div className="header-actions">
          <Link to="/cart" className="icon-btn" aria-label="سبد خرید" title="سبد خرید" onClick={() => setMenuOpen(false)}>
            🛒
            {count > 0 && <span className="cart-badge">{count.toLocaleString('fa-IR')}</span>}
          </Link>

          {user ? (
            <div className="user-menu" ref={userMenuRef}>
              <button
                type="button"
                className="user-chip"
                aria-label={`منوی حساب ${user.name}`}
                aria-expanded={userMenuOpen}
                onClick={() => {
                  setMenuOpen(false);
                  setUserMenuOpen((v) => !v);
                }}
              >
                <span className="avatar">{user.name.trim().charAt(0) || '؟'}</span>
                <span className="user-chip-text">{user.name}</span>
                <span className="user-chip-text" aria-hidden="true">▾</span>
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
              <Link to="/login" className="btn btn-ghost btn-sm header-auth">ورود</Link>
              <Link to="/signup" className="btn btn-primary btn-sm header-auth">ثبت‌نام</Link>
            </>
          )}

          <button
            type="button"
            className="icon-btn menu-toggle"
            aria-label={menuOpen ? 'بستن منو' : 'باز کردن منو'}
            aria-expanded={menuOpen}
            aria-controls="main-nav"
            onClick={() => {
              setUserMenuOpen(false);
              setMenuOpen((v) => !v);
            }}
          >
            {menuOpen ? '✕' : '☰'}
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
