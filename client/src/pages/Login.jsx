import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AppContext';
import PasswordInput from '../components/PasswordInput';
import { toast } from '../utils';

function safeNext(raw) {
  // Only allow same-origin relative paths to avoid open-redirect attacks.
  if (raw && raw.startsWith('/') && !raw.startsWith('//')) return raw;
  return '/dashboard';
}

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get('next'));

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email.trim(), password, rememberMe);
      toast(`خوش برگشتید، ${user.name}! 👋`);
      navigate(next, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container narrow" style={{ padding: '56px 20px 80px' }}>
      <div className="form-card">
        <div className="form-head">
          <div className="logo-mark" dir="ltr" style={{ width: 52, height: 52, fontSize: 17 }}>&lt;/&gt;</div>
          <h1>ورود به وب‌آفرین</h1>
          <p>برای مشاهده سفارش‌ها و دانلود قالب‌های خریداری‌شده وارد شوید.</p>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="email">ایمیل</label>
            <input
              id="email"
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="example@mail.com"
              autoComplete="email"
              dir="ltr"
              style={{ textAlign: 'left' }}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="password">رمز عبور</label>
            <PasswordInput id="password" name="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <label className="check-row">
              <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
              مرا به خاطر بسپار
            </label>
            <Link to="/forgot-password" style={{ fontSize: 14 }}>فراموشی رمز عبور؟</Link>
          </div>

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'در حال بررسی…' : 'ورود به حساب'}
          </button>
        </form>

        <p className="auth-alt">
          حساب ندارید؟ <Link to="/signup">ثبت‌نام کنید</Link>
        </p>
        <p className="hint" style={{ textAlign: 'center', marginTop: 14 }}>
          🔒 اطلاعات ورود شما به‌صورت امن محافظت می‌شود و رمزتان در مرورگر ذخیره نخواهد شد.
        </p>
      </div>
    </div>
  );
}
