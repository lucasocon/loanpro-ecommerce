import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { productsApi } from '../services/api';

export default function EditProductPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ name: '', description: '', category: '', price: '', stock: '', weightKg: '' });

  const { data } = useQuery({
    queryKey: ['product', id],
    queryFn: () => productsApi.get(id!),
    enabled: !!id,
  });

  useEffect(() => {
    if (data) {
      setForm({
        name: data.name,
        description: data.description ?? '',
        category: data.category ?? '',
        price: data.price.toString(),
        stock: data.stock.toString(),
        weightKg: data.weightKg?.toString() ?? '',
      });
    }
  }, [data]);

  const mutation = useMutation({
    mutationFn: () =>
      productsApi.update(id!, {
        name: form.name,
        description: form.description || undefined,
        category: form.category || undefined,
        price: parseFloat(form.price),
        stock: parseInt(form.stock, 10),
        weightKg: form.weightKg ? parseFloat(form.weightKg) : undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['product', id] });
      navigate('/');
    },
  });

  if (!data) return <p>Loading...</p>;

  const field = (name: keyof typeof form, label: string, type = 'text') => (
    <div style={{ marginBottom: '1rem' }}>
      <label style={{ display: 'block', marginBottom: '0.25rem', fontWeight: 500 }}>{label}</label>
      <input
        type={type}
        value={form[name]}
        onChange={(e) => setForm((f) => ({ ...f, [name]: e.target.value }))}
        style={{ width: '100%', padding: '0.5rem 0.75rem', border: '1px solid #d1d5db', borderRadius: 6, boxSizing: 'border-box' }}
      />
    </div>
  );

  return (
    <div style={{ maxWidth: 500 }}>
      <h1>Edit Product</h1>
      <p style={{ color: '#6b7280', fontSize: '0.875rem' }}>SKU: {data.sku}</p>
      <form onSubmit={(e) => { e.preventDefault(); mutation.mutate(); }}>
        {field('name', 'Name')}
        {field('description', 'Description')}
        {field('category', 'Category')}
        {field('price', 'Price', 'number')}
        {field('stock', 'Stock', 'number')}
        {field('weightKg', 'Weight (kg)', 'number')}
        <button type="submit" disabled={mutation.isPending} style={{ padding: '0.5rem 1.5rem', background: '#2563eb', color: '#fff', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 600 }}>
          {mutation.isPending ? 'Saving...' : 'Save Changes'}
        </button>
      </form>
    </div>
  );
}
