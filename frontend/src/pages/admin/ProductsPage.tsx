import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Upload, Pencil, Trash2, Search, X, Package } from 'lucide-react';
import { productsApi, type Product } from '../../services/api';

function StockBadge({ stock }: { stock: number }) {
  if (stock === 0) return <span style={badgeStyle('#FEF3F2', '#B42318')}>Out of stock</span>;
  if (stock <= 5) return <span style={badgeStyle('#FFFAEB', '#B54708')}>Low stock</span>;
  return <span style={badgeStyle('#ECFDF3', '#067647')}>In stock</span>;
}

function badgeStyle(bg: string, color: string): React.CSSProperties {
  return {
    display: 'inline-flex', alignItems: 'center', gap: 4,
    padding: '0 8px', height: 22, borderRadius: 9999,
    background: bg, color, fontSize: 12, fontWeight: 600,
  };
}

const CATEGORIES = ['Electronics', 'Footwear', 'Clothing', 'Food & Beverage', 'Outdoors', 'Sports', 'Home & Office', 'Kitchen', 'Beauty', 'Books', 'Games', 'Accessories', 'Stationery', 'Pets', 'Health', 'Tools', 'Misc', 'Gifts'];

const inputStyle: React.CSSProperties = {
  height: 36, border: '1px solid var(--lp-border-input)', borderRadius: 'var(--lp-radius-input)',
  background: 'var(--lp-surface)', padding: '0 12px', fontSize: 13,
  color: 'var(--lp-text)', outline: 'none', fontFamily: 'inherit',
};

const primaryBtnStyle: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: 6,
  height: 36, padding: '0 16px', borderRadius: 'var(--lp-radius-pill)',
  background: 'var(--lp-indigo)', color: '#fff', fontWeight: 600, fontSize: 13,
  border: 'none', cursor: 'pointer', textDecoration: 'none', fontFamily: 'inherit',
};

const secondaryBtnStyle: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: 6,
  height: 36, padding: '0 16px', borderRadius: 'var(--lp-radius-pill)',
  background: 'var(--lp-surface)', color: 'var(--lp-navy)', fontWeight: 500, fontSize: 13,
  border: '1px solid var(--lp-border)', cursor: 'pointer', textDecoration: 'none', fontFamily: 'inherit',
};

const ghostBtnStyle: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: 4,
  height: 32, padding: '0 12px', background: 'transparent',
  color: 'var(--lp-violet)', fontWeight: 600, fontSize: 13,
  border: 'none', cursor: 'pointer', borderRadius: 8, fontFamily: 'inherit',
};

const iconBtnStyle: React.CSSProperties = {
  width: 32, height: 32, borderRadius: 8, border: 'none',
  background: 'transparent', cursor: 'pointer', color: 'var(--lp-gray-700)',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
};

function thStyle(rightAlign: boolean): React.CSSProperties {
  return {
    padding: '10px 16px', textAlign: rightAlign ? 'right' : 'left',
    fontSize: 11, fontWeight: 600, letterSpacing: '0.04em',
    textTransform: 'uppercase', color: 'var(--lp-gray-700)',
    borderBottom: '1px solid var(--lp-border)', whiteSpace: 'nowrap',
  };
}

export default function AdminProductsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-products', search, category, page],
    queryFn: () => {
      const params: Record<string, string | number | undefined> = { page, limit: 25 };
      if (search) params.q = search;
      if (category) params.category = category;
      return productsApi.search(params);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => productsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      setDeleteTarget(null);
    },
  });

  const totalPages = data ? Math.ceil(data.total / 25) : 1;
  const fmt = (n: number) => new Intl.NumberFormat('en-US').format(n);
  const fmtPrice = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);

  return (
    <div style={{ padding: 32, maxWidth: 1280, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 28, fontWeight: 500, letterSpacing: '-0.02em', color: 'var(--lp-navy)' }}>Products</h1>
          {data && <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--lp-gray-700)' }}>{fmt(data.total)} products</p>}
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link to="/admin/import" style={secondaryBtnStyle}><Upload size={15} /> Import CSV</Link>
          <Link to="/admin/products/new" style={primaryBtnStyle}><Plus size={15} /> Add product</Link>
        </div>
      </div>

      <div style={{ background: 'var(--lp-surface)', borderRadius: 'var(--lp-radius-card)', boxShadow: 'var(--lp-shadow-card)', overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--lp-border)', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
            <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--lp-gray-500)' }} />
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search by name, SKU or description…" style={{ ...inputStyle, paddingLeft: 38, width: '100%' }} />
          </div>
          <select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} style={inputStyle}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          {(search || category) && (
            <button onClick={() => { setSearch(''); setCategory(''); setPage(1); }} style={{ ...ghostBtnStyle, display: 'flex', alignItems: 'center', gap: 4 }}>
              <X size={13} /> Clear
            </button>
          )}
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#FBFBFB' }}>
                {['Product', 'SKU', 'Category', 'Price', 'Stock', 'Weight', ''].map((h) => (
                  <th key={h} style={thStyle(h === 'Price' || h === 'Stock' || h === 'Weight')}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading && Array.from({ length: 8 }).map((_, i) => (
                <tr key={i}>
                  {Array.from({ length: 7 }).map((__, j) => (
                    <td key={j} style={{ padding: '14px 16px' }}>
                      <div style={{ height: 16, background: 'var(--lp-gray-100)', borderRadius: 6, width: j === 0 ? '80%' : '60%' }} />
                    </td>
                  ))}
                </tr>
              ))}
              {!isLoading && data?.items.map((p) => (
                <tr
                  key={p.id}
                  onClick={() => navigate(`/admin/products/${p.id}`)}
                  style={{ borderBottom: '1px solid var(--lp-border)', cursor: 'pointer', transition: 'background 100ms' }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--lp-gray-100)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = '')}
                >
                  <td style={{ padding: '14px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ width: 40, height: 40, borderRadius: 8, background: 'var(--lp-indigo-50)', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Package size={18} color="var(--lp-indigo)" />
                      </div>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--lp-navy)' }}>{p.name}</div>
                        {p.description && <div style={{ fontSize: 12, color: 'var(--lp-gray-700)', marginTop: 2, maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.description}</div>}
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '14px 16px', fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--lp-gray-700)', fontWeight: 500 }}>{p.sku}</td>
                  <td style={{ padding: '14px 16px' }}>
                    {p.category && <span style={badgeStyle('var(--lp-indigo-50)', 'var(--lp-indigo)')}>{p.category}</span>}
                  </td>
                  <td style={{ padding: '14px 16px', textAlign: 'right', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{fmtPrice(p.price)}</td>
                  <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                      <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{fmt(p.stock)}</span>
                      <StockBadge stock={p.stock} />
                    </div>
                  </td>
                  <td style={{ padding: '14px 16px', textAlign: 'right', color: 'var(--lp-gray-700)', fontVariantNumeric: 'tabular-nums' }}>
                    {p.weightKg != null ? `${p.weightKg} kg` : '—'}
                  </td>
                  <td style={{ padding: '14px 8px', textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                    <div style={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
                      <button onClick={() => navigate(`/admin/products/${p.id}`)} style={iconBtnStyle} title="Edit"><Pencil size={15} /></button>
                      <button onClick={() => setDeleteTarget(p)} style={{ ...iconBtnStyle, color: 'var(--lp-danger)' }} title="Delete"><Trash2 size={15} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {!isLoading && data?.items.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ padding: '64px 24px', textAlign: 'center' }}>
                    <Package size={40} color="var(--lp-gray-300)" style={{ display: 'block', margin: '0 auto 12px' }} />
                    <div style={{ fontWeight: 600, fontSize: 16, color: 'var(--lp-navy)', marginBottom: 6 }}>
                      {search || category ? 'No products match your filters' : 'No products yet'}
                    </div>
                    <div style={{ color: 'var(--lp-gray-700)', fontSize: 14, marginBottom: 16 }}>
                      {search || category ? 'Try removing a filter or searching for something else.' : 'Add your first product or import a CSV to get started.'}
                    </div>
                    {!search && !category && (
                      <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
                        <Link to="/admin/products/new" style={primaryBtnStyle}><Plus size={15} /> Add product</Link>
                        <Link to="/admin/import" style={secondaryBtnStyle}><Upload size={15} /> Import CSV</Link>
                      </div>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {data && data.total > 25 && (
          <div style={{ padding: '12px 20px', borderTop: '1px solid var(--lp-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 13, color: 'var(--lp-gray-700)' }}>
              Showing {((page - 1) * 25) + 1}–{Math.min(page * 25, data.total)} of {fmt(data.total)}
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} style={secondaryBtnStyle}>Prev</button>
              <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages} style={secondaryBtnStyle}>Next</button>
            </div>
          </div>
        )}
      </div>

      {deleteTarget && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(16,16,42,.48)', backdropFilter: 'blur(2px)', zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <div style={{ background: 'var(--lp-surface)', borderRadius: 'var(--lp-radius-card)', padding: 28, maxWidth: 480, width: '100%', boxShadow: 'var(--lp-shadow-modal)' }}>
            <h2 style={{ margin: '0 0 8px', fontSize: 20, fontWeight: 500, color: 'var(--lp-navy)' }}>Delete "{deleteTarget.name}"?</h2>
            <p style={{ margin: '0 0 24px', color: 'var(--lp-gray-700)', fontSize: 14 }}>This removes the product from the catalog. Past orders keep their line items.</p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button onClick={() => setDeleteTarget(null)} style={secondaryBtnStyle}>Cancel</button>
              <button
                onClick={() => deleteMutation.mutate(deleteTarget.id)}
                disabled={deleteMutation.isPending}
                style={{ ...primaryBtnStyle, background: '#D92D20', textDecoration: 'none' }}
              >
                {deleteMutation.isPending ? 'Deleting…' : 'Delete product'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
