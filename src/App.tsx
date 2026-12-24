import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { DashboardPage } from '@/pages/DashboardPage';
import { ProductsPage } from '@/pages/ProductsPage';
import { StockPage } from '@/pages/StockPage';
import { ContractorsPage } from '@/pages/ContractorsPage';
import { SalesPage } from '@/pages/SalesPage';
import { PurchasingPage } from '@/pages/PurchasingPage';
import { DispatchPage } from '@/pages/DispatchPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { SettingsPage } from '@/pages/SettingsPage';

export function App() {
  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/stock" element={<StockPage />} />
          <Route path="/contractors" element={<ContractorsPage />} />
          <Route path="/sales" element={<SalesPage />} />
          <Route path="/purchasing" element={<PurchasingPage />} />
          <Route path="/dispatch" element={<DispatchPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}

export default App;
