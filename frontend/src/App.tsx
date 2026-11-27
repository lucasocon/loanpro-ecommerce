import { Routes, Route, Navigate } from 'react-router-dom';
import { useState } from 'react';
import AppShell from './components/AppShell';

import AdminProductsPage from './pages/admin/ProductsPage';
import AdminProductFormPage from './pages/admin/ProductFormPage';
import AdminImportPage from './pages/admin/ImportPage';

import StorefrontPage from './pages/shop/StorefrontPage';
import ShopProductDetailPage from './pages/shop/ProductDetailPage';
import CartPage from './pages/shop/CartPage';
import CheckoutPage from './pages/shop/CheckoutPage';
import OrderConfirmationPage from './pages/shop/OrderConfirmationPage';

export type Role = 'admin' | 'shop';

export interface CartItem {
  productId: string;
  name: string;
  sku: string;
  price: number;
  quantity: number;
  stock: number;
}

export default function App() {
  const [role, setRole] = useState<Role>('shop');
  const [cart, setCart] = useState<CartItem[]>([]);

  const addToCart = (item: Omit<CartItem, 'quantity'>) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === item.productId);
      if (existing) {
        return prev.map((i) =>
          i.productId === item.productId
            ? { ...i, quantity: Math.min(i.quantity + 1, item.stock) }
            : i
        );
      }
      return [...prev, { ...item, quantity: 1 }];
    });
  };

  const updateCartItem = (productId: string, quantity: number) => {
    setCart((prev) =>
      quantity === 0
        ? prev.filter((i) => i.productId !== productId)
        : prev.map((i) => (i.productId === productId ? { ...i, quantity } : i))
    );
  };

  const clearCart = () => setCart([]);
  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <AppShell role={role} onRoleChange={setRole} cartCount={cartCount}>
      <Routes>
        <Route path="/" element={<Navigate to={role === 'admin' ? '/admin/products' : '/shop'} replace />} />

        <Route path="/admin/products" element={<AdminProductsPage />} />
        <Route path="/admin/products/new" element={<AdminProductFormPage />} />
        <Route path="/admin/products/:id" element={<AdminProductFormPage />} />
        <Route path="/admin/import" element={<AdminImportPage />} />

        <Route path="/shop" element={<StorefrontPage onAddToCart={addToCart} />} />
        <Route path="/shop/products/:sku" element={<ShopProductDetailPage onAddToCart={addToCart} />} />
        <Route path="/shop/cart" element={<CartPage cart={cart} onUpdate={updateCartItem} />} />
        <Route path="/shop/checkout" element={<CheckoutPage cart={cart} onOrderPlaced={clearCart} />} />
        <Route path="/shop/orders/:id" element={<OrderConfirmationPage />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}
