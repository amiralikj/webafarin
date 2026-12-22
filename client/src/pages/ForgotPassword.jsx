import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState('');
  const [devToken, setDevToken] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await api.post('/api/auth/forgot-password', { email: email.trim() });
      setDone(true);
      setMessage(data.message);
      // Only present in development builds (server suppresses it in production,
      // where the link must be delivered by email instead).
      if (data.devResetToken) setDevToken(data.devResetToken);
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
          <div className="logo-mark" style={{ width: 52, height: 52, fontSize: 24 }}>🔑</div>
          <h1>فراموشی رمز عبور</h1>
          <p>ایمیل حسابتان را وارد کنید تا لینک بازیابی رمز برایتان ارسال شود. لینک فقط ۳۰ دقیقه معتبر است.</p>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {done ? (
          <>
            <div className="alert alert-success">✅ {message}</div>
            <p className="hint" style={{ marginBottom: 18 }}>
              صندوق ورودی (و پوشه Spam) ایمیل‌تان را بررسی کنید. اگر حسابی با این ایمیل وجود نداشته باشد،
              ایمیلی ارسال نمی‌شود؛ این رفتار عمدی است تا از افشای ایمیل‌های ثبت‌شده جلوگیری شود.
            </p>
            {devToken && (
              <div className="alert alert-info">
                <b>حالت توسعه (دمو):</b> در محیط واقعی لینک از طریق ایمیل ارسال می‌شود؛ اینجا برای تست می‌توانید مستقیم رمزتان را تغییر دهید:
                <div style={{ marginTop: 12 }}>
                  <Link
                    to={`/reset-password?token=${devToken}`}
                    className="btn btn-primary btn-block"
                  >
                    رفتن به صفحه تغییر رمز (دمو)
                  </Link>
                </div>
              </div>
            )}
            <Link to="/login" className="btn btn-outline btn-block">بازگشت به ورود</Link>
          </>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="email">ایمیل حساب</label>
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
            <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
              {submitting ? 'در حال ارسال…' : 'ارسال لینک بازیابی'}
            </button>
          </form>
        )}

        <p className="auth-alt">
          رمزتان را به یاد آوردید؟ <Link to="/login">ورود کنید</Link>
        </p>
      </div>
    </div>
  );
}
