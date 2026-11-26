import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { productsApi } from '../services/api';

export default function CreateProductPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ name: '', sku: '', description: '', category: '', price: '', stock: '', weightKg: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const mutation = useMutation({
    mutationFn: () =>
      productsApi.create({
        name: form.name,
        sku: form.sku,
        description: form.description || null,
        category: form.category || null,
        price: parseFloat(form.price),
        stock: parseInt(form.stock, 10),
        weightKg: form.weightKg ? parseFloat(form.weightKg) : null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      navigate('/');
    },
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { error?: string } } };
      setErrors({ form: e?.response?.data?.error ?? 'Failed to create product' });
    },
  });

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
      <h1>Add Product</h1>
      {errors.form && <p style={{ color: 'red' }}>{errors.form}</p>}
      <form onSubmit={(e) => { e.preventDefault(); mutation.mutate(); }}>
        {field('name', 'Name *')}
        {field('sku', 'SKU *')}
        {field('description', 'Description')}
        {field('category', 'Category')}
        {field('price', 'Price *', 'number')}
        {field('stock', 'Stock *', 'number')}
        {field('weightKg', 'Weight (kg)', 'number')}
        <button type="submit" disabled={mutation.isPending} style={{ padding: '0.5rem 1.5rem', background: '#2563eb', color: '#fff', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 600 }}>
          {mutation.isPending ? 'Saving...' : 'Create Product'}
        </button>
      </form>
    </div>
  );
}
