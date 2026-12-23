import { Loader2 } from 'lucide-react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { DemoCrudModule } from './components/DemoCrudModule';
import { DemoDemandView } from './components/DemoDemandView';
import { DemoReportView } from './components/DemoReportView';
import { ToastContainer } from './components/ToastContainer';
import { PORTAL_CONFIGS } from './config/portalConfig';
import { AppDataProvider } from './hooks/useAppData';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { ToastProvider } from './hooks/useToast';
import { PortalLayout } from './layouts/PortalLayout';
import { DemandPredictionPage } from './pages/DemandPredictionPage';
import { FoodsPage } from './pages/FoodsPage';
import { HistoryPage } from './pages/HistoryPage';
import { InventoryPage } from './pages/InventoryPage';
import { PortalSelection } from './pages/PortalSelection';
import { PreparationPage } from './pages/PreparationPage';
import { ProfilePage } from './pages/ProfilePage';
import { ReportsPage } from './pages/ReportsPage';
import { SalesPage } from './pages/SalesPage';
import { SettingsPage } from './pages/SettingsPage';
import { WastePage } from './pages/WastePage';
import { CanteenDashboard } from './pages/canteen/CanteenDashboard';
import { CanteenLogin } from './pages/canteen/CanteenLogin';
import { PreparationRecommendations } from './pages/canteen/PreparationRecommendations';
import { HostelDashboard } from './pages/hostel/HostelDashboard';
import { HostelLogin } from './pages/hostel/HostelLogin';
import { MealSlotManagement } from './pages/hostel/MealSlotManagement';
import { StudentMeals } from './pages/hostel/StudentMeals';
import { CustomerOrders } from './pages/restaurant/CustomerOrders';
import { IngredientInventory } from './pages/restaurant/IngredientInventory';
import { KitchenPreparation } from './pages/restaurant/KitchenPreparation';
import { RestaurantDashboard } from './pages/restaurant/RestaurantDashboard';
import { RestaurantLogin } from './pages/restaurant/RestaurantLogin';
import { ExpiryMonitoring } from './pages/retailer/ExpiryMonitoring';
import { RetailerDashboard } from './pages/retailer/RetailerDashboard';
import { RetailerLogin } from './pages/retailer/RetailerLogin';
import { SurplusManagement } from './pages/retailer/SurplusManagement';
import type { OrganizationType } from './types';
import { isDemoPortalActive } from './utils/demoSession';

function PortalGuard({ expectedPortal }: { expectedPortal: OrganizationType }) {
  const { user } = useAuth();
  const isLive = Boolean(user && user.organization_type === expectedPortal);
  const hasDemoAccess = isDemoPortalActive(expectedPortal);

  // Require either a real JWT session for this portal OR an explicit Demo Preview entry
  if (!isLive && !hasDemoAccess) {
    return <Navigate to={`/${expectedPortal}/login`} replace />;
  }

  const portal = PORTAL_CONFIGS[expectedPortal];

  return (
    <PortalLayout portalType={expectedPortal} isLiveWorkspace={isLive}>
      <Routes>
        <Route
          path="dashboard"
          element={
            expectedPortal === 'canteen' ? (
              <CanteenDashboard isLiveWorkspace={isLive} />
            ) : expectedPortal === 'hostel' ? (
              <HostelDashboard isLiveWorkspace={isLive} />
            ) : expectedPortal === 'restaurant' ? (
              <RestaurantDashboard isLiveWorkspace={isLive} />
            ) : (
              <RetailerDashboard isLiveWorkspace={isLive} />
            )
          }
        />

        {/* CANTEEN ROUTES */}
        {expectedPortal === 'canteen' && (
          <>
            <Route
              path="meals"
              element={
                isLive ? (
                  <FoodsPage />
                ) : (
                  <DemoCrudModule
                    title="Daily Meal Management"
                    subtitle="Add canteen food items, prices, prepared quantities, and track remaining meals."
                    accentHex={portal.theme.hex}
                    columns={[
                      { key: 'name', label: 'Meal Item' },
                      { key: 'category', label: 'Slot' },
                      { key: 'price', label: 'Price (₹)' },
                      { key: 'prepared', label: 'Prepared' },
                      { key: 'sold', label: 'Sold' },
                      { key: 'status', label: 'Status', isBadge: true },
                    ]}
                    initialRows={[
                      { id: 'c1', name: 'Idli', category: 'Breakfast', price: 30, prepared: 220, sold: 212, status: 'Available' },
                      { id: 'c2', name: 'Veg Meals', category: 'Lunch', price: 65, prepared: 300, sold: 282, status: 'Available' },
                      { id: 'c3', name: 'Biryani', category: 'Lunch', price: 110, prepared: 190, sold: 187, status: 'Available' },
                    ]}
                    addFields={[
                      { key: 'name', label: 'Meal Name' },
                      { key: 'category', label: 'Slot', placeholder: 'Breakfast / Lunch' },
                      { key: 'price', label: 'Price (₹)', type: 'number' },
                      { key: 'prepared', label: 'Prepared', type: 'number' },
                      { key: 'sold', label: 'Sold', type: 'number' },
                      { key: 'status', label: 'Status', placeholder: 'Available' },
                    ]}
                  />
                )
              }
            />
            <Route path="recommendations" element={<PreparationRecommendations isLiveWorkspace={isLive} />} />
            <Route path="foods" element={isLive ? <FoodsPage /> : <Navigate to="/canteen/meals" replace />} />
            <Route path="preparation" element={isLive ? <PreparationPage /> : <Navigate to="/canteen/meals" replace />} />
            <Route path="sales" element={isLive ? <SalesPage /> : <Navigate to="/canteen/reports" replace />} />
            <Route path="history" element={isLive ? <HistoryPage /> : <Navigate to="/canteen/reports" replace />} />
          </>
        )}

        {/* HOSTEL ROUTES */}
        {expectedPortal === 'hostel' && (
          <>
            <Route path="students" element={<StudentMeals isLiveWorkspace={isLive} />} />
            <Route path="breakfast" element={<MealSlotManagement slot="Breakfast" isLiveWorkspace={isLive} />} />
            <Route path="lunch" element={<MealSlotManagement slot="Lunch" isLiveWorkspace={isLive} />} />
            <Route path="dinner" element={<MealSlotManagement slot="Dinner" isLiveWorkspace={isLive} />} />
          </>
        )}

        {/* RESTAURANT ROUTES */}
        {expectedPortal === 'restaurant' && (
          <>
            <Route
              path="menu"
              element={
                isLive ? (
                  <FoodsPage />
                ) : (
                  <DemoCrudModule
                    title="Menu Management"
                    subtitle="Manage restaurant dishes, categories, prices, and kitchen availability."
                    accentHex={portal.theme.hex}
                    columns={[
                      { key: 'dish', label: 'Dish' },
                      { key: 'category', label: 'Category' },
                      { key: 'price', label: 'Price (₹)' },
                      { key: 'status', label: 'Status', isBadge: true },
                    ]}
                    initialRows={[
                      { id: 'r1', dish: 'Hyderabadi Biryani', category: 'Main Course', price: 300, status: 'Available' },
                      { id: 'r2', dish: 'Paneer Butter Masala', category: 'Main Course', price: 260, status: 'Available' },
                      { id: 'r3', dish: 'Masala Dosa', category: 'South Indian', price: 130, status: 'Available' },
                    ]}
                    addFields={[
                      { key: 'dish', label: 'Dish Name' },
                      { key: 'category', label: 'Category' },
                      { key: 'price', label: 'Price (₹)', type: 'number' },
                      { key: 'status', label: 'Status', placeholder: 'Available' },
                    ]}
                  />
                )
              }
            />
            <Route path="orders" element={<CustomerOrders isLiveWorkspace={isLive} />} />
            <Route
              path="sales"
              element={
                isLive ? (
                  <SalesPage />
                ) : (
                  <DemoCrudModule
                    title="Sales Management"
                    subtitle="Track daily restaurant sales and revenue totals."
                    accentHex={portal.theme.hex}
                    columns={[
                      { key: 'date', label: 'Date' },
                      { key: 'dish', label: 'Dish' },
                      { key: 'qty', label: 'Qty Sold' },
                      { key: 'revenue', label: 'Revenue (₹)' },
                    ]}
                    initialRows={[
                      { id: 'rs1', date: '2026-12-22', dish: 'Hyderabadi Biryani', qty: 94, revenue: 28200 },
                      { id: 'rs2', date: '2026-12-22', dish: 'Paneer Butter Masala', qty: 68, revenue: 17680 },
                    ]}
                    addFields={[
                      { key: 'date', label: 'Date', type: 'date' },
                      { key: 'dish', label: 'Dish' },
                      { key: 'qty', label: 'Qty Sold', type: 'number' },
                      { key: 'revenue', label: 'Revenue (₹)', type: 'number' },
                    ]}
                  />
                )
              }
            />
            <Route path="kitchen" element={<KitchenPreparation isLiveWorkspace={isLive} />} />
          </>
        )}

        {/* RETAILER ROUTES */}
        {expectedPortal === 'retailer' && (
          <>
            <Route
              path="products"
              element={
                isLive ? (
                  <FoodsPage />
                ) : (
                  <DemoCrudModule
                    title="Product Management"
                    subtitle="Manage grocery SKUs, categories, pricing, and shelf availability."
                    accentHex={portal.theme.hex}
                    columns={[
                      { key: 'name', label: 'Product' },
                      { key: 'category', label: 'Category' },
                      { key: 'price', label: 'MRP (₹)' },
                      { key: 'status', label: 'Status', isBadge: true },
                    ]}
                    initialRows={[
                      { id: 'p1', name: 'Fresh Milk 1L', category: 'Dairy', price: 64, status: 'In Stock' },
                      { id: 'p2', name: 'Whole Wheat Bread', category: 'Bakery', price: 55, status: 'Low Stock' },
                      { id: 'p3', name: 'Curd Tub 400g', category: 'Dairy', price: 48, status: 'In Stock' },
                    ]}
                    addFields={[
                      { key: 'name', label: 'Product Name' },
                      { key: 'category', label: 'Category' },
                      { key: 'price', label: 'MRP (₹)', type: 'number' },
                      { key: 'status', label: 'Status', placeholder: 'In Stock' },
                    ]}
                  />
                )
              }
            />
            <Route
              path="sales"
              element={
                isLive ? (
                  <SalesPage />
                ) : (
                  <DemoCrudModule
                    title="Sales Management"
                    subtitle="Track fast-moving and slow-moving grocery product sales."
                    accentHex={portal.theme.hex}
                    columns={[
                      { key: 'date', label: 'Date' },
                      { key: 'product', label: 'Product' },
                      { key: 'sold', label: 'Units Sold' },
                      { key: 'amount', label: 'Sales (₹)' },
                    ]}
                    initialRows={[
                      { id: 'rt1', date: '2026-12-22', product: 'Fresh Milk 1L', sold: 145, amount: 9280 },
                      { id: 'rt2', date: '2026-12-22', product: 'Whole Wheat Bread', sold: 98, amount: 5390 },
                    ]}
                    addFields={[
                      { key: 'date', label: 'Date', type: 'date' },
                      { key: 'product', label: 'Product' },
                      { key: 'sold', label: 'Units Sold', type: 'number' },
                      { key: 'amount', label: 'Sales (₹)', type: 'number' },
                    ]}
                  />
                )
              }
            />
            <Route
              path="stock"
              element={
                isLive ? (
                  <InventoryPage />
                ) : (
                  <DemoCrudModule
                    title="Stock Management"
                    subtitle="Monitor store inventory levels, suppliers, and reorder alerts."
                    accentHex={portal.theme.hex}
                    columns={[
                      { key: 'item', label: 'Product' },
                      { key: 'qty', label: 'Available' },
                      { key: 'supplier', label: 'Supplier' },
                      { key: 'status', label: 'Status', isBadge: true },
                    ]}
                    initialRows={[
                      { id: 's1', item: 'Fresh Milk 1L', qty: '38 packs', supplier: 'Heritage Dairy', status: 'In Stock' },
                      { id: 's2', item: 'Paneer 200g', qty: '12 packs', supplier: 'Amul Foods', status: 'Low Stock' },
                    ]}
                    addFields={[
                      { key: 'item', label: 'Product' },
                      { key: 'qty', label: 'Quantity' },
                      { key: 'supplier', label: 'Supplier' },
                      { key: 'status', label: 'Status', placeholder: 'In Stock' },
                    ]}
                  />
                )
              }
            />
            <Route path="expiry" element={<ExpiryMonitoring isLiveWorkspace={isLive} />} />
            <Route path="surplus" element={<SurplusManagement />} />
          </>
        )}

        {/* SHARED ROUTES ACROSS PORTALS */}
        <Route
          path="demand"
          element={
            isLive && expectedPortal !== 'retailer' ? (
              <DemandPredictionPage portalType={expectedPortal} />
            ) : (
              <DemoDemandView
                portalType={expectedPortal}
                portalName={portal.name}
                accentHex={portal.theme.hex}
              />
            )
          }
        />
        <Route
          path="inventory"
          element={
            expectedPortal === 'restaurant' ? (
              <IngredientInventory isLiveWorkspace={isLive} />
            ) : isLive ? (
              <InventoryPage />
            ) : (
              <DemoCrudModule
                title="Inventory Management"
                subtitle={`Track ${portal.shortLabel.toLowerCase()} stock quantities, purchase dates, and low-stock alerts.`}
                accentHex={portal.theme.hex}
                columns={[
                  { key: 'item', label: 'Item' },
                  { key: 'qty', label: 'Quantity' },
                  { key: 'expiry', label: 'Expiry Date' },
                  { key: 'status', label: 'Status', isBadge: true },
                ]}
                initialRows={[
                  { id: 'i1', item: 'Rice Bags', qty: '45 kg', expiry: '2027-03-10', status: 'In Stock' },
                  { id: 'i2', item: 'Cooking Oil', qty: '4 L', expiry: '2027-01-18', status: 'Low Stock' },
                ]}
                addFields={[
                  { key: 'item', label: 'Item Name' },
                  { key: 'qty', label: 'Quantity' },
                  { key: 'expiry', label: 'Expiry Date', type: 'date' },
                  { key: 'status', label: 'Status', placeholder: 'In Stock' },
                ]}
              />
            )
          }
        />
        <Route
          path="waste"
          element={
            isLive ? (
              <WastePage />
            ) : (
              <DemoCrudModule
                title="Food Waste Tracking"
                subtitle={`Record leftover and discarded items to monitor ${portal.shortLabel.toLowerCase()} waste trends.`}
                accentHex={portal.theme.hex}
                columns={[
                  { key: 'date', label: 'Date' },
                  { key: 'item', label: 'Item' },
                  { key: 'qty', label: 'Waste Qty' },
                  { key: 'reason', label: 'Reason' },
                ]}
                initialRows={[
                  { id: 'w1', date: '2026-12-22', item: 'Steamed Rice', qty: '4.5 kg', reason: 'Over-preparation' },
                  { id: 'w2', date: '2026-12-21', item: 'Mixed Curry', qty: '2.1 kg', reason: 'End of service' },
                ]}
                addFields={[
                  { key: 'date', label: 'Date', type: 'date' },
                  { key: 'item', label: 'Item Name' },
                  { key: 'qty', label: 'Waste Quantity' },
                  { key: 'reason', label: 'Reason' },
                ]}
              />
            )
          }
        />
        <Route
          path="reports"
          element={
            isLive ? (
              <ReportsPage />
            ) : (
              <DemoReportView
                portalName={portal.name}
                accentHex={portal.theme.hex}
                tone={
                  expectedPortal === 'canteen'
                    ? 'emerald'
                    : expectedPortal === 'hostel'
                      ? 'blue'
                      : expectedPortal === 'restaurant'
                        ? 'orange'
                        : 'purple'
                }
              />
            )
          }
        />
        <Route path="profile" element={isLive ? <ProfilePage /> : <SettingsPage portalPath={expectedPortal} />} />
        <Route path="settings" element={<SettingsPage portalPath={expectedPortal} />} />
        <Route path="*" element={<Navigate to={`/${expectedPortal}/dashboard`} replace />} />
      </Routes>
    </PortalLayout>
  );
}

function AppRoutes() {
  const { authLoading } = useAuth();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center gap-3 text-[#64748B]">
        <Loader2 className="w-8 h-8 animate-spin text-[#059669]" />
        <p className="text-sm font-medium">Loading SmartFood AI...</p>
      </div>
    );
  }

  return (
    <Routes>
      {/* Default Landing Route: Portal Selection (NO common login screen) */}
      <Route path="/" element={<PortalSelection />} />
      <Route path="/portals" element={<Navigate to="/" replace />} />
      <Route path="/login" element={<Navigate to="/" replace />} />

      {/* Four Dedicated Individual Portal Login Pages */}
      <Route path="/canteen/login" element={<CanteenLogin />} />
      <Route path="/hostel/login" element={<HostelLogin />} />
      <Route path="/restaurant/login" element={<RestaurantLogin />} />
      <Route path="/retailer/login" element={<RetailerLogin />} />

      {/* Four Independent Portal Dashboards & Modules */}
      <Route path="/canteen/*" element={<PortalGuard expectedPortal="canteen" />} />
      <Route path="/hostel/*" element={<PortalGuard expectedPortal="hostel" />} />
      <Route path="/restaurant/*" element={<PortalGuard expectedPortal="restaurant" />} />
      <Route path="/retailer/*" element={<PortalGuard expectedPortal="retailer" />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AppDataProvider>
          <BrowserRouter>
            <AppRoutes />
            <ToastContainer />
          </BrowserRouter>
        </AppDataProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
