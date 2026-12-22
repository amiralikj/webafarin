import { Link } from 'react-router-dom';
import { useCart } from '../context/AppContext';
import { formatPrice, toast } from '../utils';

export default function TemplateCard({ template, isFavorite = false, onToggleFavorite }) {
  const cart = useCart();
  const inCart = cart.has(template.id);
  const discount =
    template.oldPrice && template.oldPrice > template.price && template.price > 0
      ? Math.round((1 - template.price / template.oldPrice) * 100)
      : 0;

  function handleAdd() {
    cart.add(template);
    toast(`«${template.title}» به سبد خرید اضافه شد.`);
  }

  return (
    <article className="card tpl-card">
      <div className="tpl-img">
        <img src={template.imageUrl} alt={template.title} loading="lazy" />
        <span className="badge cat-badge" style={{ background: 'rgba(255,255,255,0.94)' }}>
          {template.category}
        </span>
        {onToggleFavorite && (
          <button
            type="button"
            className={`fav-btn ${isFavorite ? 'active' : ''}`}
            title={isFavorite ? 'حذف از علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی‌ها'}
            aria-label="علاقه‌مندی"
            onClick={() => onToggleFavorite(template)}
          >
            {isFavorite ? '♥' : '♡'}
          </button>
        )}
        {discount > 0 && (
          <span className="badge badge-red" style={{ position: 'absolute', bottom: 12, insetInlineStart: 12 }}>
            {discount.toLocaleString('fa-IR')}٪ تخفیف
          </span>
        )}
      </div>
      <div className="tpl-body">
        <h3>
          <Link to={`/templates/${template.id}`} style={{ color: 'var(--ink)' }}>{template.title}</Link>
        </h3>
        <p>{template.shortDesc}</p>
        <div style={{ display: 'flex', gap: 14, fontSize: 12, color: 'var(--muted)' }}>
          <span>🛒 {(template.sales || 0).toLocaleString('fa-IR')} فروش</span>
          <span>📱 واکنش‌گرا</span>
          <span>🇮🇷 راست‌چین</span>
        </div>
        <div className="tpl-foot">
          <span className="price">
            {template.oldPrice && template.price > 0 && (
              <span className="old">{template.oldPrice.toLocaleString('fa-IR')}</span>
            )}
            {formatPrice(template.price)}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
          <Link to={`/templates/${template.id}`} className="btn btn-outline btn-sm" style={{ flex: 1 }}>
            جزئیات و پیش‌نمایش
          </Link>
          {inCart ? (
            <Link to="/cart" className="btn btn-ghost btn-sm" style={{ flex: 1 }}>در سبد خرید ✓</Link>
          ) : (
            <button type="button" className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={handleAdd}>
              افزودن به سبد
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
