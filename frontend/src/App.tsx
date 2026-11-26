import { Routes, Route, Link } from 'react-router-dom';
import ProductsPage from './pages/ProductsPage';
import ProductDetailPage from './pages/ProductDetailPage';
import CreateProductPage from './pages/CreateProductPage';
import EditProductPage from './pages/EditProductPage';
import ImportPage from './pages/ImportPage';

export default function App() {
  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 1200, margin: '0 auto', padding: '0 1rem' }}>
      <nav style={{ display: 'flex', gap: '1rem', padding: '1rem 0', borderBottom: '1px solid #e5e7eb' }}>
        <Link to="/" style={{ fontWeight: 600, fontSize: '1.1rem', textDecoration: 'none', color: '#111' }}>
          E-Commerce
        </Link>
        <Link to="/" style={{ color: '#6b7280', textDecoration: 'none' }}>Products</Link>
        <Link to="/import" style={{ color: '#6b7280', textDecoration: 'none' }}>Import CSV</Link>
        <Link to="/products/new" style={{ color: '#6b7280', textDecoration: 'none' }}>Add Product</Link>
      </nav>
      <main style={{ padding: '2rem 0' }}>
        <Routes>
          <Route path="/" element={<ProductsPage />} />
          <Route path="/products/new" element={<CreateProductPage />} />
          <Route path="/products/:id" element={<ProductDetailPage />} />
          <Route path="/products/:id/edit" element={<EditProductPage />} />
          <Route path="/import" element={<ImportPage />} />
        </Routes>
      </main>
    </div>
  );
}
