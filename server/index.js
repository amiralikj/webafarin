import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z, ZodError } from 'zod';
import { initDb, getDb, saveDb, newId, newTrackingCode, sha256, CATEGORIES } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');
const clientDist = path.join(rootDir, 'client', 'dist');
const isProd = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const TOKEN_TTL = process.env.TOKEN_TTL || '12h';

// ---------- JWT secret (fail closed in production) ----------
let JWT_SECRET = process.env.JWT_SECRET || '';
if (isProd) {
  if (!JWT_SECRET || JWT_SECRET.length < 32) {
    console.error('[SECURITY] Set a strong JWT_SECRET (>=32 characters) in production. Refusing to start.');
    process.exit(1);
  }
} else {
  if (!JWT_SECRET) {
    JWT_SECRET = 'dev-only-insecure-secret-change-me-in-production-2026';
    console.warn('[SECURITY] Using development JWT_SECRET. Set JWT_SECRET before production!');
  }
}

// Dummy hash so login attempts for unknown emails take similar time (timing-attack mitigation).
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing-attack-mitigation-1!', 12);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// ---------- Security headers ----------
const helmetDirectives = {
  defaultSrc: ["'self'"],
  baseUri: ["'self'"],
  formAction: ["'self'"],
  objectSrc: ["'none'"],
  scriptSrc: ["'self'"],
  styleSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net'],
  fontSrc: ["'self'", 'https://cdn.jsdelivr.net', 'data:'],
  imgSrc: ["'self'", 'data:', 'https:'],
  connectSrc: ["'self'"],
};
// Clickjacking protection is enforced in production. In development the
// site is shown inside the Arena live-preview <iframe>; sending
// `frame-ancestors 'none'` (or Helmet's default `'self'`) /
// `X-Frame-Options: SAMEORIGIN` there makes the browser refuse to render
// it at all (blank white page), so framing restrictions are only applied
// when NODE_ENV=production. Setting the directive to `null` removes it
// entirely (including Helmet's `'self'` default).
helmetDirectives.frameAncestors = isProd ? ["'none'"] : null;
app.use(
  helmet({
    // Disable the X-Frame-Options header outside production (see above);
    // in production Helmet's default SAMEORIGIN clickjacking guard applies.
    frameguard: isProd ? undefined : false,
    contentSecurityPolicy: {
      directives: helmetDirectives,
    },
    crossOriginEmbedderPolicy: false,
  }),
);

// CORS: the app is same-origin in production (Express serves the built
// client), so same-origin browser requests MUST be allowed. Browsers send
// an `Origin` header on subresource/module/script fetches even when they
// are same-origin; rejecting those here previously turned every JS/CSS/API
// request from a real browser into a 500 and rendered a blank page.
// Allowed: no Origin (curl/navigations), same-origin (Origin host === Host
// header, which also covers the preview-proxy host), the Vite dev server,
// and *.e2b.app preview hosts (development/preview only). Disallowed
// cross-origin requests simply get no CORS headers — never an error.
app.use(
  cors((req, cb) => {
    const origin = req.get('origin');
    let allowedOrigin = false;
    if (!origin) {
      allowedOrigin = true;
    } else {
      try {
        const originUrl = new URL(origin);
        const host = req.get('host');
        if (host && originUrl.host === host) {
          allowedOrigin = origin; // same-origin, incl. preview proxy host
        } else if (!isProd && /^http:\/\/(localhost|127\.0\.0\.1):5173$/.test(origin)) {
          allowedOrigin = origin; // Vite dev server
        } else if (!isProd && /\.e2b\.app$/i.test(originUrl.hostname)) {
          allowedOrigin = origin; // Arena live-preview host
        }
      } catch {
        allowedOrigin = false;
      }
    }
    cb(null, { origin: allowedOrigin, credentials: true });
  }),
);

app.use(cookieParser());
app.use(express.json({ limit: '100kb' }));

// ---------- Rate limiting ----------
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'تعداد درخواست‌ها بیش از حد مجاز است؛ کمی صبر کنید.' },
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'تلاش‌های ورود بیش از حد مجاز است؛ ۱۵ دقیقه دیگر تلاش کنید.' },
});
const forgotLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'تعداد درخواست‌ها بیش از حد مجاز است؛ یک ساعت دیگر تلاش کنید.' },
});
const orderLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'تعداد ثبت سفارش بیش از حد مجاز است؛ بعداً تلاش کنید.' },
});

app.use('/api', generalLimiter);

// ---------- CSRF defence-in-depth ----------
// Cookie auth + SameSite=Lax + requiring a custom header on every mutating
// API call means a cross-site form cannot forge requests (it cannot set the header).
app.use('/api', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('x-requested-with') !== 'fetch') {
    return res.status(403).json({ error: 'درخواست نامعتبر است.' });
  }
  // If an Origin header is present, it must be our own origin.
  const origin = req.get('origin');
  if (origin) {
    try {
      const expected = `${req.protocol}://${req.get('host')}`;
      if (origin !== expected && !(!isProd && /^http:\/\/(localhost|127\.0\.0\.1):5173$/.test(origin))) {
        return res.status(403).json({ error: 'درخواست نامعتبر است.' });
      }
    } catch {
      return res.status(403).json({ error: 'درخواست نامعتبر است.' });
    }
  }
  next();
});

// ---------- Validation schemas ----------
const nameSchema = z
  .string()
  .trim()
  .min(2, 'نام باید حداقل ۲ کاراکتر باشد')
  .max(80, 'نام خیلی طولانی است')
  .regex(/^[\p{L}\s.'\u200c-]+$/u, 'نام شامل کاراکتر نامعتبر است');

const emailSchema = z.string().trim().toLowerCase().email('ایمیل معتبر وارد کنید').max(254);

const strongPassword = z
  .string()
  .min(10, 'رمز عبور باید حداقل ۱۰ کاراکتر باشد')
  .max(128, 'رمز عبور خیلی طولانی است')
  .regex(/[a-z]/, 'رمز عبور باید حرف کوچک داشته باشد')
  .regex(/[A-Z]/, 'رمز عبور باید حرف بزرگ داشته باشد')
  .regex(/[0-9]/, 'رمز عبور باید عدد داشته باشد')
  .regex(/[^A-Za-z0-9]/, 'رمز عبور باید یک نماد (مثل ! یا @) داشته باشد');

const signupSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    password: strongPassword,
    confirmPassword: z.string(),
  })
  .strict()
  .refine((d) => d.password === d.confirmPassword, {
    message: 'رمز عبور و تکرار آن یکسان نیست',
    path: ['confirmPassword'],
  });

const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1, 'رمز عبور را وارد کنید').max(128),
    rememberMe: z.boolean().optional().default(false),
  })
  .strict();

const forgotSchema = z.object({ email: emailSchema }).strict();

const resetSchema = z
  .object({
    token: z.string().regex(/^[a-f0-9]{64}$/, 'لینک بازنشانی نامعتبر است'),
    password: strongPassword,
    confirmPassword: z.string(),
  })
  .strict()
  .refine((d) => d.password === d.confirmPassword, {
    message: 'رمز عبور و تکرار آن یکسان نیست',
    path: ['confirmPassword'],
  });

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: strongPassword,
  })
  .strict()
  .superRefine((d, ctx) => {
    if (d.currentPassword === d.newPassword) {
      ctx.addIssue({ code: 'custom', path: ['newPassword'], message: 'رمز جدید نباید با رمز قبلی یکسان باشد' });
    }
  });

const httpsUrl = (msg) =>
  z
    .string()
    .trim()
    .max(2048)
    .refine((v) => {
      try {
        return new URL(v).protocol === 'https:';
      } catch {
        return false;
      }
    }, msg);

const templateSchema = z
  .object({
    title: z.string().trim().min(3, 'عنوان قالب کوتاه است').max(120),
    category: z.enum(CATEGORIES),
    price: z.number().int().min(0).max(200_000_000),
    oldPrice: z.number().int().min(0).max(200_000_000).nullable().optional().default(null),
    imageUrl: httpsUrl('آدرس تصویر باید URL معتبر با https باشد'),
    shortDesc: z.string().trim().min(5).max(300),
    description: z.string().trim().min(10).max(5000),
    features: z.array(z.string().trim().min(1).max(80)).max(15).default([]),
    demoUrl: z.union([z.literal(''), httpsUrl('آدرس دموی قالب نامعتبر است')]).optional().default(''),
    isActive: z.boolean().optional().default(true),
  })
  .strict();

const DESIGN_FEATURES = [
  'صفحه اصلی',
  'فروشگاه / سبد خرید',
  'درگاه پرداخت',
  'پنل مدیریت',
  'حساب کاربری مشتریان',
  'وبلاگ',
  'چت آنلاین',
  'رزرو آنلاین',
  'چندزبانه',
  'سئوی پیشرفته',
];

const designOrderSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    phone: z
      .string()
      .trim()
      .regex(/^(?:\+98|0)?9\d{9}$/, 'شماره موبایل معتبر وارد کنید (مثل 09123456789)'),
    packageId: z.enum(['basic', 'pro', 'enterprise', 'custom']),
    businessType: z.string().trim().min(2).max(100),
    budget: z.enum(['under20', '20to50', '50to100', 'over100', 'discuss']),
    description: z.string().trim().min(20, 'توضیحات پروژه باید حداقل ۲۰ کاراکتر باشد').max(2000),
    pagesCount: z.coerce.number().int().min(1).max(100),
    features: z.array(z.enum(DESIGN_FEATURES)).max(10).default([]),
    deadline: z.enum(['urgent', 'normal', 'flexible']),
    preferredStyle: z.string().trim().max(100).optional().default(''),
    // Honeypot anti-spam field — must stay empty for humans.
    // (Length is capped here; a non-empty value is silently dropped below.)
    websiteUrl: z.string().max(500).optional().default(''),
  })
  .strict();

const purchaseSchema = z
  .object({
    templateIds: z.array(z.string().min(1).max(100)).min(1).max(20),
  })
  .strict();

// ---------- Helpers ----------
function fail(res, status, message) {
  return res.status(status).json({ error: message });
}

function handleZod(err, res) {
  const first = err.issues[0];
  return res.status(400).json({ error: first?.message || 'ورودی نامعتبر است', field: first?.path?.[0] });
}

function publicUser(u) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    isActive: u.isActive,
    createdAt: u.createdAt,
  };
}

function publicTemplate(t) {
  return {
    id: t.id,
    title: t.title,
    category: t.category,
    price: t.price,
    oldPrice: t.oldPrice ?? null,
    imageUrl: t.imageUrl,
    shortDesc: t.shortDesc,
    description: t.description,
    features: t.features || [],
    demoUrl: t.demoUrl || '',
    sales: t.sales || 0,
    createdAt: t.createdAt,
  };
}

function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, tv: user.tokenVersion },
    JWT_SECRET,
    { expiresIn: TOKEN_TTL, issuer: 'webdesign-platform', audience: 'webdesign-platform' },
  );
}

function authCookieOptions() {
  // Production: Lax + Secure (sent only on same-site navigations).
  // Development/preview: the site runs inside a cross-site <iframe>
  // (Arena live preview), where Lax cookies are not stored/sent by
  // modern browsers, so the session would never persist there. Use
  // SameSite=None + Secure + Partitioned (CHIPS) in that mode only.
  // CSRF remains covered by the custom-header + Origin checks.
  if (isProd) {
    return { httpOnly: true, sameSite: 'lax', secure: true, path: '/' };
  }
  return { httpOnly: true, sameSite: 'none', secure: true, partitioned: true, path: '/' };
}

function setAuthCookie(res, user, rememberMe) {
  const maxAge = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000;
  res.cookie('token', signToken(user), { ...authCookieOptions(), maxAge });
}

function clearAuthCookie(res) {
  res.clearCookie('token', authCookieOptions());
}

function authRequired(req, res, next) {
  const token = req.cookies?.token;
  if (!token) return fail(res, 401, 'برای دسترسی ابتدا وارد شوید.');
  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET, {
      issuer: 'webdesign-platform',
      audience: 'webdesign-platform',
    });
  } catch {
    clearAuthCookie(res);
    return fail(res, 401, 'ورود شما منقضی شده است؛ دوباره وارد شوید.');
  }
  const user = getDb().users.find((u) => u.id === payload.sub);
  if (!user || !user.isActive || user.tokenVersion !== payload.tv) {
    clearAuthCookie(res);
    return fail(res, 401, 'ورود شما منقضی شده است؛ دوباره وارد شوید.');
  }
  req.user = user;
  next();
}

function optionalAuth(req, _res, next) {
  const token = req.cookies?.token;
  if (!token) return next();
  try {
    const payload = jwt.verify(token, JWT_SECRET, {
      issuer: 'webdesign-platform',
      audience: 'webdesign-platform',
    });
    const user = getDb().users.find((u) => u.id === payload.sub);
    if (user && user.isActive && user.tokenVersion === payload.tv) req.user = user;
  } catch {
    /* ignore — treated as guest */
  }
  next();
}

function adminRequired(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return fail(res, 403, 'دسترسی شما مجاز نیست.');
  }
  next();
}

function wrap(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

// ---------- Public / health ----------
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString(), env: isProd ? 'production' : 'development' });
});

// ---------- Auth ----------
app.post('/api/auth/signup', authLimiter, wrap(async (req, res) => {
  const data = signupSchema.parse(req.body);
  const db = getDb();
  if (db.users.some((u) => u.email === data.email)) {
    return fail(res, 409, 'این ایمیل قبلاً ثبت شده است. وارد شوید یا رمزتان را بازیابی کنید.');
  }
  // role is ALWAYS 'user' from public signup — never taken from the client.
  const user = {
    id: newId('usr-'),
    name: data.name,
    email: data.email,
    passwordHash: await bcrypt.hash(data.password, 12),
    role: 'user',
    isActive: true,
    tokenVersion: 0,
    resetTokenHash: null,
    resetExpiresAt: null,
    createdAt: new Date().toISOString(),
  };
  db.users.push(user);
  await saveDb();
  setAuthCookie(res, user, false);
  return res.status(201).json({ user: publicUser(user) });
}));

app.post('/api/auth/login', authLimiter, wrap(async (req, res) => {
  const data = loginSchema.parse(req.body);
  const db = getDb();
  const user = db.users.find((u) => u.email === data.email);
  // Always run a bcrypt comparison (dummy hash for unknown users).
  const ok = await bcrypt.compare(data.password, user?.passwordHash || DUMMY_HASH);
  if (!user || !ok) {
    return fail(res, 401, 'ایمیل یا رمز عبور نادرست است.');
  }
  if (!user.isActive) {
    return fail(res, 403, 'این حساب غیرفعال شده است. با پشتیبانی تماس بگیرید.');
  }
  setAuthCookie(res, user, data.rememberMe);
  return res.json({ user: publicUser(user) });
}));

app.post('/api/auth/logout', authRequired, wrap(async (req, res) => {
  // Invalidate all previously issued tokens for this user.
  req.user.tokenVersion += 1;
  await saveDb();
  clearAuthCookie(res);
  return res.json({ ok: true });
}));

app.get('/api/auth/me', authRequired, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

app.post('/api/auth/forgot-password', forgotLimiter, wrap(async (req, res) => {
  const data = forgotSchema.parse(req.body);
  const db = getDb();
  const user = db.users.find((u) => u.email === data.email && u.isActive);
  const generic = { message: 'اگر این ایمیل در سامانه ثبت شده باشد، لینک بازیابی رمز برایتان ارسال می‌شود.' };
  if (!user) return res.json(generic);

  const rawToken = crypto.randomBytes(32).toString('hex');
  user.resetTokenHash = sha256(rawToken);
  user.resetExpiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  await saveDb();

  // In production this MUST be sent via a transactional email provider (SMTP/API).
  console.log(`[auth] Password reset link for ${user.email}: /reset-password?token=${rawToken}`);

  if (!isProd) {
    // Demo convenience ONLY in development so the flow can be tested without an SMTP server.
    return res.json({ ...generic, devResetToken: rawToken });
  }
  return res.json(generic);
}));

app.post('/api/auth/reset-password', authLimiter, wrap(async (req, res) => {
  const data = resetSchema.parse(req.body);
  const db = getDb();
  const hashed = sha256(data.token);
  const now = Date.now();
  const user = db.users.find(
    (u) => u.resetTokenHash && u.resetTokenHash === hashed && u.resetExpiresAt && Date.parse(u.resetExpiresAt) > now,
  );
  if (!user) {
    return fail(res, 400, 'لینک بازیابی نامعتبر یا منقضی شده است. دوباره درخواست رمز جدید بدهید.');
  }
  user.passwordHash = await bcrypt.hash(data.password, 12);
  user.resetTokenHash = null;
  user.resetExpiresAt = null;
  user.tokenVersion += 1; // invalidate all existing sessions
  await saveDb();
  clearAuthCookie(res);
  return res.json({ message: 'رمز عبور با موفقیت تغییر کرد. اکنون می‌توانید وارد شوید.' });
}));

app.post('/api/auth/change-password', authRequired, wrap(async (req, res) => {
  const data = changePasswordSchema.parse(req.body);
  const ok = await bcrypt.compare(data.currentPassword, req.user.passwordHash);
  if (!ok) return fail(res, 401, 'رمز عبور فعلی نادرست است.');
  req.user.passwordHash = await bcrypt.hash(data.newPassword, 12);
  req.user.tokenVersion += 1;
  await saveDb();
  setAuthCookie(res, req.user, false); // re-issue cookie with new tokenVersion
  return res.json({ message: 'رمز عبور با موفقیت تغییر کرد.' });
}));

// ---------- Templates (public catalog) ----------
app.get('/api/templates', (req, res) => {
  const db = getDb();
  const { search = '', category = '', sort = 'newest', maxPrice = '' } = req.query;
  let list = db.templates.filter((t) => t.isActive);

  if (category && category !== 'all') list = list.filter((t) => t.category === category);
  if (search) {
    const q = String(search).toLowerCase().slice(0, 100);
    list = list.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.shortDesc.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q),
    );
  }
  if (maxPrice !== '') {
    const mp = Number(maxPrice);
    if (Number.isFinite(mp) && mp >= 0) list = list.filter((t) => t.price <= mp);
  }

  const sorted = [...list];
  if (sort === 'priceAsc') sorted.sort((a, b) => a.price - b.price);
  else if (sort === 'priceDesc') sorted.sort((a, b) => b.price - a.price);
  else if (sort === 'popular') sorted.sort((a, b) => (b.sales || 0) - (a.sales || 0));
  else sorted.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  res.json({ templates: sorted.map(publicTemplate), categories: CATEGORIES });
});

app.get('/api/templates/:id', (req, res) => {
  const db = getDb();
  const t = db.templates.find((x) => x.id === req.params.id);
  if (!t || !t.isActive) return fail(res, 404, 'قالب یافت نشد.');
  res.json({ template: publicTemplate(t) });
});

// ---------- Favorites ----------
app.get('/api/user/favorites', authRequired, (req, res) => {
  const db = getDb();
  const favIds = db.favorites.filter((f) => f.userId === req.user.id).map((f) => f.templateId);
  const templates = db.templates
    .filter((t) => favIds.includes(t.id))
    .map(publicTemplate);
  res.json({ templates });
});

app.post('/api/user/favorites/toggle', authRequired, wrap(async (req, res) => {
  const schema = z.object({ templateId: z.string().min(1).max(100) }).strict();
  const { templateId } = schema.parse(req.body);
  const db = getDb();
  const tpl = db.templates.find((t) => t.id === templateId && t.isActive);
  if (!tpl) return fail(res, 404, 'قالب یافت نشد.');
  const idx = db.favorites.findIndex((f) => f.userId === req.user.id && f.templateId === templateId);
  let isFavorite;
  if (idx >= 0) {
    db.favorites.splice(idx, 1);
    isFavorite = false;
  } else {
    db.favorites.push({ userId: req.user.id, templateId });
    isFavorite = true;
  }
  await saveDb();
  return res.json({ isFavorite });
}));

// ---------- Orders: custom website design request ----------
app.post('/api/orders/design', optionalAuth, orderLimiter, wrap(async (req, res) => {
  const data = designOrderSchema.parse(req.body);
  if (data.websiteUrl) {
    // Honeypot tripped — pretend success but store nothing.
    return res.status(201).json({ trackingCode: newTrackingCode(), message: 'درخواست شما ثبت شد.' });
  }
  const db = getDb();
  const order = {
    id: newId('ord-'),
    type: 'design',
    userId: req.user?.id || null,
    customer: { name: data.name, email: data.email, phone: data.phone },
    items: [],
    total: 0,
    status: 'pending',
    trackingCode: newTrackingCode(),
    details: {
      packageId: data.packageId,
      businessType: data.businessType,
      budget: data.budget,
      description: data.description,
      pagesCount: data.pagesCount,
      features: data.features,
      deadline: data.deadline,
      preferredStyle: data.preferredStyle,
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  db.orders.push(order);
  await saveDb();
  return res.status(201).json({
    trackingCode: order.trackingCode,
    message: 'درخواست طراحی سایت شما با موفقیت ثبت شد. کارشناسان ما به‌زودی تماس می‌گیرند.',
  });
}));

// ---------- Orders: template purchase (price computed server-side) ----------
app.post('/api/orders/purchase', authRequired, orderLimiter, wrap(async (req, res) => {
  const data = purchaseSchema.parse(req.body);
  const uniqueIds = [...new Set(data.templateIds)];
  const db = getDb();
  const items = [];
  for (const id of uniqueIds) {
    const t = db.templates.find((x) => x.id === id && x.isActive);
    if (!t) return fail(res, 400, 'یکی از قالب‌های سبد خرید معتبر نیست یا حذف شده است.');
    const alreadyOwned = db.orders.some(
      (o) =>
        o.type === 'purchase' &&
        o.userId === req.user.id &&
        (o.status === 'paid' || o.status === 'delivered') &&
        o.items.some((i) => i.templateId === id),
    );
    if (alreadyOwned) return fail(res, 409, `قالب «${t.title}» قبلاً خریداری شده است.`);
    // Snapshot title/price at purchase time — never trust client-sent prices.
    items.push({ templateId: t.id, title: t.title, price: t.price });
  }
  const total = items.reduce((sum, i) => sum + i.price, 0);
  const order = {
    id: newId('ord-'),
    type: 'purchase',
    userId: req.user.id,
    customer: { name: req.user.name, email: req.user.email, phone: '' },
    items,
    total,
    // Free orders complete instantly; paid orders await payment-gateway confirmation.
    status: total === 0 ? 'paid' : 'pending_payment',
    trackingCode: newTrackingCode(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  db.orders.push(order);
  for (const item of items) {
    const t = db.templates.find((x) => x.id === item.templateId);
    if (t) t.sales = (t.sales || 0) + 1;
  }
  await saveDb();
  return res.status(201).json({
    order,
    message:
      total === 0
        ? 'سفارش رایگان شما ثبت شد و دانلود آن در پنل کاربری فعال است.'
        : 'سفارش ثبت شد. پس از اتصال درگاه پرداخت، پرداخت و تحویل قالب فعال می‌شود.',
  });
}));

// ---------- User orders ----------
app.get('/api/user/orders', authRequired, (req, res) => {
  const db = getDb();
  const orders = db.orders
    .filter((o) => o.userId === req.user.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({ orders });
});

// ---------- Secure download (owner-only, paid orders only) ----------
app.get('/api/user/downloads/:orderId/:templateId', authRequired, (req, res) => {
  const db = getDb();
  const order = db.orders.find((o) => o.id === req.params.orderId);
  if (!order || order.type !== 'purchase') return fail(res, 404, 'سفارش یافت نشد.');
  const isOwner = order.userId === req.user.id;
  if (!isOwner && req.user.role !== 'admin') return fail(res, 403, 'دسترسی مجاز نیست.');
  if (!['paid', 'delivered'].includes(order.status)) {
    return fail(res, 403, 'دانلود پس از پرداخت فعال می‌شود.');
  }
  const item = order.items.find((i) => i.templateId === req.params.templateId);
  if (!item) return fail(res, 404, 'این قالب در این سفارش وجود ندارد.');

  const body = [
    `قالب: ${item.title}`,
    `خریدار: ${req.user.email}`,
    `شماره سفارش: ${order.trackingCode}`,
    `تاریخ تحویل: ${new Date().toISOString()}`,
    '',
    'این فایل، بسته‌ی تحویل نمایشی (دمو) است.',
    'در نسخه production، فایل ZIP واقعی قالب پس از پرداخت از همین مسیر امن',
    'و فقط برای مالک سفارش ارسال می‌شود.',
    '',
    'مجوز استفاده: یک دامنه برای خریدار این لایسنس.',
  ].join('\n');

  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="template-${item.templateId}.txt"`);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.send(body);
});

// ---------- Admin ----------
app.get('/api/admin/stats', authRequired, adminRequired, (req, res) => {
  const db = getDb();
  const revenue = db.orders
    .filter((o) => o.type === 'purchase' && (o.status === 'paid' || o.status === 'delivered'))
    .reduce((s, o) => s + o.total, 0);
  res.json({
    stats: {
      users: db.users.length,
      templates: db.templates.length,
      orders: db.orders.length,
      revenue,
      pendingOrders: db.orders.filter((o) => o.status === 'pending' || o.status === 'pending_payment').length,
    },
  });
});

app.get('/api/admin/orders', authRequired, adminRequired, (req, res) => {
  const db = getDb();
  const orders = [...db.orders].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({ orders });
});

const ORDER_STATUSES = ['pending', 'in_progress', 'delivered', 'pending_payment', 'paid', 'cancelled'];
app.patch('/api/admin/orders/:id/status', authRequired, adminRequired, wrap(async (req, res) => {
  const schema = z.object({ status: z.enum(ORDER_STATUSES) }).strict();
  const { status } = schema.parse(req.body);
  const db = getDb();
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) return fail(res, 404, 'سفارش یافت نشد.');
  order.status = status;
  order.updatedAt = new Date().toISOString();
  await saveDb();
  return res.json({ order });
}));

app.get('/api/admin/templates', authRequired, adminRequired, (req, res) => {
  const db = getDb();
  const templates = [...db.templates]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map((t) => ({ ...publicTemplate(t), isActive: t.isActive !== false }));
  res.json({ templates });
});

app.post('/api/admin/templates', authRequired, adminRequired, wrap(async (req, res) => {
  const data = templateSchema.parse(req.body);
  const db = getDb();
  const tpl = {
    id: newId('tpl-'),
    ...data,
    sales: 0,
    createdAt: new Date().toISOString(),
  };
  if (data.oldPrice !== null && data.oldPrice <= data.price) tpl.oldPrice = null;
  db.templates.push(tpl);
  await saveDb();
  return res.status(201).json({ template: publicTemplate(tpl) });
}));

app.put('/api/admin/templates/:id', authRequired, adminRequired, wrap(async (req, res) => {
  const data = templateSchema.parse(req.body);
  const db = getDb();
  const tpl = db.templates.find((t) => t.id === req.params.id);
  if (!tpl) return fail(res, 404, 'قالب یافت نشد.');
  Object.assign(tpl, data);
  if (data.oldPrice !== null && data.oldPrice <= data.price) tpl.oldPrice = null;
  await saveDb();
  return res.json({ template: publicTemplate(tpl) });
}));

app.delete('/api/admin/templates/:id', authRequired, adminRequired, wrap(async (req, res) => {
  const db = getDb();
  const idx = db.templates.findIndex((t) => t.id === req.params.id);
  if (idx < 0) return fail(res, 404, 'قالب یافت نشد.');
  db.templates.splice(idx, 1);
  db.favorites = db.favorites.filter((f) => f.templateId !== req.params.id);
  await saveDb();
  return res.json({ ok: true });
}));

app.get('/api/admin/users', authRequired, adminRequired, (req, res) => {
  const db = getDb();
  res.json({ users: db.users.map(publicUser) });
});

app.patch('/api/admin/users/:id', authRequired, adminRequired, wrap(async (req, res) => {
  const schema = z
    .object({
      isActive: z.boolean().optional(),
      role: z.enum(['user', 'admin']).optional(),
    })
    .strict();
  const data = schema.parse(req.body);
  if (data.isActive === undefined && data.role === undefined) {
    return fail(res, 400, 'هیچ تغییری ارسال نشده است.');
  }
  const db = getDb();
  const target = db.users.find((u) => u.id === req.params.id);
  if (!target) return fail(res, 404, 'کاربر یافت نشد.');
  if (target.id === req.user.id) {
    return fail(res, 400, 'نمی‌توانید حساب خودتان را تغییر دهید.');
  }
  if (data.role && data.role === 'user' && target.role === 'admin') {
    const otherAdmins = db.users.filter((u) => u.role === 'admin' && u.id !== target.id && u.isActive);
    if (otherAdmins.length === 0) return fail(res, 400, 'آخرین مدیر سیستم را نمی‌توان حذف کرد.');
  }
  if (data.isActive !== undefined) target.isActive = data.isActive;
  if (data.role) {
    target.role = data.role;
    target.tokenVersion += 1; // force re-login with new role
  }
  await saveDb();
  return res.json({ user: publicUser(target) });
}));

// ---------- SPA / static ----------
if (fs.existsSync(clientDist)) {
  app.use(
    express.static(clientDist, {
      setHeaders(res, filePath) {
        if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-store');
      },
    }),
  );
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(path.join(clientDist, 'index.html'));
  });
} else {
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.status(503).send('Client build not found. Run: npm run build:client');
  });
}

app.use('/api', (_req, res) => fail(res, 404, 'مسیر یافت نشد.'));

// ---------- Error handler ----------
app.use((err, _req, res, _next) => {
  if (err instanceof ZodError) return handleZod(err, res);
  if (err instanceof SyntaxError && 'body' in err) {
    return fail(res, 400, 'بدنه درخواست نامعتبر است.');
  }
  console.error('[error]', err);
  return fail(res, 500, 'خطای داخلی سرور رخ داد.');
});

// ---------- Start ----------
initDb()
  .then(() => {
    app.listen(PORT, HOST, () => {
      console.log(`[server] Listening on http://${HOST}:${PORT} (env=${isProd ? 'production' : 'development'})`);
    });
  })
  .catch((err) => {
    console.error('[fatal] Failed to initialize database:', err);
    process.exit(1);
  });
