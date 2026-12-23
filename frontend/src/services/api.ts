import axios, { AxiosError } from 'axios';
import type {
  AuthTokenResponse,
  CSVUploadResponse,
  ChangePasswordRequest,
  DashboardMetrics,
  DemandForecastRequest,
  DemandForecastResponse,
  DemandPredictionRecord,
  DemandSaveRequest,
  FoodItem,
  FoodStatus,
  HistoricalRateOut,
  HistoricalRecord,
  HostelSummary,
  InventoryItem,
  LoginRequest,
  MealType,
  PreparationRecord,
  ProfileUpdateRequest,
  RegisterRequest,
  ReportOut,
  RestaurantSummary,
  RetailerSummary,
  SalesRecord,
  StockStatus,
  UserProfile,
  WasteRecord,
  WasteSummary,
} from '../types';

export const AUTH_TOKEN_KEY = 'sfwm_auth_token';
export const AUTH_EXPIRED_EVENT = 'sfwm-auth-expired';

export const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Automatically attach JWT bearer token when the user is signed in
api.interceptors.request.use((config) => {
  const token = window.localStorage.getItem(AUTH_TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Clear stale session automatically if any protected API returns 401
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const reqUrl = String(error?.config?.url ?? '');
    const isAuthAttempt = reqUrl.includes('/auth/login') || reqUrl.includes('/auth/register');
    if (error?.response?.status === 401 && !isAuthAttempt && window.localStorage.getItem(AUTH_TOKEN_KEY)) {
      window.localStorage.removeItem(AUTH_TOKEN_KEY);
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }
    return Promise.reject(error);
  }
);

export function getApiErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(err)) {
    const axiosErr = err as AxiosError<{ detail?: string | Array<{ msg?: string; loc?: Array<string | number> }> }>;
    const detail = axiosErr.response?.data?.detail;
    if (typeof detail === 'string' && detail.trim()) {
      return detail;
    }
    if (Array.isArray(detail) && detail.length > 0) {
      return detail
        .map((d) => {
          const field = d.loc?.filter((p) => p !== 'body').join('.');
          return field ? `${field}: ${d.msg}` : d.msg;
        })
        .filter(Boolean)
        .join('; ');
    }
    if (axiosErr.code === 'ECONNABORTED') {
      return 'Request timed out. Please verify the FastAPI backend is running.';
    }
    if (!axiosErr.response) {
      return 'Cannot reach backend server (http://127.0.0.1:8000). Please make sure FastAPI is running.';
    }
    return `Server error (${axiosErr.response.status}).`;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export const dashboardApi = {
  get: async (): Promise<DashboardMetrics> => {
    const { data } = await api.get<DashboardMetrics>('/dashboard');
    return data;
  },
};

export const foodsApi = {
  list: async (params?: { search?: string; category?: string; status?: string }): Promise<FoodItem[]> => {
    const { data } = await api.get<FoodItem[]>('/foods', { params });
    return data;
  },
  create: async (payload: {
    name: string;
    category: string;
    price: number;
    description: string;
    status: FoodStatus;
  }): Promise<FoodItem> => {
    const { data } = await api.post<FoodItem>('/foods', payload);
    return data;
  },
  update: async (
    id: number,
    payload: {
      name?: string;
      category?: string;
      price?: number;
      description?: string;
      status?: FoodStatus;
    }
  ): Promise<FoodItem> => {
    const { data } = await api.put<FoodItem>(`/foods/${id}`, payload);
    return data;
  },
  remove: async (id: number): Promise<void> => {
    await api.delete(`/foods/${id}`);
  },
};

export const preparationApi = {
  list: async (params?: {
    food_id?: number;
    meal_type?: string;
    start_date?: string;
    end_date?: string;
    search?: string;
  }): Promise<PreparationRecord[]> => {
    const { data } = await api.get<PreparationRecord[]>('/preparation', { params });
    return data;
  },
  create: async (payload: {
    food_id: number;
    date: string;
    quantity_prepared: number;
    meal_type: MealType;
  }): Promise<PreparationRecord> => {
    const { data } = await api.post<PreparationRecord>('/preparation', payload);
    return data;
  },
  update: async (
    id: number,
    payload: {
      food_id?: number;
      date?: string;
      quantity_prepared?: number;
      meal_type?: MealType;
    }
  ): Promise<PreparationRecord> => {
    const { data } = await api.put<PreparationRecord>(`/preparation/${id}`, payload);
    return data;
  },
  remove: async (id: number): Promise<void> => {
    await api.delete(`/preparation/${id}`);
  },
};

export const salesApi = {
  list: async (params?: {
    food_id?: number;
    start_date?: string;
    end_date?: string;
    search?: string;
  }): Promise<SalesRecord[]> => {
    const { data } = await api.get<SalesRecord[]>('/sales', { params });
    return data;
  },
  create: async (payload: {
    food_id: number;
    date: string;
    quantity_sold: number;
    customer_count: number;
    total_amount?: number;
  }): Promise<SalesRecord> => {
    const { data } = await api.post<SalesRecord>('/sales', payload);
    return data;
  },
  update: async (
    id: number,
    payload: {
      food_id?: number;
      date?: string;
      quantity_sold?: number;
      customer_count?: number;
      total_amount?: number;
    }
  ): Promise<SalesRecord> => {
    const { data } = await api.put<SalesRecord>(`/sales/${id}`, payload);
    return data;
  },
  remove: async (id: number): Promise<void> => {
    await api.delete(`/sales/${id}`);
  },
};

export const wasteApi = {
  list: async (params?: {
    food_id?: number;
    start_date?: string;
    end_date?: string;
    reason?: string;
    search?: string;
  }): Promise<WasteRecord[]> => {
    const { data } = await api.get<WasteRecord[]>('/waste', { params });
    return data;
  },
  summary: async (): Promise<WasteSummary> => {
    const { data } = await api.get<WasteSummary>('/waste/summary');
    return data;
  },
  create: async (payload: {
    food_id: number;
    date: string;
    leftover_quantity: number;
    waste_quantity: number;
    waste_reason: string;
  }): Promise<WasteRecord> => {
    const { data } = await api.post<WasteRecord>('/waste', payload);
    return data;
  },
  update: async (
    id: number,
    payload: {
      food_id?: number;
      date?: string;
      leftover_quantity?: number;
      waste_quantity?: number;
      waste_reason?: string;
    }
  ): Promise<WasteRecord> => {
    const { data } = await api.put<WasteRecord>(`/waste/${id}`, payload);
    return data;
  },
  remove: async (id: number): Promise<void> => {
    await api.delete(`/waste/${id}`);
  },
};

export const inventoryApi = {
  list: async (params?: {
    search?: string;
    status?: string;
    low_stock_only?: boolean;
  }): Promise<InventoryItem[]> => {
    const { data } = await api.get<InventoryItem[]>('/inventory', { params });
    return data;
  },
  create: async (payload: {
    item_name: string;
    quantity: number;
    unit: string;
    purchase_date: string;
    expiry_date: string;
    stock_status?: StockStatus;
    supplier_name?: string | null;
    damaged_quantity?: number;
  }): Promise<InventoryItem> => {
    const { data } = await api.post<InventoryItem>('/inventory', payload);
    return data;
  },
  update: async (
    id: number,
    payload: {
      item_name?: string;
      quantity?: number;
      unit?: string;
      purchase_date?: string;
      expiry_date?: string;
      stock_status?: StockStatus;
      supplier_name?: string | null;
      damaged_quantity?: number;
    }
  ): Promise<InventoryItem> => {
    const { data } = await api.put<InventoryItem>(`/inventory/${id}`, payload);
    return data;
  },
  remove: async (id: number): Promise<void> => {
    await api.delete(`/inventory/${id}`);
  },
};

export const historyApi = {
  list: async (params?: {
    food_id?: number;
    meal_type?: string;
    start_date?: string;
    end_date?: string;
    search?: string;
  }): Promise<HistoricalRecord[]> => {
    const { data } = await api.get<HistoricalRecord[]>('/history', { params });
    return data;
  },
  create: async (payload: {
    date: string;
    food_id: number;
    meal_type: MealType;
    quantity_prepared: number;
    quantity_sold: number;
    customer_count: number;
    food_cost: number;
    leftover_quantity: number;
    waste_quantity: number;
  }): Promise<HistoricalRecord> => {
    const { data } = await api.post<HistoricalRecord>('/history', payload);
    return data;
  },
  update: async (
    id: number,
    payload: {
      date?: string;
      food_id?: number;
      meal_type?: MealType;
      quantity_prepared?: number;
      quantity_sold?: number;
      customer_count?: number;
      food_cost?: number;
      leftover_quantity?: number;
      waste_quantity?: number;
    }
  ): Promise<HistoricalRecord> => {
    const { data } = await api.put<HistoricalRecord>(`/history/${id}`, payload);
    return data;
  },
  remove: async (id: number): Promise<void> => {
    await api.delete(`/history/${id}`);
  },
  uploadCsv: async (file: File): Promise<CSVUploadResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await api.post<CSVUploadResponse>('/history/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
};

export const reportsApi = {
  getPeriod: async (
    type: 'daily' | 'weekly' | 'monthly',
    params?: { start_date?: string; end_date?: string }
  ): Promise<ReportOut> => {
    const { data } = await api.get<ReportOut>(`/reports/${type}`, {
      params: { ...params, format: 'json' },
    });
    return data;
  },
  downloadPeriodCsv: async (
    type: 'daily' | 'weekly' | 'monthly',
    params?: { start_date?: string; end_date?: string }
  ): Promise<void> => {
    const response = await api.get<Blob>(`/reports/${type}`, {
      params: { ...params, format: 'csv' },
      responseType: 'blob',
    });
    const url = URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${type}_report.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  },
  getInventory: async (): Promise<{
    report_type: string;
    total_items: number;
    low_stock_count: number;
    rows: InventoryItem[];
  }> => {
    const { data } = await api.get('/reports/inventory', { params: { format: 'json' } });
    return data;
  },
  downloadInventoryCsv: async (): Promise<void> => {
    const response = await api.get<Blob>('/reports/inventory', {
      params: { format: 'csv' },
      responseType: 'blob',
    });
    const url = URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'inventory_report.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  },
};

export const demandApi = {
  forecast: async (payload: DemandForecastRequest): Promise<DemandForecastResponse> => {
    const { data } = await api.post<DemandForecastResponse>('/demand/forecast', payload);
    return data;
  },
  forecastBatch: async (payload: {
    expected_people: number;
    food_ids: number[];
    meal_type: string;
    prediction_date: string;
    historical_period: number;
    planned_preparation?: number;
  }): Promise<{
    expected_people: number;
    prediction_date: string;
    meal_type: string;
    historical_period: number;
    results: Array<{
      food_id: number;
      food_item: string;
      meal_type: string;
      predicted_demand: number | null;
      ai_buffer_percentage: number | null;
      buffer_quantity: number | null;
      recommended_preparation_quantity: number | null;
      buffer_method: string | null;
      buffer_basis: string | null;
      historical_demand_rate: number | null;
      insufficient_data: boolean;
      status: string;
      warning: string | null;
    }>;
  }> => {
    const { data } = await api.post('/demand/forecast-batch', payload);
    return data;
  },
  getHistoricalRate: async (
    foodId: number,
    params?: { meal_type?: MealType; prediction_date?: string; historical_period?: number }
  ): Promise<HistoricalRateOut> => {
    const { data } = await api.get<HistoricalRateOut>(`/demand/historical-rate/${foodId}`, { params });
    return data;
  },
  save: async (payload: DemandSaveRequest): Promise<DemandPredictionRecord> => {
    const { data } = await api.post<DemandPredictionRecord>('/demand/save', payload);
    return data;
  },
  history: async (params?: { food_id?: number; meal_type?: string; limit?: number }): Promise<DemandPredictionRecord[]> => {
    const { data } = await api.get<DemandPredictionRecord[]>('/demand/history', { params });
    return data;
  },
  getById: async (id: number): Promise<DemandPredictionRecord> => {
    const { data } = await api.get<DemandPredictionRecord>(`/demand/${id}`);
    return data;
  },
  remove: async (id: number): Promise<void> => {
    await api.delete(`/demand/${id}`);
  },
};

export const authApi = {
  register: async (payload: RegisterRequest): Promise<AuthTokenResponse> => {
    const { data } = await api.post<AuthTokenResponse>('/auth/register', payload);
    return data;
  },
  login: async (payload: LoginRequest): Promise<AuthTokenResponse> => {
    const { data } = await api.post<AuthTokenResponse>('/auth/login', payload);
    return data;
  },
  logout: async (): Promise<void> => {
    await api.post('/auth/logout');
  },
  me: async (): Promise<UserProfile> => {
    const { data } = await api.get<UserProfile>('/auth/me');
    return data;
  },
};

export const profileApi = {
  get: async (): Promise<UserProfile> => {
    const { data } = await api.get<UserProfile>('/profile');
    return data;
  },
  update: async (payload: ProfileUpdateRequest): Promise<UserProfile> => {
    const { data } = await api.put<UserProfile>('/profile', payload);
    return data;
  },
  uploadImage: async (file: File): Promise<UserProfile> => {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await api.post<UserProfile>('/profile/upload-image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
  removeImage: async (): Promise<UserProfile> => {
    const { data } = await api.delete<UserProfile>('/profile/image');
    return data;
  },
  changePassword: async (payload: ChangePasswordRequest): Promise<{ message: string }> => {
    const { data } = await api.put<{ message: string }>('/profile/change-password', payload);
    return data;
  },
  deleteAccount: async (): Promise<{ message: string }> => {
    const { data } = await api.delete<{ message: string }>('/profile/account');
    return data;
  },
};

export const portalsApi = {
  hostelSummary: async (): Promise<HostelSummary> => {
    const { data } = await api.get<HostelSummary>('/portals/hostel/summary');
    return data;
  },
  updateHostelResidents: async (resident_count: number): Promise<{ resident_count: number; todays_expected_meals: number }> => {
    const { data } = await api.put('/portals/hostel/residents', { resident_count });
    return data;
  },
  restaurantSummary: async (): Promise<RestaurantSummary> => {
    const { data } = await api.get<RestaurantSummary>('/portals/restaurant/summary');
    return data;
  },
  retailerSummary: async (): Promise<RetailerSummary> => {
    const { data } = await api.get<RetailerSummary>('/portals/retailer/summary');
    return data;
  },
};

export interface AIStatusOut {
  status: string;
  portal: string;
  organization_name: string;
  database_connected: boolean;
  database_dialect: string;
  llm_provider: string;
  llm_configured: boolean;
  llm_model: string;
  message: string;
}

export interface AIChatResponse {
  success: boolean;
  answer: string;
  source: string;
  portal: string;
  intent: string;
  llm_used: boolean;
  llm_status: string;
  data?: Record<string, unknown> | null;
  history_id?: number | null;
}

export interface AIChatHistoryItem {
  id: number;
  session_id: string;
  portal_type: string;
  message: string;
  response: string;
  intent: string;
  source: string;
  created_at: string;
}

export const aiApi = {
  status: async (): Promise<AIStatusOut> => {
    const { data } = await api.get<AIStatusOut>('/ai/status');
    return data;
  },
  suggestions: async (): Promise<{ portal: string; suggestions: string[] }> => {
    const { data } = await api.get<{ portal: string; suggestions: string[] }>('/ai/suggestions');
    return data;
  },
  chat: async (message: string, session_id = 'default'): Promise<AIChatResponse> => {
    const { data } = await api.post<AIChatResponse>('/ai/chat', { message, session_id });
    return data;
  },
  history: async (): Promise<AIChatHistoryItem[]> => {
    const { data } = await api.get<AIChatHistoryItem[]>('/ai/history');
    return data;
  },
  clearHistory: async (): Promise<{ message: string; deleted_count: number }> => {
    const { data } = await api.delete<{ message: string; deleted_count: number }>('/ai/history');
    return data;
  },
};

export interface DatasetSectorSummary {
  dataset_name: string;
  business_type: string;
  source_file: string;
  total_records: number;
  total_items: number;
  date_min: string | null;
  date_max: string | null;
  file_size_mb: number | null;
  missing_values: number | null;
  validation_status: string;
  dataset_version: string;
}

export interface DatasetsSummaryResponse {
  total_datasets: number;
  validated_datasets: number;
  total_records: number;
  total_items: number;
  total_size_mb: number;
  last_checked_at: string;
  sectors: DatasetSectorSummary[];
}

export interface MLModelMetric {
  sector: string;
  model_name: string;
  model_version: string;
  algorithm: string;
  training_records: number;
  test_records: number;
  baseline_mae: number;
  baseline_rmse: number;
  mae: number;
  rmse: number;
  mape: number | null;
  mape_excluded_zeros: number;
  trained_at: string;
  artifact_size_mb: number | null;
  items_count: number | null;
}

export interface MLModelsMetricsResponse {
  split_strategy: string;
  metrics: MLModelMetric[];
}

export interface MLPredictionItemResult {
  food_item: string;
  sector: string;
  meal_type: string | null;
  unit: string | null;
  predicted_demand: number | null;
  ai_buffer_percentage: number | null;
  buffer_quantity: number | null;
  recommended_preparation_quantity: number | null;
  recommended_quantity: number | null;
  buffer_method: string | null;
  buffer_basis: string | null;
  uncertainty_sample_count: number;
  item_mae: number | null;
  insufficient_data: boolean;
  status: string;
  warning: string | null;
}

export interface MLBulkPredictionResponse {
  sector: string;
  prediction_date: string;
  expected_people: number | null;
  model_name: string | null;
  model_version: string | null;
  algorithm: string | null;
  buffer_method: string | null;
  total_items: number;
  authenticated: boolean;
  saved_count: number;
  results: MLPredictionItemResult[];
}

export const datasetsApi = {
  summary: async (): Promise<DatasetsSummaryResponse> => {
    const { data } = await api.get<DatasetsSummaryResponse>('/datasets/summary');
    return data;
  },
  status: async () => {
    const { data } = await api.get('/datasets/status');
    return data;
  },
};

export const modelsApi = {
  list: async () => {
    const { data } = await api.get('/models');
    return data;
  },
  status: async () => {
    const { data } = await api.get('/models/status');
    return data;
  },
  metrics: async (): Promise<MLModelsMetricsResponse> => {
    const { data } = await api.get<MLModelsMetricsResponse>('/models/metrics');
    return data;
  },
};

export const predictionsApi = {
  demand: async (payload: {
    sector: string;
    item_name: string;
    prediction_date?: string;
    expected_people?: number;
    meal_type?: string;
    promotion?: 'Yes' | 'No';
    festival_or_holiday?: 'Yes' | 'No';
    save?: boolean;
  }): Promise<MLPredictionItemResult & { model_version: string | null; prediction_date: string; expected_people: number | null }> => {
    const { data } = await api.post('/predictions/demand', payload);
    return data;
  },
  bulk: async (payload: {
    sector: string;
    item_names: string[];
    prediction_date?: string;
    expected_people?: number;
    meal_type?: string;
    promotion?: 'Yes' | 'No';
    festival_or_holiday?: 'Yes' | 'No';
    save?: boolean;
  }): Promise<MLBulkPredictionResponse> => {
    const { data } = await api.post<MLBulkPredictionResponse>('/predictions/bulk', payload);
    return data;
  },
  history: async (limit = 50) => {
    const { data } = await api.get('/predictions/history', { params: { limit } });
    return data;
  },
};

export interface RestaurantOrderItem {
  id: number;
  food_id: number;
  item_name: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

export interface RestaurantOrder {
  id: number;
  customer_name: string;
  customer_phone: string | null;
  channel: 'Dine-In' | 'Takeaway' | 'Delivery';
  order_date: string;
  order_status: 'Pending' | 'Preparing' | 'Ready' | 'Served' | 'Completed' | 'Cancelled';
  total_amount: number;
  synced_to_sales: boolean;
  created_at: string | null;
  items: RestaurantOrderItem[];
}

export interface RestaurantIngredient {
  id: number;
  name: string;
  unit: string;
  available_quantity: number;
  minimum_stock_level: number;
  stock_status: 'In Stock' | 'Low Stock' | 'Out of Stock';
  is_low_stock: boolean;
  updated_at: string | null;
}

export interface RestaurantKitchenPrep {
  id: number;
  food_id: number | null;
  food_item: string;
  prediction_date: string;
  meal_type: string;
  estimated_customers: number;
  predicted_demand: number;
  ai_buffer_percentage: number;
  buffer_quantity: number;
  recommended_preparation: number;
  model_version: string | null;
  status: 'Planned' | 'Preparing' | 'Ready' | 'Completed';
  created_at: string | null;
}

export interface RestaurantDashboardData {
  portal: string;
  organization_name: string;
  dataset_records: number;
  dataset_items_count: number;
  total_orders: number;
  total_sales_entries: number;
  total_customers: number;
  total_revenue: number;
  total_menu_items: number;
  estimated_customers: number;
  predicted_demand: number;
  recommended_preparation: number;
  actual_food_waste: number;
  food_prepared: number;
  food_sold: number;
  food_waste_percentage: number;
  low_stock_alerts_count: number;
  ingredient_stock_alerts: RestaurantIngredient[];
  ingredients_preview: RestaurantIngredient[];
  best_selling_dishes: Array<{ dish_name: string; quantity_sold: number; revenue: number }>;
  daily_sales_chart: Array<{ date: string; quantity_sold: number; total_amount: number }>;
  waste_trend: Array<{ date: string; leftover: number; discarded: number }>;
  waste_analysis: Array<{ food_name: string; waste_quantity: number }>;
  order_status_breakdown: Record<string, number>;
}

export const restaurantApi = {
  dashboard: async (): Promise<RestaurantDashboardData> => {
    const { data } = await api.get<RestaurantDashboardData>('/restaurant/dashboard');
    return data;
  },
  datasetSummary: async () => {
    const { data } = await api.get('/restaurant/dataset/summary');
    return data;
  },
  seedMenu: async (): Promise<{ added_count: number; added_items: string[]; total_menu_items: number }> => {
    const { data } = await api.post('/restaurant/menu/seed-dataset');
    return data;
  },
  listOrders: async (statusFilter?: string): Promise<RestaurantOrder[]> => {
    const { data } = await api.get<RestaurantOrder[]>('/restaurant/orders', {
      params: statusFilter ? { status: statusFilter } : undefined,
    });
    return data;
  },
  createOrder: async (payload: {
    customer_name: string;
    customer_phone?: string;
    channel: 'Dine-In' | 'Takeaway' | 'Delivery';
    order_date: string;
    order_status?: 'Pending' | 'Preparing' | 'Ready' | 'Served' | 'Completed';
    items: Array<{ food_id: number; quantity: number }>;
  }): Promise<RestaurantOrder> => {
    const { data } = await api.post<RestaurantOrder>('/restaurant/orders', payload);
    return data;
  },
  updateOrderStatus: async (
    id: number,
    order_status: RestaurantOrder['order_status']
  ): Promise<RestaurantOrder> => {
    const { data } = await api.put<RestaurantOrder>(`/restaurant/orders/${id}/status`, { order_status });
    return data;
  },
  deleteOrder: async (id: number): Promise<void> => {
    await api.delete(`/restaurant/orders/${id}`);
  },
  listIngredients: async (lowStockOnly = false): Promise<RestaurantIngredient[]> => {
    const { data } = await api.get<RestaurantIngredient[]>('/restaurant/ingredients', {
      params: lowStockOnly ? { low_stock_only: true } : undefined,
    });
    return data;
  },
  createIngredient: async (payload: {
    name: string;
    unit: string;
    available_quantity: number;
    minimum_stock_level: number;
  }): Promise<RestaurantIngredient> => {
    const { data } = await api.post<RestaurantIngredient>('/restaurant/ingredients', payload);
    return data;
  },
  updateIngredient: async (
    id: number,
    payload: {
      name?: string;
      unit?: string;
      available_quantity?: number;
      minimum_stock_level?: number;
    }
  ): Promise<RestaurantIngredient> => {
    const { data } = await api.put<RestaurantIngredient>(`/restaurant/ingredients/${id}`, payload);
    return data;
  },
  recordMovement: async (
    id: number,
    payload: { movement_type: 'received' | 'used'; quantity: number; note?: string }
  ): Promise<RestaurantIngredient> => {
    const { data } = await api.post<RestaurantIngredient>(`/restaurant/ingredients/${id}/movement`, payload);
    return data;
  },
  deleteIngredient: async (id: number): Promise<void> => {
    await api.delete(`/restaurant/ingredients/${id}`);
  },
  listKitchen: async (): Promise<RestaurantKitchenPrep[]> => {
    const { data } = await api.get<RestaurantKitchenPrep[]>('/restaurant/kitchen');
    return data;
  },
  generateKitchen: async (payload: {
    item_names: string[];
    prediction_date: string;
    estimated_customers: number;
    meal_type: 'Breakfast' | 'Lunch' | 'Snacks' | 'Dinner';
  }): Promise<{ created_count: number; skipped: Array<{ food_item: string; reason: string }>; records: RestaurantKitchenPrep[] }> => {
    const { data } = await api.post('/restaurant/kitchen/from-prediction', payload);
    return data;
  },
  updateKitchenStatus: async (id: number, status: RestaurantKitchenPrep['status']) => {
    const { data } = await api.put(`/restaurant/kitchen/${id}/status`, { status });
    return data;
  },
  deleteKitchen: async (id: number): Promise<void> => {
    await api.delete(`/restaurant/kitchen/${id}`);
  },
};

export interface HostelMealHistoricalRecord {
  Business_ID: string;
  Date: string;
  Day: string;
  Total_Rooms: number;
  Occupied_Rooms: number;
  Room_Occupancy_Rate: number;
  In_House_Guests: number;
  External_Diners: number;
  Expected_In_House_Guests: number;
  Expected_External_Diners: number;
  Expected_Meal_Participants: number;
  Food_Item: string;
  Meal_Type: 'Breakfast' | 'Lunch' | 'Dinner';
  Actual_Meal_Participants: number;
  Actual_Demand: number;
  Portions_Prepared: number;
  Portions_Served: number;
  Leftover_Portions: number;
  Waste_Portions: number;
}

export interface HostelMealHistoryResponse {
  meal_type: 'Breakfast' | 'Lunch' | 'Dinner';
  source: string;
  total_meal_records: number;
  filtered_records: number;
  unique_food_items_count: number;
  unique_food_items: string[];
  businesses: string[];
  date_min: string | null;
  date_max: string | null;
  page: number;
  page_size: number;
  total_pages: number;
  records: HostelMealHistoricalRecord[];
}

export const hostelApi = {
  getMealHistory: async (
    slot: 'Breakfast' | 'Lunch' | 'Dinner',
    params: {
      search?: string;
      start_date?: string;
      end_date?: string;
      business_id?: string;
      sort_by?: string;
      sort_dir?: 'asc' | 'desc';
      page?: number;
      page_size?: number;
    }
  ): Promise<HostelMealHistoryResponse> => {
    const slug = slot.toLowerCase();
    const { data } = await api.get<HostelMealHistoryResponse>(`/hostel/meals/${slug}`, { params });
    return data;
  },
};

export interface RetailerProductItem {
  id: number;
  product_code: string;
  name: string;
  category: string;
  unit: string;
  minimum_stock_level: number;
  is_active: boolean;
  avg_historical_demand: number;
  source?: string;
}

export interface RetailerSampleRow {
  Store_ID: string;
  Date: string;
  Day: string;
  Product_ID: string;
  Product_Name: string;
  Category: string;
  Unit: string;
  Number_of_Customers: number;
  Promotion: string;
  Festival_or_Holiday: string;
  Opening_Stock: number;
  Purchased_Quantity: number;
  Actual_Demand: number;
  Quantity_Sold: number;
  Lost_Sales: number;
  Closing_Stock: number;
  Waste_Quantity: number;
}

export interface RetailerSampleResponse {
  dataset_name: string;
  source: string;
  total_records: number;
  filtered_records: number;
  unique_products: number;
  columns: string[];
  categories: string[];
  stores: string[];
  date_min: string;
  date_max: string;
  page: number;
  page_size: number;
  total_pages: number;
  records: RetailerSampleRow[];
}

export interface RetailerBulkPredictionRow {
  product_code: string | null;
  product_name: string;
  unit: string;
  predicted_demand: number | null;
  ai_buffer_percentage: number | null;
  buffer_quantity: number | null;
  recommended_purchase: number | null;
  buffer_basis: string | null;
  buffer_method: string | null;
  insufficient_data: boolean;
  status: string;
  warning: string | null;
}

export interface RetailerDashboardData {
  portal: string;
  authenticated: boolean;
  dataset_records: number;
  dataset_products: number;
  total_products: number;
  total_stock_available: number;
  expiring_products: number;
  expired_products: number;
  low_stock_products: number;
  total_historical_sold: number;
  total_historical_waste: number;
  saved_predictions: number;
  monthly_trends: Array<{ Month_Str: string; Actual_Demand: number; Quantity_Sold: number; Waste_Quantity: number }>;
  by_category: Array<{ Category: string; Actual_Demand: number; Quantity_Sold: number; Waste_Quantity: number }>;
  top_products: Array<{ Product_ID: string; Product_Name: string; Unit: string; Quantity_Sold: number; Waste_Quantity: number }>;
  slow_moving_products: Array<{ Product_ID: string; Product_Name: string; Unit: string; Quantity_Sold: number; Waste_Quantity: number }>;
  expiry_alerts: Array<{
    id: number;
    item_name: string;
    quantity: number;
    unit: string;
    expiry_date: string;
    days_left: number;
    stock_status: string;
    action: string;
  }>;
}

export const retailerApi = {
  dashboard: async (): Promise<RetailerDashboardData> => {
    const { data } = await api.get<RetailerDashboardData>('/retailer/dashboard');
    return data;
  },
  modelStatus: async () => {
    const { data } = await api.get('/retailer/model/status');
    return data;
  },
  listProducts: async (params?: { search?: string; category?: string }): Promise<{ total: number; products: RetailerProductItem[] }> => {
    const { data } = await api.get('/retailer/products', { params });
    return data;
  },
  seedProducts: async (): Promise<{ added_count: number; total_products: number }> => {
    const { data } = await api.post('/retailer/products/seed-dataset');
    return data;
  },
  createProduct: async (payload: {
    product_code: string;
    name: string;
    category: string;
    unit: string;
    minimum_stock_level?: number;
  }): Promise<RetailerProductItem> => {
    const { data } = await api.post('/retailer/products', payload);
    return data;
  },
  updateProduct: async (id: number, payload: Partial<RetailerProductItem>): Promise<RetailerProductItem> => {
    const { data } = await api.put(`/retailer/products/${id}`, payload);
    return data;
  },
  sampleData: async (params: {
    search?: string;
    category?: string;
    store_id?: string;
    start_date?: string;
    end_date?: string;
    sort_by?: string;
    sort_dir?: 'asc' | 'desc';
    page?: number;
    page_size?: number;
  }): Promise<RetailerSampleResponse> => {
    const { data } = await api.get<RetailerSampleResponse>('/retailer/sample-data', { params });
    return data;
  },
  downloadSampleCsv: async (params: {
    search?: string;
    category?: string;
    store_id?: string;
    start_date?: string;
    end_date?: string;
  }) => {
    const resp = await api.get<Blob>('/retailer/sample-data', {
      params: { ...params, format: 'csv' },
      responseType: 'blob',
    });
    const url = URL.createObjectURL(resp.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'retailer_sample_data.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },
  predictBulk: async (payload: {
    product_names: string[];
    prediction_date: string;
    expected_customers: number;
    promotion?: 'Yes' | 'No';
    festival_or_holiday?: 'Yes' | 'No';
    save?: boolean;
  }): Promise<{
    sector: string;
    prediction_date: string;
    expected_customers: number;
    model_version: string | null;
    saved_count: number;
    results: RetailerBulkPredictionRow[];
  }> => {
    const { data } = await api.post('/retailer/predictions/bulk', payload);
    return data;
  },
  listExpiry: async (daysAhead = 7) => {
    const { data } = await api.get('/retailer/expiry', { params: { days_ahead: daysAhead } });
    return data;
  },
};
