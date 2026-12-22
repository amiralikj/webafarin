import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import PasswordInput, { passwordChecks, passwordScore } from '../components/PasswordInput';
import { toast } from '../utils';

const SCORE_COLORS = ['#dc2626', '#ea580c', '#d97706', '#65a30d', '#0e9f6e'];

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  const checks = useMemo(() => passwordChecks(password), [password]);
  const score = useMemo(() => passwordScore(password), [password]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('رمز جدید و تکرار آن یکسان نیست.');
      return;
    }
    setSubmitting(true);
    try {
      const data = await api.post('/api/auth/reset-password', {
        token: token.trim(),
        password,
        confirmPassword,
      });
      setDone(true);
      toast(data.message);
      setTimeout(() => navigate('/login', { replace: true }), 1600);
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
          <div className="logo-mark" style={{ width: 52, height: 52, fontSize: 24 }}>🛡️</div>
          <h1>تعیین رمز عبور جدید</h1>
          <p>یک رمز عبور قوی و تازه انتخاب کنید. بعد از تغییر رمز، باید دوباره وارد حساب شوید.</p>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {done ? (
          <div className="alert alert-success" style={{ textAlign: 'center' }}>
            ✅ رمز عبور با موفقیت تغییر کرد؛ در حال انتقال به صفحه ورود…
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="token">کد بازیابی</label>
              <input
                id="token"
                className="input mono"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="کد داخل لینک ایمیل"
                dir="ltr"
                style={{ textAlign: 'left' }}
                required
              />
              <p className="hint">این کد از لینک ایمیل بازیابی می‌خوانده می‌شود و پس از ۳۰ دقیقه منقضی خواهد شد.</p>
            </div>
            <div className="field">
              <label htmlFor="password">رمز عبور جدید</label>
              <PasswordInput
                id="password"
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="رمز جدید و قوی"
                autoComplete="new-password"
              />
              {password.length > 0 && (
                <>
                  <div className="strength">
                    <div className="strength-bar" style={{ width: `${(score / 4) * 100}%`, background: SCORE_COLORS[score] }} />
                  </div>
                  <div className="pw-rules">
                    {checks.map((c) => (
                      <span key={c.label} className={c.ok ? 'ok' : ''}>{c.ok ? '✓' : '✗'} {c.label}</span>
                    ))}
                  </div>
                </>
              )}
            </div>
            <div className="field">
              <label htmlFor="confirmPassword">تکرار رمز عبور جدید</label>
              <PasswordInput
                id="confirmPassword"
                name="confirmPassword"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="رمز جدید را دوباره وارد کنید"
                autoComplete="new-password"
              />
            </div>
            <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
              {submitting ? 'در حال ذخیره…' : 'ذخیره رمز جدید'}
            </button>
          </form>
        )}

        <p className="auth-alt">
          <Link to="/forgot-password">درخواست لینک جدید</Link> · <Link to="/login">ورود</Link>
        </p>
      </div>
    </div>
  );
}
