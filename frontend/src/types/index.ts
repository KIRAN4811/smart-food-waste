export type FoodStatus = 'Available' | 'Unavailable';
export type MealType = 'Breakfast' | 'Lunch' | 'Snacks' | 'Dinner';
export type StockStatus = 'In Stock' | 'Low Stock' | 'Out of Stock' | 'Expired';
export type ToastType = 'success' | 'error' | 'info';

export interface FoodItem {
  id: number;
  name: string;
  category: string;
  price: number;
  description: string;
  status: FoodStatus;
}

export interface PreparationRecord {
  id: number;
  food_id: number;
  food_name: string | null;
  date: string;
  quantity_prepared: number;
  meal_type: MealType;
}

export interface SalesRecord {
  id: number;
  food_id: number;
  food_name: string | null;
  food_price: number | null;
  date: string;
  quantity_sold: number;
  customer_count: number;
  total_amount: number;
}

export interface WasteRecord {
  id: number;
  food_id: number;
  food_name: string | null;
  date: string;
  leftover_quantity: number;
  waste_quantity: number;
  waste_reason: string;
}

export interface MostWastedItem {
  food_id: number;
  food_name: string;
  total_leftover: number;
  total_waste: number;
}

export interface WasteSummary {
  total_waste: number;
  total_leftover: number;
  daily_waste: number;
  weekly_waste: number;
  monthly_waste: number;
  most_wasted_items: MostWastedItem[];
}

export interface InventoryItem {
  id: number;
  item_name: string;
  quantity: number;
  unit: string;
  purchase_date: string;
  expiry_date: string;
  stock_status: StockStatus;
  supplier_name?: string | null;
  damaged_quantity?: number;
}

export interface HistoricalRecord {
  id: number;
  date: string;
  day_of_week: string;
  food_id: number;
  food_name: string | null;
  meal_type: MealType;
  quantity_prepared: number;
  quantity_sold: number;
  customer_count: number;
  food_cost: number;
  leftover_quantity: number;
  waste_quantity: number;
}

export interface CSVUploadError {
  row: number;
  error: string;
}

export interface CSVUploadResponse {
  message: string;
  inserted_count: number;
  skipped_count: number;
  errors: CSVUploadError[];
}

export interface DailySalesPoint {
  date: string;
  quantity_sold: number;
  total_amount: number;
  customers: number;
}

export interface WeeklyWastePoint {
  week: string;
  leftover_quantity: number;
  waste_quantity: number;
}

export interface MonthlyWastePoint {
  month: string;
  prepared_quantity: number;
  sold_quantity: number;
  waste_quantity: number;
  waste_percentage: number;
}

export interface FoodWasteComparisonPoint {
  food_id: number;
  food_name: string;
  prepared_quantity: number;
  sold_quantity: number;
  leftover_quantity: number;
  waste_quantity: number;
}

export interface RecentActivityItem {
  id: string;
  type: 'preparation' | 'sales' | 'waste' | 'inventory' | 'history';
  title: string;
  detail: string;
  date: string;
}

export interface LowStockAlertItem {
  id: number;
  item_name: string;
  quantity: number;
  unit: string;
  stock_status: string;
  expiry_date: string;
}

export interface DashboardMetrics {
  total_food_prepared: number;
  total_food_sold: number;
  total_food_wasted: number;
  total_leftover: number;
  total_customers: number;
  total_sales_amount: number;
  food_waste_percentage: number;
  total_inventory_items: number;
  low_stock_count: number;
  total_food_items: number;
  historical_records_count: number;
  data_source: 'operational' | 'historical' | 'empty';
  daily_sales_chart: DailySalesPoint[];
  weekly_waste_chart: WeeklyWastePoint[];
  monthly_waste_analysis: MonthlyWastePoint[];
  food_waste_comparison: FoodWasteComparisonPoint[];
  recent_activities: RecentActivityItem[];
  low_stock_alerts: LowStockAlertItem[];
}

export interface ToastMessage {
  id: string;
  type: ToastType;
  message: string;
}

export interface PeriodReportRow {
  period: string;
  quantity_prepared: number;
  quantity_sold: number;
  total_customers: number;
  total_sales_amount: number;
  leftover_quantity: number;
  waste_quantity: number;
  waste_percentage: number;
}

export interface ReportSummary {
  total_prepared: number;
  total_sold: number;
  total_customers: number;
  total_sales_amount: number;
  total_leftover: number;
  total_waste: number;
  waste_percentage: number;
}

export interface ReportOut {
  report_type: string;
  data_source: string;
  start_date: string | null;
  end_date: string | null;
  summary: ReportSummary;
  rows: PeriodReportRow[];
}

export type HistoricalPeriod = 7 | 15 | 30;

export interface HistoricalSalesBarPoint {
  date: string;
  quantity_sold: number;
  customer_count: number;
  demand_rate: number;
}

export interface DemandForecastRequest {
  expected_people: number;
  food_id: number;
  meal_type: MealType;
  prediction_date: string;
  historical_period: HistoricalPeriod;
  planned_preparation?: number | null;
}

export interface DemandForecastResponse {
  expected_people: number;
  food_id: number;
  food_item: string;
  meal_type: MealType;
  prediction_date: string;
  historical_period: number;
  historical_demand_rate: number | null;
  base_plates: number | null;
  recommended_plates: number | null;
  calculation_method: string;
  insufficient_data: boolean;
  warning: string | null;
  records_analyzed: number;
  weekday_matched: boolean;
  average_daily_sales: number | null;
  planned_preparation: number | null;
  comparison_status: 'shortage' | 'surplus' | 'balanced' | null;
  comparison_diff: number | null;
  comparison_message: string | null;
  explanation: string;
  historical_comparison: HistoricalSalesBarPoint[];
}

export interface HistoricalRateOut {
  food_id: number;
  food_item: string;
  meal_type: string;
  historical_period: number;
  historical_demand_rate: number | null;
  average_daily_sales: number | null;
  total_quantity_sold: number;
  total_customer_count: number;
  records_analyzed: number;
  weekday_matched: boolean;
  insufficient_data: boolean;
  calculation_method: string;
  warning: string | null;
  historical_comparison: HistoricalSalesBarPoint[];
}

export interface DemandSaveRequest {
  prediction_date: string;
  food_id: number;
  meal_type: MealType;
  expected_people: number;
  historical_demand_rate: number;
  base_plates: number;
  recommended_plates: number;
  calculation_method: string;
}

export interface DemandPredictionRecord {
  id: number;
  prediction_date: string;
  food_id: number;
  food_name: string | null;
  meal_type: string;
  expected_people: number;
  historical_demand_rate: number;
  buffer_percentage?: number | null;
  buffer_plates?: number | null;
  base_plates: number;
  recommended_plates: number;
  calculation_method: string;
  model_version?: string | null;
  created_at: string;
}

export type OrganizationType = 'canteen' | 'hostel' | 'restaurant' | 'retailer';

export interface UserProfile {
  id: number;
  organization_id: number;
  full_name: string;
  username: string;
  email: string;
  phone: string;
  gender: string | null;
  date_of_birth: string | null;
  address: string;
  city: string;
  state: string;
  country: string;
  organization_name: string;
  organization_type: OrganizationType;
  designation: string;
  department: string | null;
  employee_id: string | null;
  profile_image: string | null;
  role: string;
  account_status: string;
  created_at: string;
  updated_at: string;
  last_login: string | null;
}

export interface RegisterRequest {
  full_name: string;
  username: string;
  email: string;
  password: string;
  confirm_password?: string;
  phone?: string;
  organization_name: string;
  organization_type: OrganizationType;
  designation?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  portal: OrganizationType;
  user: UserProfile;
}

export interface HostelSummary {
  portal: 'hostel';
  organization_name: string;
  total_residents: number;
  todays_expected_meals: number;
  todays_prepared_meals: number;
  meals_prepared: number;
  meals_consumed: number;
  remaining_food: number;
  total_food_wasted: number;
  total_leftover: number;
  food_waste_percentage: number;
  meal_wise_consumption: Array<{
    meal_type: string;
    prepared: number;
    consumed: number;
  }>;
}

export interface RestaurantSummary {
  portal: 'restaurant';
  organization_name: string;
  total_orders: number;
  total_customers: number;
  total_revenue: number;
  food_prepared: number;
  food_sold: number;
  food_wasted: number;
  food_waste_percentage: number;
  best_selling_dishes: Array<{
    food_id: number;
    dish_name: string;
    quantity_sold: number;
    revenue: number;
  }>;
  waste_analysis: FoodWasteComparisonPoint[];
  daily_sales_chart: DailySalesPoint[];
}

export interface RetailerSummary {
  portal: 'retailer';
  organization_name: string;
  total_products: number;
  catalog_products: number;
  stock_items: number;
  total_stock_available: number;
  products_sold: number;
  low_stock_products: number;
  expiring_products: number;
  expired_products: number;
  damaged_units: number;
  total_sales: number;
  product_waste_analysis: Array<{
    product_name: string;
    waste_quantity: number;
  }>;
  expiry_alerts: Array<{
    id: number;
    item_name: string;
    quantity: number;
    unit: string;
    expiry_date: string;
    supplier_name: string | null;
    stock_status: string;
    days_left: number;
  }>;
}

export interface ProfileUpdateRequest {
  full_name?: string;
  username?: string;
  email?: string;
  phone?: string;
  gender?: string | null;
  date_of_birth?: string | null;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  organization_name?: string;
  organization_type?: OrganizationType;
  designation?: string;
  department?: string | null;
  employee_id?: string | null;
}

export interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
  confirm_password: string;
}
