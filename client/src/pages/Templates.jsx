import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AppContext';
import TemplateCard from '../components/TemplateCard';
import { toast } from '../utils';

const SORTS = [
  { value: 'newest', label: 'جدیدترین' },
  { value: 'popular', label: 'پرفروش‌ترین' },
  { value: 'priceAsc', label: 'ارزان‌ترین' },
  { value: 'priceDesc', label: 'گران‌ترین' },
];

export default function Templates() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [templates, setTemplates] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(searchInput);
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [sort, setSort] = useState('newest');
  const [freeOnly, setFreeOnly] = useState(false);
  const [favIds, setFavIds] = useState(new Set());
  const { user } = useAuth();
  const navigate = useNavigate();

  // Debounce the search box so we don't hammer the API on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchInput.trim()), 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError('');
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (category && category !== 'all') params.set('category', category);
      params.set('sort', sort);
      if (freeOnly) params.set('maxPrice', '0');
      try {
        const data = await api.get(`/api/templates?${params.toString()}`);
        if (cancelled) return;
        setTemplates(data.templates);
        setCategories(data.categories || []);
      } catch (e) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [debouncedSearch, category, sort, freeOnly]);

  useEffect(() => {
    if (!user) {
      setFavIds(new Set());
      return;
    }
    let cancelled = false;
    api
      .get('/api/user/favorites')
      .then((d) => { if (!cancelled) setFavIds(new Set(d.templates.map((t) => t.id))); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user]);

  function changeCategory(c) {
    setCategory(c);
    const next = new URLSearchParams(searchParams);
    if (c === 'all') next.delete('category');
    else next.set('category', c);
    setSearchParams(next, { replace: true });
  }

  async function toggleFavorite(tpl) {
    if (!user) {
      toast('برای افزودن به علاقه‌مندی ابتدا وارد شوید.', 'error');
      navigate(`/login?next=${encodeURIComponent('/templates')}`);
      return;
    }
    try {
      const data = await api.post('/api/user/favorites/toggle', { templateId: tpl.id });
      setFavIds((prev) => {
        const next = new Set(prev);
        if (data.isFavorite) next.add(tpl.id);
        else next.delete(tpl.id);
        return next;
      });
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  return (
    <div className="container" style={{ paddingBottom: 80 }}>
      <div className="page-head">
        <h1>قالب‌های آماده وب‌آفرین 🧩</h1>
        <p>قالب راست‌چین فارسی انتخاب کنید، مشخصاتش را ببینید و با چند کلیک دانلود کنید. قیمت‌ها به تومان است و نسخه‌های رایگان هم داریم.</p>
      </div>

      <div className="filter-bar">
        <input
          className="input"
          style={{ flex: '1 1 240px' }}
          placeholder="جست‌وجوی قالب… (مثلاً فروشگاهی)"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          aria-label="جست‌وجوی قالب"
        />
        <select className="input" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="مرتب‌سازی">
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
        <label className="check-row">
          <input type="checkbox" checked={freeOnly} onChange={(e) => setFreeOnly(e.target.checked)} />
          فقط رایگان‌ها
        </label>
      </div>

      <div className="chips">
        <button type="button" className={`chip ${category === 'all' ? 'active' : ''}`} onClick={() => changeCategory('all')}>
          همه دسته‌ها
        </button>
        {categories.map((c) => (
          <button key={c} type="button" className={`chip ${category === c ? 'active' : ''}`} onClick={() => changeCategory(c)}>
            {c}
          </button>
        ))}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="spinner" />
      ) : templates.length === 0 ? (
        <div className="empty card">
          <div className="big">🔍</div>
          <h3>قالبی پیدا نشد</h3>
          <p>فیلترها را تغییر دهید یا عبارت دیگری جست‌وجو کنید.</p>
        </div>
      ) : (
        <>
          <p style={{ color: 'var(--muted)', fontSize: 14 }}>
            {templates.length.toLocaleString('fa-IR')} قالب یافت شد
          </p>
          <div className="grid grid-3">
            {templates.map((t) => (
              <TemplateCard key={t.id} template={t} isFavorite={favIds.has(t.id)} onToggleFavorite={toggleFavorite} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
