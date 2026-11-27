import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Search, ShoppingCart, Package } from 'lucide-react';
import { productsApi, type Product } from '../../services/api';
import type { CartItem } from '../../App';

interface Props {
  onAddToCart: (item: Omit<CartItem, 'quantity'>) => void;
}

function ProductCard({ product, onAddToCart }: { product: Product; onAddToCart: Props['onAddToCart'] }) {
  const navigate = useNavigate();
  const fmtPrice = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);

  return (
    <div
      style={{ background: 'var(--lp-surface)', borderRadius: 'var(--lp-radius-card)', padding: 16, border: '1px solid transparent', cursor: 'pointer', transition: 'all 150ms ease-out' }}
      onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--lp-indigo-100)'; e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = 'var(--lp-shadow-card)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'transparent'; e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}
      onClick={() => navigate(`/shop/products/${product.sku}`)}
    >
      <div style={{ width: '100%', aspectRatio: '1', borderRadius: 'var(--lp-radius-sm)', background: 'var(--lp-indigo-50)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12, opacity: product.stock === 0 ? 0.6 : 1 }}>
        <Package size={40} color="var(--lp-indigo)" />
      </div>

      {product.category && (
        <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--lp-violet-bright)', marginBottom: 4 }}>{product.category}</div>
      )}

      <h3 style={{ margin: '0 0 8px', fontSize: 15, fontWeight: 700, color: 'var(--lp-navy)', lineHeight: 1.3, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{product.name}</h3>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--lp-navy)', fontVariantNumeric: 'tabular-nums' }}>{fmtPrice(product.price)}</div>
          {product.stock === 0 ? (
            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--lp-danger)' }}>Out of stock</span>
          ) : product.stock <= 5 ? (
            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--lp-warning)' }}>Only {product.stock} left</span>
          ) : (
            <span style={{ fontSize: 11, color: 'var(--lp-success)', fontWeight: 600 }}>In stock</span>
          )}
        </div>
        <button
          disabled={product.stock === 0}
          onClick={(e) => {
            e.stopPropagation();
            onAddToCart({ productId: product.id, name: product.name, sku: product.sku, price: product.price, stock: product.stock });
          }}
          style={{ width: 40, height: 40, borderRadius: '50%', border: 'none', background: product.stock === 0 ? 'var(--lp-gray-200)' : 'var(--lp-indigo)', color: '#fff', cursor: product.stock === 0 ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transition: 'background 150ms' }}
          title={product.stock === 0 ? 'Out of stock' : 'Add to cart'}
        >
          <ShoppingCart size={18} />
        </button>
      </div>
    </div>
  );
}

export default function StorefrontPage({ onAddToCart }: Props) {
  const [search, setSearch] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['shop-products', submitted, category, page],
    queryFn: () => productsApi.search({ q: submitted || undefined, category: category || undefined, page, limit: 24 }),
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(search);
    setPage(1);
  };

  const CATS = ['Electronics', 'Footwear', 'Sports', 'Home & Office', 'Kitchen', 'Outdoors', 'Beauty', 'Books', 'Games'];

  return (
    <div>
      <div style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0) 20%, rgba(219,229,247,.6) 100%), var(--lp-bg)', padding: '64px 32px 40px', textAlign: 'center' }}>
        <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--lp-violet-bright)', marginBottom: 12 }}>LOANPRO COMMERCE</div>
        <h1 style={{ margin: '0 0 24px', fontSize: 'clamp(2rem, 5vw, 2.5rem)', fontWeight: 500, letterSpacing: '-0.03em', color: 'var(--lp-navy)', lineHeight: 1.1 }}>
          Find what you <span style={{ color: 'var(--lp-violet)' }}>need</span>
        </h1>
        <form onSubmit={handleSearch} style={{ maxWidth: 560, margin: '0 auto 24px', position: 'relative' }}>
          <Search size={20} style={{ position: 'absolute', left: 18, top: '50%', transform: 'translateY(-50%)', color: 'var(--lp-gray-500)', pointerEvents: 'none' }} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products…"
            style={{ width: '100%', height: 56, borderRadius: 'var(--lp-radius-pill)', border: '1px solid var(--lp-border-input)', paddingLeft: 52, paddingRight: 20, fontSize: 16, color: 'var(--lp-text)', background: 'var(--lp-surface)', outline: 'none', boxShadow: 'var(--lp-shadow-card)', fontFamily: 'inherit', boxSizing: 'border-box' }}
          />
        </form>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
          {CATS.map((c) => (
            <button key={c} onClick={() => { setCategory(category === c ? '' : c); setPage(1); }}
              style={{ height: 32, padding: '0 14px', borderRadius: 'var(--lp-radius-pill)', border: '1px solid', borderColor: category === c ? 'var(--lp-indigo)' : 'var(--lp-border)', background: category === c ? 'var(--lp-indigo-50)' : 'var(--lp-surface)', color: category === c ? 'var(--lp-indigo)' : 'var(--lp-gray-700)', fontSize: 13, fontWeight: 500, cursor: 'pointer', fontFamily: 'inherit', transition: 'all 150ms' }}>
              {c}
            </button>
          ))}
        </div>
      </div>

      <div style={{ maxWidth: 1280, margin: '0 auto', padding: '24px 32px' }}>
        {(submitted || category) && data && (
          <div style={{ marginBottom: 16, fontSize: 14, color: 'var(--lp-gray-700)' }}>
            {new Intl.NumberFormat('en-US').format(data.total)} result{data.total !== 1 ? 's' : ''}{submitted ? ` for "${submitted}"` : ''}
            <button onClick={() => { setSearch(''); setSubmitted(''); setCategory(''); setPage(1); }} style={{ marginLeft: 10, background: 'none', border: 'none', color: 'var(--lp-violet)', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>Clear</button>
          </div>
        )}

        {isLoading ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 24 }}>
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} style={{ background: 'var(--lp-surface)', borderRadius: 'var(--lp-radius-card)', padding: 16 }}>
                <div style={{ width: '100%', aspectRatio: '1', background: 'var(--lp-gray-100)', borderRadius: 8, marginBottom: 12 }} />
                <div style={{ height: 14, background: 'var(--lp-gray-100)', borderRadius: 6, marginBottom: 8, width: '70%' }} />
                <div style={{ height: 20, background: 'var(--lp-gray-100)', borderRadius: 6, width: '40%' }} />
              </div>
            ))}
          </div>
        ) : data?.items.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '64px 24px' }}>
            <Package size={48} color="var(--lp-gray-300)" style={{ display: 'block', margin: '0 auto 16px' }} />
            <div style={{ fontWeight: 600, fontSize: 18, color: 'var(--lp-navy)', marginBottom: 8 }}>
              {submitted ? `No results for "${submitted}"` : 'No products available'}
            </div>
            <div style={{ color: 'var(--lp-gray-700)', fontSize: 14 }}>Check the spelling or try a broader term.</div>
          </div>
        ) : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 24 }}>
              {data?.items.map((p) => <ProductCard key={p.id} product={p} onAddToCart={onAddToCart} />)}
            </div>
            {data && data.total > 24 && (
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 32 }}>
                <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} style={{ height: 36, padding: '0 16px', borderRadius: 'var(--lp-radius-pill)', border: '1px solid var(--lp-border)', background: 'var(--lp-surface)', color: 'var(--lp-navy)', fontSize: 13, fontWeight: 500, cursor: 'pointer', fontFamily: 'inherit' }}>Prev</button>
                <span style={{ lineHeight: '36px', fontSize: 13, color: 'var(--lp-gray-700)' }}>Page {page} of {Math.ceil(data.total / 24)}</span>
                <button onClick={() => setPage((p) => p + 1)} disabled={page >= Math.ceil(data.total / 24)} style={{ height: 36, padding: '0 16px', borderRadius: 'var(--lp-radius-pill)', border: '1px solid var(--lp-border)', background: 'var(--lp-surface)', color: 'var(--lp-navy)', fontSize: 13, fontWeight: 500, cursor: 'pointer', fontFamily: 'inherit' }}>Next</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
