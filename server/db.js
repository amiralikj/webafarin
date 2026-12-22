import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');

export const CATEGORIES = [
  'فروشگاهی',
  'شرکتی',
  'شخصی',
  'رستوران',
  'پزشکی',
  'آموزشی',
  'املاک',
  'خبری',
  'سایر',
];

const img = (id) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1200&q=80`;

export const SEED_TEMPLATES = [
  {
    id: 'tpl-ecommerce-pro',
    title: 'قالب فروشگاهی پرو',
    category: 'فروشگاهی',
    price: 2490000,
    oldPrice: 3900000,
    imageUrl: img('photo-1472851294608-062f824d29cc'),
    shortDesc: 'فروشگاه کامل با سبد خرید، فیلتر محصولات و درگاه پرداخت',
    description:
      'قالب فروشگاهی پرو با طراحی مدرن و گرادیانی، صفحه محصول حرفه‌ای، سبد خرید سریع، جست‌وجوی زنده، دسته‌بندی محصولات و بخش پیشنهاد شگفت‌انگیز. کاملاً راست‌چین و واکنش‌گرا و بهینه برای سئو.',
    features: ['سبد خرید و تسویه', 'فیلتر و جست‌وجوی محصول', 'صفحه تخفیف شگفت‌انگیز', 'کاملاً راست‌چین', 'سرعت بارگذاری بالا'],
    demoUrl: '',
    sales: 342,
    isActive: true,
    createdAt: '2026-01-15T10:00:00.000Z',
  },
  {
    id: 'tpl-corporate',
    title: 'قالب شرکتی مدرن',
    category: 'شرکتی',
    price: 1890000,
    oldPrice: 2900000,
    imageUrl: img('photo-1497366216548-37526070297c'),
    shortDesc: 'مناسب شرکت‌ها و استارتاپ‌ها؛ معرفی خدمات، تیم و نمونه‌کار',
    description:
      'قالب شرکتی مدرن برای معرفی خدمات، اعضای تیم، نمونه‌کارها و فرم تماس. با بخش‌های آماده برای اعتمادسازی و تبدیل بازدیدکننده به مشتری.',
    features: ['صفحه خدمات و تیم', 'فرم تماس پیشرفته', 'نمونه‌کارها', 'وبلاگ داخلی', 'چندزبانه آماده'],
    demoUrl: '',
    sales: 518,
    isActive: true,
    createdAt: '2026-02-03T10:00:00.000Z',
  },
  {
    id: 'tpl-restaurant',
    title: 'قالب رستوران و کافی‌شاپ',
    category: 'رستوران',
    price: 1490000,
    oldPrice: 2200000,
    imageUrl: img('photo-1517248135467-4c7edcad34c4'),
    shortDesc: 'منوی دیجیتال، رزرو آنلاین میز و گالری غذاها',
    description:
      'قالب رستوران با منوی آنلاین دسته‌بندی‌شده، سیستم رزرو میز، گالری تصاویر غذا و نقشه موقعیت. مناسب رستوران‌ها، کافه‌ها و فست‌فودها.',
    features: ['منوی دیجیتال QR', 'رزرو آنلاین میز', 'گالری غذاها', 'سفارش آنلاین', 'نقشه و موقعیت'],
    demoUrl: '',
    sales: 276,
    isActive: true,
    createdAt: '2026-03-10T10:00:00.000Z',
  },
  {
    id: 'tpl-portfolio',
    title: 'قالب پورتفولیو شخصی',
    category: 'شخصی',
    price: 890000,
    oldPrice: 1400000,
    imageUrl: img('photo-1522542550221-31fd19575a2d'),
    shortDesc: 'رزومه و نمونه‌کار طراحان، عکاسان و فریلنسرها',
    description:
      'قالب پورتفولیو شخصی با افکت‌های جذاب، گالری نمونه‌کار قابل فیلتر، بخش رزومه و فرم استخدام. بهترین انتخاب برای فریلنسرها.',
    features: ['گالری قابل فیلتر', 'انیمیشن اسکرول', 'رزومه آنلاین', 'فرم تماس مستقیم', 'حالت تیره و روشن'],
    demoUrl: '',
    sales: 431,
    isActive: true,
    createdAt: '2026-03-28T10:00:00.000Z',
  },
  {
    id: 'tpl-medical',
    title: 'قالب پزشکی و کلینیک',
    category: 'پزشکی',
    price: 2190000,
    oldPrice: 3200000,
    imageUrl: img('photo-1579684385127-1ef15d508118'),
    shortDesc: 'نوبت‌دهی آنلاین، معرفی پزشکان و خدمات درمانی',
    description:
      'قالب پزشکی با سیستم نوبت‌دهی آنلاین، پروفایل پزشکان، تقویم مراجعات و یادآوری پیامکی. مطابق استانداردهای سایت‌های درمانی.',
    features: ['نوبت‌دهی آنلاین', 'پروفایل پزشکان', 'تقویم مراجعات', 'یادآوری پیامکی', 'مشاوره آنلاین'],
    demoUrl: '',
    sales: 198,
    isActive: true,
    createdAt: '2026-04-18T10:00:00.000Z',
  },
  {
    id: 'tpl-education',
    title: 'قالب آموزشی و فروش دوره',
    category: 'آموزشی',
    price: 1990000,
    oldPrice: 3000000,
    imageUrl: img('photo-1503676260728-1c00da094a0b'),
    shortDesc: 'فروش دوره آنلاین با پخش‌کننده ویدیو و پنل دانشجو',
    description:
      'قالب آموزش آنلاین با فروش دوره، پخش ویدیوی محافظت‌شده، آزمون آنلاین، پنل دانشجو و گواهینامه پایان دوره.',
    features: ['فروش دوره آنلاین', 'پنل دانشجو و استاد', 'آزمون آنلاین', 'گواهینامه پایان دوره', 'پخش‌کننده امن ویدیو'],
    demoUrl: '',
    sales: 364,
    isActive: true,
    createdAt: '2026-05-06T10:00:00.000Z',
  },
  {
    id: 'tpl-realestate',
    title: 'قالب املاک و مسکن',
    category: 'املاک',
    price: 0,
    oldPrice: 1800000,
    imageUrl: img('photo-1560518883-ce09059eeffa'),
    shortDesc: 'جست‌وجوی پیشرفته ملک، نقشه و مشاور املاک — نسخه رایگان',
    description:
      'قالب املاک با جست‌وجوی پیشرفته بر اساس قیمت، متراژ و منطقه، نمایش نقشه املاک، پروفایل مشاور و فرم درخواست بازدید. نسخه پایه رایگان است.',
    features: ['جست‌وجوی پیشرفته ملک', 'نمایش روی نقشه', 'پروفایل مشاور', 'فرم بازدید', 'نسخه پایه رایگان'],
    demoUrl: '',
    sales: 902,
    isActive: true,
    createdAt: '2026-05-25T10:00:00.000Z',
  },
  {
    id: 'tpl-dashboard',
    title: 'داشبورد مدیریتی SaaS',
    category: 'شرکتی',
    price: 2990000,
    oldPrice: 4500000,
    imageUrl: img('photo-1551288049-bebda4e38f71'),
    shortDesc: 'پنل مدیریت حرفه‌ای با نمودارها و گزارش‌گیری زنده',
    description:
      'قالب داشبورد مدیریتی با نمودارهای تعاملی، جدول‌های پیشرفته، تم تیره/روشن و بیش از ۴۰ کامپوننت آماده. مناسب فروشندگان نرم‌افزارهای سازمانی.',
    features: ['نمودارهای تعاملی', 'جداول پیشرفته', 'تم تیره و روشن', '+۴۰ کامپوننت آماده', 'گزارش‌گیری خروجی اکسل'],
    demoUrl: '',
    sales: 87,
    isActive: true,
    createdAt: '2026-06-12T10:00:00.000Z',
  },
];

let state = null;
let saveQueue = Promise.resolve();

function emptyState() {
  return { users: [], templates: [], orders: [], favorites: [] };
}

async function persist() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DB_PATH}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(state, null, 2), 'utf8');
  await fs.rename(tmp, DB_PATH);
}

export function saveDb() {
  // Serialize writes to avoid corrupted JSON under concurrent requests.
  saveQueue = saveQueue.then(persist, persist);
  return saveQueue;
}

export function getDb() {
  if (!state) throw new Error('Database not initialized');
  return state;
}

function seedAdmin() {
  const envEmail = process.env.SEED_ADMIN_EMAIL;
  const envPassword = process.env.SEED_ADMIN_PASSWORD;
  const isProd = process.env.NODE_ENV === 'production';

  let email = null;
  let password = null;
  if (envEmail && envPassword) {
    email = envEmail.trim().toLowerCase();
    password = envPassword;
  } else if (!isProd) {
    // Demo-only default. MUST be changed/disabled before production.
    email = 'admin@example.com';
    password = 'Admin@2026Secure!';
  } else {
    console.warn(
      '[SECURITY] Production mode without SEED_ADMIN_EMAIL/SEED_ADMIN_PASSWORD: no admin will be seeded.',
    );
    return;
  }

  const exists = state.users.some((u) => u.email === email);
  if (exists) return;

  state.users.push({
    id: crypto.randomUUID(),
    name: 'مدیر سیستم',
    email,
    passwordHash: bcrypt.hashSync(password, 12),
    role: 'admin',
    isActive: true,
    tokenVersion: 0,
    resetTokenHash: null,
    resetExpiresAt: null,
    createdAt: new Date().toISOString(),
  });
  console.log(`[seed] Admin user created: ${email}`);
}

export async function initDb() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DB_PATH, 'utf8');
    state = { ...emptyState(), ...JSON.parse(raw) };
  } catch {
    state = emptyState();
  }

  let changed = false;
  if (!Array.isArray(state.templates) || state.templates.length === 0) {
    state.templates = structuredClone(SEED_TEMPLATES);
    changed = true;
  }
  const before = state.users.length;
  seedAdmin();
  if (state.users.length !== before) changed = true;

  if (changed) await persist();
  console.log(
    `[db] Loaded: ${state.users.length} users, ${state.templates.length} templates, ${state.orders.length} orders`,
  );
}

export function newId(prefix = '') {
  return `${prefix}${crypto.randomUUID()}`;
}

export function newTrackingCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  const bytes = crypto.randomBytes(8);
  for (let i = 0; i < 8; i++) code += alphabet[bytes[i] % alphabet.length];
  return `TR-${code}`;
}

export function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}
