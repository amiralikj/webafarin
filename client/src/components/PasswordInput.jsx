import { useId, useState } from 'react';

// آیکن‌های شیشه‌ای دکمه رمز: چشم = رمز مخفی است، آدمک = رمز نمایان است.
function GlassIcon({ person }) {
  // هر نمونه شناسه یکتا دارد تا گرادیان‌های چند فیلد در یک صفحه تداخل نکنند.
  const id = useId().replace(/:/g, '');
  return (
    <svg className="glass-icon" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="0.45" stopColor="#b9c0f5" stopOpacity="0.6" />
          <stop offset="1" stopColor="#7d6fc0" stopOpacity="0.75" />
        </linearGradient>
      </defs>
      {person ? (
        <>
          <g fill={`url(#${id}-glass)`} stroke="#5d64b8" strokeWidth="1.3">
            <path d="M4.5 28.5C4.5 22 9.5 18 16 18s11.5 4 11.5 10.5c0 .8-.6 1.3-1.3 1.3H5.8c-.7 0-1.3-.5-1.3-1.3Z" />
            <circle cx="16" cy="9.5" r="7" />
          </g>
          <g fill="none" stroke="#ffffff" strokeWidth="1.7" strokeLinecap="round">
            <path d="M11.7 9.2c.1-2 1.3-3.5 3.1-4" />
            <path d="M8 26c.4-2.5 1.9-4.2 4.2-5" />
          </g>
        </>
      ) : (
        <>
          <path
            d="M2.5 16C5.5 10.3 10.3 7 16 7s10.5 3.3 13.5 9c-3 5.7-7.8 9-13.5 9S5.5 21.7 2.5 16Z"
            fill={`url(#${id}-glass)`}
            stroke="#5d64b8"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="16" r="5.2" fill="#5d64b8" fillOpacity="0.85" />
          <circle cx="14.2" cy="14.2" r="1.6" fill="#ffffff" />
          <path d="M7.2 13.6c1.5-2 3.5-3.4 5.8-4" fill="none" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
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
        <GlassIcon person={show} />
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
