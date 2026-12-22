import { useId, useState } from 'react';

// آدمک شیشه‌ای: وقتی رمز نمایان است به‌جای آیکن چشم دیده می‌شود.
function GlassPerson() {
  // هر نمونه شناسه یکتا دارد تا گرادیان‌های چند فیلد در یک صفحه تداخل نکنند.
  const id = useId().replace(/:/g, '');
  return (
    <svg className="glass-person" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="0.45" stopColor="#b9c0f5" stopOpacity="0.6" />
          <stop offset="1" stopColor="#7d6fc0" stopOpacity="0.75" />
        </linearGradient>
      </defs>
      <g fill={`url(#${id}-glass)`} stroke="#5d64b8" strokeWidth="1.3">
        <path d="M4.5 28.5C4.5 22 9.5 18 16 18s11.5 4 11.5 10.5c0 .8-.6 1.3-1.3 1.3H5.8c-.7 0-1.3-.5-1.3-1.3Z" />
        <circle cx="16" cy="9.5" r="7" />
      </g>
      <g fill="none" stroke="#ffffff" strokeWidth="1.7" strokeLinecap="round">
        <path d="M11.7 9.2c.1-2 1.3-3.5 3.1-4" />
        <path d="M8 26c.4-2.5 1.9-4.2 4.2-5" />
      </g>
    </svg>
  );
}

export default function PasswordInput({ id, name, value, onChange, placeholder = 'رمز عبور', autoComplete = 'current-password' }) {
  const [show, setShow] = useState(false);
  return (
    <div className="password-wrap">
      <input
        id={id}
        name={name}
        type={show ? 'text' : 'password'}
        className="input"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        dir="ltr"
        style={{ textAlign: 'left' }}
      />
      <button
        type="button"
        className="eye-btn"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? 'پنهان کردن رمز' : 'نمایش رمز'}
        title={show ? 'پنهان کردن رمز' : 'نمایش رمز'}
      >
        {show ? <GlassPerson /> : '👁️'}
      </button>
    </div>
  );
}

export function passwordChecks(pw) {
  return [
    { label: 'حداقل ۱۰ کاراکتر', ok: pw.length >= 10 },
    { label: 'حرف بزرگ و کوچک (A-z)', ok: /[a-z]/.test(pw) && /[A-Z]/.test(pw) },
    { label: 'حداقل یک عدد', ok: /[0-9]/.test(pw) },
    { label: 'حداقل یک نماد (!@#$…)', ok: /[^A-Za-z0-9]/.test(pw) },
  ];
}

export function passwordScore(pw) {
  return passwordChecks(pw).filter((c) => c.ok).length;
}
