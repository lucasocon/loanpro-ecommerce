import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { productsApi, ordersApi, Product } from '../services/api';

export default function ProductsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [orderResult, setOrderResult] = useState<{ id: string; status: string; total: number } | null>(null);
  const [quantities, setQuantities] = useState<Record<string, number>>({});

  const getQty = (productId: string) => quantities[productId] ?? 1;
  const setQty = (productId: string, value: number) =>
    setQuantities((q) => ({ ...q, [productId]: value }));

  const { data, isLoading, error } = useQuery({
    queryKey: ['products', search, category, page],
    queryFn: () => productsApi.search({ q: search || undefined, category: category || undefined, page }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => productsApi.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['products'] }),
  });

  const purchaseMutation = useMutation({
    mutationFn: (product: Product) =>
      ordersApi.create([{ productId: product.id, quantity: getQty(product.id) }]),
    onSuccess: (order) => {
      setOrderResult({ id: order.id, status: order.paymentStatus, total: order.total });
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });

  return (
    <div>
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        <input
          type="text"
          placeholder="Search products..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          style={{ padding: '0.5rem 0.75rem', border: '1px solid #d1d5db', borderRadius: 6, flex: 1, minWidth: 200 }}
        />
        <input
          type="text"
          placeholder="Filter by category..."
          value={category}
          onChange={(e) => { setCategory(e.target.value); setPage(1); }}
          style={{ padding: '0.5rem 0.75rem', border: '1px solid #d1d5db', borderRadius: 6, width: 200 }}
        />
      </div>

      {orderResult && (
        <div style={{ padding: '0.75rem 1rem', marginBottom: '1rem', background: orderResult.status === 'paid' ? '#d1fae5' : '#fee2e2', borderRadius: 6 }}>
          {orderResult.status === 'paid'
            ? `Order confirmed! Total: $${orderResult.total.toFixed(2)} (ID: ${orderResult.id})`
            : 'Payment failed — order cancelled.'}
          <button onClick={() => setOrderResult(null)} style={{ marginLeft: '1rem', background: 'none', border: 'none', cursor: 'pointer' }}>×</button>
        </div>
      )}

      {isLoading && <p>Loading...</p>}
      {error && <p style={{ color: 'red' }}>Error loading products</p>}

      {data && (
        <>
          <p style={{ color: '#6b7280', marginBottom: '1rem' }}>{data.total} products found</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
            {data.items.map((product) => (
              <div key={product.id} style={{ border: '1px solid #e5e7eb', borderRadius: 8, padding: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <h3 style={{ margin: 0, fontSize: '1rem' }}>{product.name}</h3>
                  <span style={{ fontSize: '1.1rem', fontWeight: 600 }}>${product.price.toFixed(2)}</span>
                </div>
                <p style={{ color: '#6b7280', fontSize: '0.85rem', margin: '0.25rem 0' }}>SKU: {product.sku}</p>
                {product.category && (
                  <span style={{ display: 'inline-block', background: '#f3f4f6', padding: '0.1rem 0.5rem', borderRadius: 4, fontSize: '0.8rem', marginBottom: '0.5rem' }}>
                    {product.category}
                  </span>
                )}
                <p style={{ fontSize: '0.875rem', color: '#374151', margin: '0.5rem 0' }}>{product.description}</p>
                <p style={{ fontSize: '0.85rem', color: product.stock > 0 ? '#059669' : '#dc2626', margin: '0.25rem 0' }}>
                  {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
                </p>
                <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem', alignItems: 'center' }}>
                  <input
                    type="number"
                    min={1}
                    max={product.stock}
                    value={getQty(product.id)}
                    onChange={(e) => setQty(product.id, Math.min(product.stock, Math.max(1, parseInt(e.target.value) || 1)))}
                    disabled={product.stock === 0}
                    style={{ width: 52, padding: '0.35rem 0.4rem', border: '1px solid #d1d5db', borderRadius: 5, textAlign: 'center', fontSize: '0.875rem' }}
                  />
                  <button
                    onClick={() => purchaseMutation.mutate(product)}
                    disabled={product.stock === 0 || purchaseMutation.isPending}
                    style={{ flex: 1, padding: '0.4rem', background: '#2563eb', color: '#fff', border: 'none', borderRadius: 5, cursor: product.stock > 0 ? 'pointer' : 'not-allowed', opacity: product.stock === 0 ? 0.5 : 1 }}
                  >
                    Buy
                  </button>
                  <Link to={`/products/${product.id}/edit`} style={{ padding: '0.4rem 0.75rem', border: '1px solid #d1d5db', borderRadius: 5, textDecoration: 'none', color: '#374151', fontSize: '0.875rem' }}>
                    Edit
                  </Link>
                  <button
                    onClick={() => { if (confirm('Delete this product?')) deleteMutation.mutate(product.id); }}
                    style={{ padding: '0.4rem 0.75rem', background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: 5, cursor: 'pointer', fontSize: '0.875rem' }}
                  >
                    Del
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '2rem', justifyContent: 'center' }}>
            <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} style={{ padding: '0.4rem 0.75rem', border: '1px solid #d1d5db', borderRadius: 5, cursor: 'pointer' }}>Prev</button>
            <span style={{ padding: '0.4rem 0.75rem' }}>Page {page} of {Math.ceil(data.total / data.limit) || 1}</span>
            <button onClick={() => setPage((p) => p + 1)} disabled={page >= Math.ceil(data.total / data.limit)} style={{ padding: '0.4rem 0.75rem', border: '1px solid #d1d5db', borderRadius: 5, cursor: 'pointer' }}>Next</button>
          </div>
        </>
      )}
    </div>
  );
}
