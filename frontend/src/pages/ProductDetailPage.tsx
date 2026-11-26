import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { productsApi } from '../services/api';

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, error } = useQuery({
    queryKey: ['product', id],
    queryFn: () => productsApi.get(id!),
    enabled: !!id,
  });

  if (isLoading) return <p>Loading...</p>;
  if (error || !data) return <p style={{ color: 'red' }}>Product not found.</p>;

  return (
    <div style={{ maxWidth: 600 }}>
      <Link to="/" style={{ color: '#6b7280', textDecoration: 'none', fontSize: '0.875rem' }}>← Back</Link>
      <h1 style={{ marginTop: '0.5rem' }}>{data.name}</h1>
      <p style={{ color: '#6b7280' }}>SKU: {data.sku}</p>
      {data.category && <p>Category: {data.category}</p>}
      <p style={{ fontSize: '1.5rem', fontWeight: 700 }}>${data.price.toFixed(2)}</p>
      <p>{data.description}</p>
      <p>Stock: {data.stock}</p>
      {data.weightKg != null && <p>Weight: {data.weightKg} kg</p>}
      <Link to={`/products/${data.id}/edit`} style={{ display: 'inline-block', marginTop: '1rem', padding: '0.5rem 1rem', background: '#2563eb', color: '#fff', textDecoration: 'none', borderRadius: 6 }}>
        Edit Product
      </Link>
    </div>
  );
}
