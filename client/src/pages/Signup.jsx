import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AppContext';
import PasswordInput, { passwordChecks, passwordScore } from '../components/PasswordInput';
import { toast } from '../utils';

const SCORE_COLORS = ['#dc2626', '#ea580c', '#d97706', '#65a30d', '#0e9f6e'];
const SCORE_LABELS = ['خیلی ضعیف', 'ضعیف', 'متوسط', 'خوب', 'قوی 💪'];

export default function Signup() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { signup } = useAuth();
  const navigate = useNavigate();

  const checks = useMemo(() => passwordChecks(password), [password]);
  const score = useMemo(() => passwordScore(password), [password]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!agreed) {
      setError('برای ثبت‌نام باید قوانین و شرایط استفاده را بپذیرید.');
      return;
    }
    if (score < 4) {
      setError('رمز عبور همه شرایط امنیتی را ندارد.');
      return;
    }
    if (password !== confirmPassword) {
      setError('رمز عبور و تکرار آن یکسان نیست.');
      return;
    }
    setSubmitting(true);
    try {
      const user = await signup({ name: name.trim(), email: email.trim(), password, confirmPassword });
      toast(`حساب ${user.name} با موفقیت ساخته شد 🎉`);
      navigate('/dashboard', { replace: true });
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
          <h1>ساخت حساب کاربری</h1>
          <p>در کمتر از یک دقیقه حساب بسازید و سفارش‌ها و خریدهایتان را مدیریت کنید.</p>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="name">نام و نام خانوادگی</label>
            <input
              id="name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثلاً سارا محمدی"
              autoComplete="name"
              required
            />
          </div>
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
            <PasswordInput
              id="password"
              name="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="یک رمز قوی انتخاب کنید"
              autoComplete="new-password"
            />
            {password.length > 0 && (
              <>
                <div className="strength">
                  <div className="strength-bar" style={{ width: `${(score / 4) * 100}%`, background: SCORE_COLORS[score] }} />
                </div>
                <div className="hint">قدرت رمز: <b style={{ color: SCORE_COLORS[score] }}>{SCORE_LABELS[score]}</b></div>
                <div className="pw-rules">
                  {checks.map((c) => (
                    <span key={c.label} className={c.ok ? 'ok' : ''}>{c.ok ? '✓' : '✗'} {c.label}</span>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="field">
            <label htmlFor="confirmPassword">تکرار رمز عبور</label>
            <PasswordInput
              id="confirmPassword"
              name="confirmPassword"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="رمز را دوباره وارد کنید"
              autoComplete="new-password"
            />
          </div>

          <label className="check-row" style={{ marginBottom: 20 }}>
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span>قوانین و شرایط استفاده و حریم خصوصی را می‌پذیرم.</span>
          </label>

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'در حال ساخت حساب…' : 'ثبت‌نام و ورود'}
          </button>
        </form>

        <p className="auth-alt">
          قبلاً ثبت‌نام کرده‌اید؟ <Link to="/login">وارد شوید</Link>
        </p>
        <p className="hint" style={{ textAlign: 'center', marginTop: 14 }}>
          🔒 رمز شما با الگوریتم bcrypt (هزینه ۱۲) هش و روی سرور ذخیره می‌شود؛ ما هرگز آن را به‌صورت خام نگه نمی‌داریم.
        </p>
      </div>
    </div>
  );
}
