import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from './useAuth';
import {
  dashboardApi,
  foodsApi,
  getApiErrorMessage,
  historyApi,
  inventoryApi,
  preparationApi,
  salesApi,
  wasteApi,
} from '../services/api';
import type {
  CSVUploadResponse,
  DashboardMetrics,
  FoodItem,
  FoodStatus,
  HistoricalRecord,
  InventoryItem,
  MealType,
  PreparationRecord,
  SalesRecord,
  StockStatus,
  WasteRecord,
  WasteSummary,
} from '../types';

interface AppDataContextValue {
  foods: FoodItem[];
  preparations: PreparationRecord[];
  sales: SalesRecord[];
  wasteRecords: WasteRecord[];
  wasteSummary: WasteSummary | null;
  inventory: InventoryItem[];
  historyRecords: HistoricalRecord[];
  dashboard: DashboardMetrics | null;
  loading: boolean;
  error: string | null;
  dataMode: 'live';
  refreshAll: () => Promise<void>;
  addFood: (item: {
    name: string;
    category: string;
    price: number;
    description: string;
    status: FoodStatus;
  }) => Promise<FoodItem>;
  updateFood: (
    id: number,
    item: {
      name: string;
      category: string;
      price: number;
      description: string;
      status: FoodStatus;
    }
  ) => Promise<FoodItem>;
  deleteFood: (id: number) => Promise<void>;
  addPreparation: (item: {
    food_id: number;
    date: string;
    quantity_prepared: number;
    meal_type: MealType;
  }) => Promise<PreparationRecord>;
  updatePreparation: (
    id: number,
    item: {
      food_id: number;
      date: string;
      quantity_prepared: number;
      meal_type: MealType;
    }
  ) => Promise<PreparationRecord>;
  deletePreparation: (id: number) => Promise<void>;
  addSale: (item: {
    food_id: number;
    date: string;
    quantity_sold: number;
    customer_count: number;
    total_amount?: number;
  }) => Promise<SalesRecord>;
  updateSale: (
    id: number,
    item: {
      food_id: number;
      date: string;
      quantity_sold: number;
      customer_count: number;
      total_amount?: number;
    }
  ) => Promise<SalesRecord>;
  deleteSale: (id: number) => Promise<void>;
  addWaste: (item: {
    food_id: number;
    date: string;
    leftover_quantity: number;
    waste_quantity: number;
    waste_reason: string;
  }) => Promise<WasteRecord>;
  updateWaste: (
    id: number,
    item: {
      food_id: number;
      date: string;
      leftover_quantity: number;
      waste_quantity: number;
      waste_reason: string;
    }
  ) => Promise<WasteRecord>;
  deleteWaste: (id: number) => Promise<void>;
  addInventory: (item: {
    item_name: string;
    quantity: number;
    unit: string;
    purchase_date: string;
    expiry_date: string;
    stock_status?: StockStatus;
  }) => Promise<InventoryItem>;
  updateInventory: (
    id: number,
    item: {
      item_name: string;
      quantity: number;
      unit: string;
      purchase_date: string;
      expiry_date: string;
      stock_status?: StockStatus;
    }
  ) => Promise<InventoryItem>;
  deleteInventory: (id: number) => Promise<void>;
  addHistory: (item: {
    date: string;
    food_id: number;
    meal_type: MealType;
    quantity_prepared: number;
    quantity_sold: number;
    customer_count: number;
    food_cost: number;
    leftover_quantity: number;
    waste_quantity: number;
  }) => Promise<HistoricalRecord>;
  updateHistory: (
    id: number,
    item: {
      date: string;
      food_id: number;
      meal_type: MealType;
      quantity_prepared: number;
      quantity_sold: number;
      customer_count: number;
      food_cost: number;
      leftover_quantity: number;
      waste_quantity: number;
    }
  ) => Promise<HistoricalRecord>;
  deleteHistory: (id: number) => Promise<void>;
  uploadHistoryCsv: (file: File) => Promise<CSVUploadResponse>;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export function AppDataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [preparations, setPreparations] = useState<PreparationRecord[]>([]);
  const [sales, setSales] = useState<SalesRecord[]>([]);
  const [wasteRecords, setWasteRecords] = useState<WasteRecord[]>([]);
  const [wasteSummary, setWasteSummary] = useState<WasteSummary | null>(null);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [historyRecords, setHistoryRecords] = useState<HistoricalRecord[]>([]);
  const [dashboard, setDashboard] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshAll = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [
        foodsData,
        prepData,
        salesData,
        wasteData,
        wasteSummaryData,
        invData,
        histData,
        dashData,
      ] = await Promise.all([
        foodsApi.list(),
        preparationApi.list(),
        salesApi.list(),
        wasteApi.list(),
        wasteApi.summary(),
        inventoryApi.list(),
        historyApi.list(),
        dashboardApi.get(),
      ]);
      setFoods(foodsData);
      setPreparations(prepData);
      setSales(salesData);
      setWasteRecords(wasteData);
      setWasteSummary(wasteSummaryData);
      setInventory(invData);
      setHistoryRecords(histData);
      setDashboard(dashData);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load data from FastAPI backend.'));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      void refreshAll();
    } else {
      setFoods([]);
      setPreparations([]);
      setSales([]);
      setWasteRecords([]);
      setWasteSummary(null);
      setInventory([]);
      setHistoryRecords([]);
      setDashboard(null);
      setError(null);
      setLoading(false);
    }
  }, [user, refreshAll]);

  const value = useMemo<AppDataContextValue>(
    () => ({
      foods,
      preparations,
      sales,
      wasteRecords,
      wasteSummary,
      inventory,
      historyRecords,
      dashboard,
      loading,
      error,
      dataMode: 'live',
      refreshAll,
      addFood: async (item) => {
        const created = await foodsApi.create(item);
        await refreshAll();
        return created;
      },
      updateFood: async (id, item) => {
        const updated = await foodsApi.update(id, item);
        await refreshAll();
        return updated;
      },
      deleteFood: async (id) => {
        await foodsApi.remove(id);
        await refreshAll();
      },
      addPreparation: async (item) => {
        const created = await preparationApi.create(item);
        await refreshAll();
        return created;
      },
      updatePreparation: async (id, item) => {
        const updated = await preparationApi.update(id, item);
        await refreshAll();
        return updated;
      },
      deletePreparation: async (id) => {
        await preparationApi.remove(id);
        await refreshAll();
      },
      addSale: async (item) => {
        const created = await salesApi.create(item);
        await refreshAll();
        return created;
      },
      updateSale: async (id, item) => {
        const updated = await salesApi.update(id, item);
        await refreshAll();
        return updated;
      },
      deleteSale: async (id) => {
        await salesApi.remove(id);
        await refreshAll();
      },
      addWaste: async (item) => {
        const created = await wasteApi.create(item);
        await refreshAll();
        return created;
      },
      updateWaste: async (id, item) => {
        const updated = await wasteApi.update(id, item);
        await refreshAll();
        return updated;
      },
      deleteWaste: async (id) => {
        await wasteApi.remove(id);
        await refreshAll();
      },
      addInventory: async (item) => {
        const created = await inventoryApi.create(item);
        await refreshAll();
        return created;
      },
      updateInventory: async (id, item) => {
        const updated = await inventoryApi.update(id, item);
        await refreshAll();
        return updated;
      },
      deleteInventory: async (id) => {
        await inventoryApi.remove(id);
        await refreshAll();
      },
      addHistory: async (item) => {
        const created = await historyApi.create(item);
        await refreshAll();
        return created;
      },
      updateHistory: async (id, item) => {
        const updated = await historyApi.update(id, item);
        await refreshAll();
        return updated;
      },
      deleteHistory: async (id) => {
        await historyApi.remove(id);
        await refreshAll();
      },
      uploadHistoryCsv: async (file) => {
        const res = await historyApi.uploadCsv(file);
        await refreshAll();
        return res;
      },
    }),
    [
      foods,
      preparations,
      sales,
      wasteRecords,
      wasteSummary,
      inventory,
      historyRecords,
      dashboard,
      loading,
      error,
      refreshAll,
    ]
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error('useAppData must be used within an AppDataProvider.');
  }
  return ctx;
}
