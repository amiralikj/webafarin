export function formatPrice(n) {
  if (n === 0) return 'رایگان';
  return `${Number(n).toLocaleString('fa-IR')} تومان`;
}

export function formatDate(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('fa-IR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '—';
  }
}

export const ORDER_STATUS_FA = {
  pending: 'در انتظار بررسی',
  in_progress: 'در حال طراحی',
  delivered: 'تحویل داده شده',
  pending_payment: 'در انتظار پرداخت',
  paid: 'پرداخت شده',
  cancelled: 'لغو شده',
};

export const PACKAGE_FA = {
  basic: 'پایه',
  pro: 'حرفه‌ای',
  enterprise: 'اختصاصی سازمانی',
  custom: 'مشاوره / سفارشی',
};

export function toast(message, type = 'success') {
  window.dispatchEvent(new CustomEvent('app-toast', { detail: { message, type } }));
}
