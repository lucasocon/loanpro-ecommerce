export interface Product {
  id: string;
  name: string;
  sku: string;
  description: string | null;
  category: string | null;
  price: number;
  stock: number;
  weightKg: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateProductInput {
  name: string;
  sku: string;
  description?: string;
  category?: string;
  price: number;
  stock: number;
  weightKg?: number;
}

export interface UpdateProductInput {
  name?: string;
  description?: string;
  category?: string;
  price?: number;
  stock?: number;
  weightKg?: number;
}
