import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Package, Minus, Plus, ShoppingCart } from 'lucide-react';
import { productsApi } from '../../services/api';
import type { CartItem } from '../../App';

interface Props { onAddToCart: (item: Omit<CartItem, 'quantity'>) => void; }

export default function ShopProductDetailPage({ onAddToCart }: Props) {
  const { sku } = useParams<{ sku: string }>();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  const { data: products } = useQuery({
    queryKey: ['shop-product-sku', sku],
    queryFn: () => productsApi.search({ q: sku, limit: 20 }),
    enabled: !!sku,
  });
  const product = products?.items.find((p) => p.sku === sku);

  const fmtPrice = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);

  if (!product) return (
    <div style={{ padding: 32, textAlign: 'center' }}>
      <Package size={48} color="var(--lp-gray-300)" style={{ display: 'block', margin: '0 auto 16px' }} />
      <div style={{ fontWeight: 600, fontSize: 18, color: 'var(--lp-navy)', marginBottom: 8 }}>Product not found</div>
      <Link to="/shop" style={{ color: 'var(--lp-violet)', fontSize: 14 }}>Back to shop</Link>
    </div>
  );

  const handleAdd = () => {
    for (let i = 0; i < qty; i++) onAddToCart({ productId: product.id, name: product.name, sku: product.sku, price: product.price, stock: product.stock });
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  return (
    <div style={{ padding: 32, maxWidth: 1280, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--lp-gray-700)', marginBottom: 24 }}>
        <Link to="/shop" style={{ color: 'var(--lp-gray-700)', textDecoration: 'none' }}>Shop</Link>
        <ChevronRight size={14} />
        {product.category && <><span style={{ color: 'var(--lp-gray-700)' }}>{product.category}</span><ChevronRight size={14} /></>}
        <span style={{ color: 'var(--lp-navy)', fontWeight: 500 }}>{product.name}</span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 48, alignItems: 'start' }}>
        <div style={{ width: '100%', aspectRatio: '1', borderRadius: 'var(--lp-radius-card)', background: 'var(--lp-indigo-50)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Package size={80} color="var(--lp-indigo)" />
        </div>
        <div>
          {product.category && <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--lp-violet-bright)', marginBottom: 8 }}>{product.category}</div>}
          <h1 style={{ margin: '0 0 8px', fontSize: 32, fontWeight: 500, letterSpacing: '-0.02em', color: 'var(--lp-navy)' }}>{product.name}</h1>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--lp-gray-700)', marginBottom: 16 }}>{product.sku}</div>
          <div style={{ fontSize: 32, fontWeight: 600, color: 'var(--lp-navy)', fontVariantNumeric: 'tabular-nums', marginBottom: 8 }}>{fmtPrice(product.price)}</div>
          <div style={{ marginBottom: 24, fontSize: 13, fontWeight: 600, color: product.stock === 0 ? 'var(--lp-danger)' : product.stock <= 5 ? 'var(--lp-warning)' : 'var(--lp-success)' }}>
            {product.stock === 0 ? 'Out of stock' : product.stock <= 5 ? `Only ${product.stock} left` : `${product.stock} in stock`}
          </div>
          {product.description && <p style={{ margin: '0 0 24px', fontSize: 15, fontWeight: 500, color: 'var(--lp-gray-700)', lineHeight: 1.6 }}>{product.description}</p>}

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', border: '1px solid var(--lp-border-input)', borderRadius: 9999, overflow: 'hidden', height: 44 }}>
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} style={{ width: 44, height: 44, border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--lp-gray-700)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Minus size={16} /></button>
              <span style={{ width: 40, textAlign: 'center', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{qty}</span>
              <button onClick={() => setQty((q) => Math.min(product.stock, q + 1))} disabled={qty >= product.stock} style={{ width: 44, height: 44, border: 'none', background: 'transparent', cursor: qty < product.stock ? 'pointer' : 'not-allowed', color: qty < product.stock ? 'var(--lp-gray-700)' : 'var(--lp-gray-300)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Plus size={16} /></button>
            </div>
            <button onClick={handleAdd} disabled={product.stock === 0} style={{ flex: 1, height: 44, borderRadius: 'var(--lp-radius-pill)', background: added ? 'var(--lp-success)' : 'var(--lp-indigo)', color: '#fff', fontWeight: 600, fontSize: 15, border: 'none', cursor: product.stock > 0 ? 'pointer' : 'not-allowed', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, transition: 'background 300ms', fontFamily: 'inherit' }}>
              <ShoppingCart size={18} />
              {added ? 'Added!' : 'Add to cart'}
            </button>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            {[['SKU', product.sku], ['Category', product.category || '—'], ['Weight', product.weightKg ? `${product.weightKg} kg` : '—']].map(([k, v]) => (
              <tr key={k} style={{ borderBottom: '1px solid var(--lp-border)' }}>
                <td style={{ padding: '10px 0', fontWeight: 600, color: 'var(--lp-navy)', width: 120 }}>{k}</td>
                <td style={{ padding: '10px 0', color: 'var(--lp-gray-700)', fontFamily: k === 'SKU' ? 'var(--font-mono)' : 'inherit', fontSize: k === 'SKU' ? 12 : 13 }}>{v}</td>
              </tr>
            ))}
          </table>
        </div>
      </div>
    </div>
  );
}
