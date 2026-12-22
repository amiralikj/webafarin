import { useState } from 'react';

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
        {show ? '🙈' : '👁️'}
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
