import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, Package } from 'lucide-react';
import { productsApi } from '../../services/api';

const CATEGORIES = ['Electronics', 'Footwear', 'Clothing', 'Food & Beverage', 'Outdoors', 'Sports', 'Home & Office', 'Kitchen', 'Beauty', 'Books', 'Games', 'Accessories', 'Stationery', 'Pets', 'Health', 'Tools', 'Misc', 'Gifts'];

interface FormData {
  name: string; sku: string; description: string;
  category: string; price: string; stock: string; weightKg: string;
}

const cardStyle: React.CSSProperties = {
  background: 'var(--lp-surface)', borderRadius: 'var(--lp-radius-card)',
  padding: 24, boxShadow: 'var(--lp-shadow-card)',
};
const cardTitleStyle: React.CSSProperties = { margin: '0 0 20px', fontSize: 16, fontWeight: 600, color: 'var(--lp-navy)' };
const labelStyle: React.CSSProperties = { display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--lp-navy)', marginBottom: 6 };
const baseInputStyle: React.CSSProperties = { width: '100%', height: 44, border: '1px solid var(--lp-border-input)', borderRadius: 'var(--lp-radius-input)', padding: '0 14px', fontSize: 15, color: 'var(--lp-text)', background: 'var(--lp-surface)', outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit' };
const errorStyle: React.CSSProperties = { margin: '4px 0 0', fontSize: 12, color: 'var(--lp-danger)', display: 'flex', alignItems: 'center', gap: 4 };

export default function AdminProductFormPage() {
  const { id } = useParams<{ id: string }>();
  const isNew = !id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [form, setForm] = useState<FormData>({ name: '', sku: '', description: '', category: '', price: '', stock: '', weightKg: '' });
  const [errors, setErrors] = useState<Partial<FormData>>({});
  const [dirty, setDirty] = useState(false);

  const { data: product } = useQuery({
    queryKey: ['product', id],
    queryFn: () => productsApi.get(id!),
    enabled: !isNew,
  });

  useEffect(() => {
    if (product) {
      setForm({
        name: product.name,
        sku: product.sku,
        description: product.description ?? '',
        category: product.category ?? '',
        price: product.price.toString(),
        stock: product.stock.toString(),
        weightKg: product.weightKg?.toString() ?? '',
      });
    }
  }, [product]);

  const set = (field: keyof FormData, value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
    setDirty(true);
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const validate = (): boolean => {
    const e: Partial<FormData> = {};
    if (!form.name.trim()) e.name = 'Enter a product name.';
    if (!form.sku.trim()) e.sku = 'Enter a SKU.';
    if (!form.category) e.category = 'Choose a category.';
    const price = parseFloat(form.price);
    if (isNaN(price) || price < 0) e.price = 'Enter a price, e.g. 19.99.';
    const stock = parseInt(form.stock, 10);
    if (isNaN(stock) || stock < 0) e.stock = 'Stock must be a whole number, 0 or more.';
    const weight = parseFloat(form.weightKg);
    if (isNaN(weight) || weight <= 0) e.weightKg = 'Enter a weight in kg, e.g. 1.25.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const data = {
        name: form.name.trim(),
        sku: form.sku.trim().toUpperCase(),
        description: form.description.trim() || undefined,
        category: form.category,
        price: parseFloat(form.price),
        stock: parseInt(form.stock, 10),
        weightKg: parseFloat(form.weightKg),
      };
      if (isNew) {
        return productsApi.create(data as Parameters<typeof productsApi.create>[0]);
      }
      return productsApi.update(id!, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      setDirty(false);
      navigate('/admin/products');
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Failed to save product.';
      setErrors({ name: msg });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validate()) saveMutation.mutate();
  };

  const renderField = (name: keyof FormData, label: string, type = 'text', prefix?: string, suffix?: string, hint?: string) => (
    <div>
      <label style={labelStyle}>{label}</label>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        {prefix && <span style={{ position: 'absolute', left: 12, fontSize: 14, color: 'var(--lp-gray-700)', pointerEvents: 'none' }}>{prefix}</span>}
        <input
          type={type}
          value={form[name]}
          onChange={(e) => set(name, e.target.value)}
          style={{
            ...baseInputStyle,
            paddingLeft: prefix ? 26 : 14,
            paddingRight: suffix ? 40 : 14,
            borderColor: errors[name] ? 'var(--lp-danger)' : 'var(--lp-border-input)',
            background: errors[name] ? 'var(--lp-danger-bg)' : 'var(--lp-surface)',
          }}
        />
        {suffix && <span style={{ position: 'absolute', right: 12, fontSize: 13, color: 'var(--lp-gray-700)', pointerEvents: 'none' }}>{suffix}</span>}
      </div>
      {errors[name] && <p style={errorStyle}>{errors[name]}</p>}
      {hint && !errors[name] && <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--lp-gray-500)' }}>{hint}</p>}
    </div>
  );

  const previewPrice = parseFloat(form.price);
  const previewStock = parseInt(form.stock, 10);

  return (
    <div style={{ padding: 32, maxWidth: 1280, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--lp-gray-700)', marginBottom: 20 }}>
        <Link to="/admin/products" style={{ color: 'var(--lp-gray-700)', textDecoration: 'none' }}>Products</Link>
        <ChevronRight size={14} />
        <span style={{ color: 'var(--lp-navy)', fontWeight: 500 }}>{isNew ? 'New product' : (product?.name ?? 'Edit product')}</span>
      </div>

      <h1 style={{ margin: '0 0 28px', fontSize: 28, fontWeight: 500, letterSpacing: '-0.02em', color: 'var(--lp-navy)' }}>
        {isNew ? 'Add product' : 'Edit product'}
      </h1>

      <form onSubmit={handleSubmit}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 24, alignItems: 'start' }}>
          <div style={cardStyle}>
            <h2 style={cardTitleStyle}>Product details</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {renderField('name', 'Name')}
              <div>
                <label style={labelStyle}>Description <span style={{ color: 'var(--lp-gray-500)', fontWeight: 400 }}>(optional)</span></label>
                <textarea
                  value={form.description}
                  onChange={(e) => set('description', e.target.value)}
                  style={{ ...baseInputStyle, height: 120, resize: 'vertical', paddingTop: 10, paddingBottom: 10 }}
                  maxLength={2000}
                />
                <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--lp-gray-500)', textAlign: 'right' }}>{form.description.length} / 2,000</p>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
                {renderField('price', 'Price', 'number', '$')}
                {renderField('stock', 'Stock', 'number', undefined, 'units')}
                {renderField('weightKg', 'Weight', 'number', undefined, 'kg')}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={cardStyle}>
              <h2 style={cardTitleStyle}>Identification</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {renderField('sku', 'SKU', 'text', undefined, undefined, 'Unique. Used to match rows when importing.')}
                <div>
                  <label style={labelStyle}>Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => set('category', e.target.value)}
                    style={{ ...baseInputStyle, borderColor: errors.category ? 'var(--lp-danger)' : 'var(--lp-border-input)' }}
                  >
                    <option value="">Select category…</option>
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  {errors.category && <p style={errorStyle}>{errors.category}</p>}
                </div>
              </div>
            </div>

            <div style={cardStyle}>
              <h2 style={cardTitleStyle}>Preview</h2>
              <div style={{ border: '1px solid var(--lp-border)', borderRadius: 16, padding: 16 }}>
                <div style={{ width: '100%', aspectRatio: '1', borderRadius: 12, background: 'var(--lp-indigo-50)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
                  <Package size={36} color="var(--lp-indigo)" />
                </div>
                {form.category && <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--lp-violet-bright)', marginBottom: 4 }}>{form.category}</div>}
                <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--lp-navy)', marginBottom: 4, minHeight: 20 }}>
                  {form.name || <span style={{ color: 'var(--lp-gray-300)' }}>Product name</span>}
                </div>
                <div style={{ fontWeight: 700, fontSize: 20, color: 'var(--lp-navy)', fontVariantNumeric: 'tabular-nums' }}>
                  {!isNaN(previewPrice) ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(previewPrice) : <span style={{ color: 'var(--lp-gray-300)' }}>$0.00</span>}
                </div>
                {!isNaN(previewStock) && (
                  <div style={{ marginTop: 8, fontSize: 12, color: previewStock === 0 ? 'var(--lp-danger)' : previewStock <= 5 ? 'var(--lp-warning)' : 'var(--lp-success)', fontWeight: 600 }}>
                    {previewStock === 0 ? 'Out of stock' : previewStock <= 5 ? `Only ${previewStock} left` : `${previewStock} in stock`}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div style={{ position: 'sticky', bottom: 0, background: 'var(--lp-surface)', borderTop: '1px solid var(--lp-border)', padding: '16px 0', marginTop: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: 'var(--lp-shadow-sticky)' }}>
          {dirty ? <span style={{ fontSize: 13, color: 'var(--lp-warning)', display: 'flex', alignItems: 'center', gap: 6 }}>● Unsaved changes</span> : <span />}
          <div style={{ display: 'flex', gap: 10 }}>
            <Link to="/admin/products" style={{ display: 'inline-flex', alignItems: 'center', height: 40, padding: '0 20px', borderRadius: 'var(--lp-radius-pill)', background: 'var(--lp-surface)', border: '1px solid var(--lp-border)', color: 'var(--lp-navy)', fontWeight: 500, fontSize: 14, textDecoration: 'none', fontFamily: 'inherit' }}>
              Cancel
            </Link>
            <button type="submit" disabled={saveMutation.isPending} style={{ display: 'inline-flex', alignItems: 'center', height: 40, padding: '0 24px', borderRadius: 'var(--lp-radius-pill)', background: 'var(--lp-indigo)', color: '#fff', fontWeight: 600, fontSize: 14, border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}>
              {saveMutation.isPending ? 'Saving…' : 'Save product'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
