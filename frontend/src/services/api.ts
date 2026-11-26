import axios from 'axios';

const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '',
});

export interface Product {
  id: string;
  name: string;
  sku: string;
  description: string | null;
  category: string | null;
  price: number;
  stock: number;
  weightKg: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedProducts {
  items: Product[];
  total: number;
  page: number;
  limit: number;
}

export interface Order {
  id: string;
  status: string;
  total: number;
  paymentStatus: string;
  items: Array<{
    id: string;
    productId: string;
    productName: string;
    quantity: number;
    priceAtPurchase: number;
  }>;
  createdAt: string;
}

export interface ImportJob {
  id: string;
  filename: string;
  status: string;
  totalRows: number;
  importedRows: number;
  failedRows: number;
  errors: Array<{
    rowNumber: number;
    field: string | null;
    rawValue: string | null;
    message: string;
  }>;
  createdAt: string;
  completedAt: string | null;
}

export const productsApi = {
  search: (params: Record<string, string | number | undefined>) =>
    http.get<PaginatedProducts>('/api/v1/products', { params }).then((r) => r.data),

  get: (id: string) =>
    http.get<Product>(`/api/v1/products/${id}`).then((r) => r.data),

  create: (data: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>) =>
    http.post<Product>('/api/v1/products', data).then((r) => r.data),

  update: (id: string, data: Partial<Product>) =>
    http.put<Product>(`/api/v1/products/${id}`, data).then((r) => r.data),

  delete: (id: string) =>
    http.delete(`/api/v1/products/${id}`),

  import: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return http.post<{ jobId: string; status: string; message: string }>('/api/v1/products/import', form).then((r) => r.data);
  },

  getImportJob: (jobId: string) =>
    http.get<ImportJob>(`/api/v1/products/import/${jobId}`).then((r) => r.data),
};

export const ordersApi = {
  create: (items: Array<{ productId: string; quantity: number }>) =>
    http.post<Order>('/api/v1/orders', { items }).then((r) => r.data),

  get: (id: string) =>
    http.get<Order>(`/api/v1/orders/${id}`).then((r) => r.data),
};
