export const num = (value, digits = 0) => (value == null || value === '' || Number.isNaN(Number(value)) ? '—' : Number(value).toLocaleString('fa-IR', { maximumFractionDigits: digits }));
export const money = (value) => `${num(value, 2)} تومان`;
export const day = (value) => (value ? new Date(value).toLocaleDateString('fa-IR') : '—');
export const moment = (value) => (value ? new Date(value).toLocaleString('fa-IR') : '—');
export const percent = (value) => `${num(value)}٪`;
