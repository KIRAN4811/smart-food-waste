-- ============================================================================
-- SmartFood AI — Complete Supabase PostgreSQL Schema & Row Level Security (RLS)
-- Project: oekpbkvgvnzjyddukcqa
-- Idempotent migration (safe to run once in Supabase SQL Editor).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- ENUMS (created safely only if missing)
-- ----------------------------------------------------------------------------
DO $$ BEGIN
    CREATE TYPE public.portal_type_enum AS ENUM ('canteen', 'hostel', 'restaurant', 'retailer');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE public.user_role_enum AS ENUM ('admin', 'manager', 'staff');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE public.meal_type_enum AS ENUM ('breakfast', 'lunch', 'dinner', 'snacks');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ----------------------------------------------------------------------------
-- COMMON TABLES (1 - 9)
-- ----------------------------------------------------------------------------

-- 1. businesses
CREATE TABLE IF NOT EXISTS public.businesses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    portal_type public.portal_type_enum NOT NULL,
    resident_count INTEGER NOT NULL DEFAULT 0 CHECK (resident_count >= 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_businesses_portal_type ON public.businesses(portal_type);

-- 2. profiles (linked 1:1 to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    portal_type public.portal_type_enum NOT NULL,
    role public.user_role_enum NOT NULL DEFAULT 'staff',
    phone TEXT DEFAULT '',
    designation TEXT DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_profiles_business_id ON public.profiles(business_id);
CREATE INDEX IF NOT EXISTS idx_profiles_portal_type ON public.profiles(portal_type);

-- 3. food_items
CREATE TABLE IF NOT EXISTS public.food_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    food_name TEXT NOT NULL,
    category TEXT NOT NULL,
    unit TEXT NOT NULL DEFAULT 'plate',
    price NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (price >= 0),
    cost_price NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (business_id, food_name)
);
CREATE INDEX IF NOT EXISTS idx_food_items_business_id ON public.food_items(business_id);

-- 4. daily_sales
CREATE TABLE IF NOT EXISTS public.daily_sales (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    food_item_id UUID NOT NULL REFERENCES public.food_items(id) ON DELETE CASCADE,
    sale_date DATE NOT NULL DEFAULT CURRENT_DATE,
    quantity_sold NUMERIC(10, 2) NOT NULL CHECK (quantity_sold >= 0),
    customer_count INTEGER NOT NULL DEFAULT 0 CHECK (customer_count >= 0),
    unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
    total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_daily_sales_business_date ON public.daily_sales(business_id, sale_date);

-- 5. inventory
CREATE TABLE IF NOT EXISTS public.inventory (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    food_item_id UUID REFERENCES public.food_items(id) ON DELETE SET NULL,
    item_name TEXT NOT NULL,
    available_quantity NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (available_quantity >= 0),
    minimum_stock NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (minimum_stock >= 0),
    unit TEXT NOT NULL DEFAULT 'kg',
    expiry_date DATE,
    last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_inventory_business_id ON public.inventory(business_id);

-- 6. food_waste (measured discarded separated from unsold)
CREATE TABLE IF NOT EXISTS public.food_waste (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    food_item_id UUID NOT NULL REFERENCES public.food_items(id) ON DELETE CASCADE,
    waste_date DATE NOT NULL DEFAULT CURRENT_DATE,
    prepared_quantity NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (prepared_quantity >= 0),
    sold_quantity NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (sold_quantity >= 0),
    discarded_quantity NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (discarded_quantity >= 0),
    waste_reason TEXT NOT NULL CHECK (waste_reason IN ('Overproduction', 'Expired', 'Spoiled', 'Unsold', 'Other')),
    unit TEXT NOT NULL DEFAULT 'plate',
    recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_food_waste_business_date ON public.food_waste(business_id, waste_date);

-- 7. demand_predictions
CREATE TABLE IF NOT EXISTS public.demand_predictions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    food_item_id UUID NOT NULL REFERENCES public.food_items(id) ON DELETE CASCADE,
    prediction_date DATE NOT NULL,
    predicted_demand NUMERIC(10, 2) NOT NULL CHECK (predicted_demand >= 0),
    actual_demand NUMERIC(10, 2) CHECK (actual_demand IS NULL OR actual_demand >= 0),
    model_name TEXT NOT NULL DEFAULT 'historical_average',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_demand_predictions_business_date ON public.demand_predictions(business_id, prediction_date);

-- 8. preparation_recommendations
CREATE TABLE IF NOT EXISTS public.preparation_recommendations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    food_item_id UUID NOT NULL REFERENCES public.food_items(id) ON DELETE CASCADE,
    recommendation_date DATE NOT NULL DEFAULT CURRENT_DATE,
    predicted_demand NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (predicted_demand >= 0),
    available_inventory NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (available_inventory >= 0),
    safety_stock NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (safety_stock >= 0),
    recommended_quantity NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (recommended_quantity >= 0),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'completed', 'cancelled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_prep_rec_business_date ON public.preparation_recommendations(business_id, recommendation_date);

-- 9. chat_history (strictly private per user and business)
CREATE TABLE IF NOT EXISTS public.chat_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    session_id TEXT NOT NULL DEFAULT 'default',
    message TEXT NOT NULL,
    response TEXT NOT NULL,
    intent TEXT DEFAULT 'overview',
    source TEXT DEFAULT 'database',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_chat_history_user_business ON public.chat_history(user_id, business_id, created_at);

-- ----------------------------------------------------------------------------
-- HOSTEL TABLES (10 - 12)
-- ----------------------------------------------------------------------------

-- 10. students
CREATE TABLE IF NOT EXISTS public.students (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    student_name TEXT NOT NULL,
    student_code TEXT NOT NULL,
    department TEXT DEFAULT '',
    year INTEGER CHECK (year IS NULL OR (year >= 1 AND year <= 6)),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (business_id, student_code)
);
CREATE INDEX IF NOT EXISTS idx_students_business_id ON public.students(business_id);

-- 11. meal_attendance
CREATE TABLE IF NOT EXISTS public.meal_attendance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    meal_type public.meal_type_enum NOT NULL,
    meal_date DATE NOT NULL DEFAULT CURRENT_DATE,
    attendance_status TEXT NOT NULL DEFAULT 'present' CHECK (attendance_status IN ('present', 'absent', 'leave')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (student_id, meal_date, meal_type)
);
CREATE INDEX IF NOT EXISTS idx_meal_attendance_business_date ON public.meal_attendance(business_id, meal_date);

-- 12. meal_records
CREATE TABLE IF NOT EXISTS public.meal_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    meal_type public.meal_type_enum NOT NULL,
    meal_date DATE NOT NULL DEFAULT CURRENT_DATE,
    meals_prepared NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (meals_prepared >= 0),
    meals_sold NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (meals_sold >= 0),
    meals_remaining NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (meals_remaining >= 0),
    recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_meal_records_business_date ON public.meal_records(business_id, meal_date);

-- ----------------------------------------------------------------------------
-- RESTAURANT TABLES (13 - 16)
-- ----------------------------------------------------------------------------

-- 13. customer_orders
CREATE TABLE IF NOT EXISTS public.customer_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    order_number TEXT NOT NULL,
    customer_name TEXT DEFAULT 'Walk-in Guest',
    channel TEXT NOT NULL DEFAULT 'dine_in' CHECK (channel IN ('dine_in', 'takeaway', 'delivery')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'preparing', 'served', 'cancelled')),
    total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
    order_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (business_id, order_number)
);
CREATE INDEX IF NOT EXISTS idx_customer_orders_business_date ON public.customer_orders(business_id, order_date);

-- 14. order_items
CREATE TABLE IF NOT EXISTS public.order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    order_id UUID NOT NULL REFERENCES public.customer_orders(id) ON DELETE CASCADE,
    food_item_id UUID NOT NULL REFERENCES public.food_items(id) ON DELETE RESTRICT,
    quantity NUMERIC(10, 2) NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
    line_total NUMERIC(12, 2) NOT NULL CHECK (line_total >= 0)
);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items(order_id);

-- 15. ingredients
CREATE TABLE IF NOT EXISTS public.ingredients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    ingredient_name TEXT NOT NULL,
    unit TEXT NOT NULL DEFAULT 'kg',
    cost_per_unit NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (cost_per_unit >= 0),
    supplier_name TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (business_id, ingredient_name)
);

-- 16. ingredient_inventory
CREATE TABLE IF NOT EXISTS public.ingredient_inventory (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    ingredient_id UUID NOT NULL REFERENCES public.ingredients(id) ON DELETE CASCADE,
    available_quantity NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (available_quantity >= 0),
    minimum_stock NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (minimum_stock >= 0),
    expiry_date DATE,
    last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ingredient_inventory_business_id ON public.ingredient_inventory(business_id);

-- ----------------------------------------------------------------------------
-- RETAILER TABLES (17 - 20)
-- ----------------------------------------------------------------------------

-- 17. product_categories
CREATE TABLE IF NOT EXISTS public.product_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    category_name TEXT NOT NULL,
    description TEXT DEFAULT '',
    UNIQUE (business_id, category_name)
);

-- 18. products
CREATE TABLE IF NOT EXISTS public.products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    category_id UUID REFERENCES public.product_categories(id) ON DELETE SET NULL,
    product_name TEXT NOT NULL,
    sku TEXT,
    unit TEXT NOT NULL DEFAULT 'pack',
    mrp NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (mrp >= 0),
    cost_price NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
    minimum_stock NUMERIC(10, 2) NOT NULL DEFAULT 5 CHECK (minimum_stock >= 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (business_id, product_name)
);
CREATE INDEX IF NOT EXISTS idx_products_business_id ON public.products(business_id);

-- 19. product_batches (supports multiple expiry dates per product)
CREATE TABLE IF NOT EXISTS public.product_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    batch_code TEXT NOT NULL,
    quantity_available NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (quantity_available >= 0),
    purchase_date DATE NOT NULL DEFAULT CURRENT_DATE,
    expiry_date DATE NOT NULL,
    supplier_name TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'markdown', 'donated', 'expired', 'cleared')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_product_batches_expiry ON public.product_batches(business_id, expiry_date);

-- 20. retailer_sales
CREATE TABLE IF NOT EXISTS public.retailer_sales (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    batch_id UUID REFERENCES public.product_batches(id) ON DELETE SET NULL,
    sale_date DATE NOT NULL DEFAULT CURRENT_DATE,
    quantity_sold NUMERIC(10, 2) NOT NULL CHECK (quantity_sold >= 0),
    unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
    total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_retailer_sales_business_date ON public.retailer_sales(business_id, sale_date);

-- ----------------------------------------------------------------------------
-- AI & FORECASTING TABLES (21 - 22)
-- ----------------------------------------------------------------------------

-- 21. ml_models
CREATE TABLE IF NOT EXISTS public.ml_models (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    model_name TEXT NOT NULL,
    model_version TEXT NOT NULL DEFAULT '1.0.0',
    algorithm TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    trained_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 22. forecast_metrics
CREATE TABLE IF NOT EXISTS public.forecast_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    model_id UUID NOT NULL REFERENCES public.ml_models(id) ON DELETE CASCADE,
    mae NUMERIC(10, 4),
    rmse NUMERIC(10, 4),
    sample_count INTEGER NOT NULL DEFAULT 0,
    evaluated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- SECURITY HELPER FUNCTIONS (SECURITY DEFINER avoids recursive RLS reads)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_business_id()
RETURNS UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.business_id
  FROM public.profiles p
  WHERE p.id = auth.uid() AND p.is_active = TRUE
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role_enum
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.role
  FROM public.profiles p
  WHERE p.id = auth.uid() AND p.is_active = TRUE
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_portal_type()
RETURNS public.portal_type_enum
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.portal_type
  FROM public.profiles p
  WHERE p.id = auth.uid() AND p.is_active = TRUE
  LIMIT 1;
$$;

-- ----------------------------------------------------------------------------
-- ENABLE ROW LEVEL SECURITY ON EVERY PRIVATE TABLE
-- ----------------------------------------------------------------------------
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_waste ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.demand_predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.preparation_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingredient_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.retailer_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ml_models ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forecast_metrics ENABLE ROW LEVEL SECURITY;

-- businesses: users can read only their own active business
DROP POLICY IF EXISTS businesses_select_own ON public.businesses;
CREATE POLICY businesses_select_own ON public.businesses
  FOR SELECT USING (id = public.current_business_id() AND is_active = TRUE);

DROP POLICY IF EXISTS businesses_update_admin ON public.businesses;
CREATE POLICY businesses_update_admin ON public.businesses
  FOR UPDATE USING (id = public.current_business_id() AND public.current_user_role() IN ('admin', 'manager'));

-- profiles: users can read/update only their own profile (no role/business escalation)
DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT USING (id = auth.uid());

DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE USING (id = auth.uid() AND is_active = TRUE)
  WITH CHECK (id = auth.uid() AND business_id = public.current_business_id() AND role = public.current_user_role());

-- chat_history: strictly private per user AND business
DROP POLICY IF EXISTS chat_history_select_own ON public.chat_history;
CREATE POLICY chat_history_select_own ON public.chat_history
  FOR SELECT USING (user_id = auth.uid() AND business_id = public.current_business_id());

DROP POLICY IF EXISTS chat_history_insert_own ON public.chat_history;
CREATE POLICY chat_history_insert_own ON public.chat_history
  FOR INSERT WITH CHECK (user_id = auth.uid() AND business_id = public.current_business_id());

DROP POLICY IF EXISTS chat_history_delete_own ON public.chat_history;
CREATE POLICY chat_history_delete_own ON public.chat_history
  FOR DELETE USING (user_id = auth.uid() AND business_id = public.current_business_id());

-- Helper loop: enforce strict business_id isolation on all operational tables
DO $$
DECLARE
  tbl TEXT;
  common_tables TEXT[] := ARRAY[
    'food_items', 'daily_sales', 'inventory', 'food_waste',
    'demand_predictions', 'preparation_recommendations',
    'ml_models', 'forecast_metrics'
  ];
  hostel_tables TEXT[] := ARRAY['students', 'meal_attendance', 'meal_records'];
  restaurant_tables TEXT[] := ARRAY['customer_orders', 'order_items', 'ingredients', 'ingredient_inventory'];
  retailer_tables TEXT[] := ARRAY['product_categories', 'products', 'product_batches', 'retailer_sales'];
BEGIN
  FOREACH tbl IN ARRAY common_tables LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I_tenant_select ON public.%I', tbl, tbl);
    EXECUTE format('CREATE POLICY %I_tenant_select ON public.%I FOR SELECT USING (business_id = public.current_business_id())', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I_tenant_insert ON public.%I', tbl, tbl);
    EXECUTE format('CREATE POLICY %I_tenant_insert ON public.%I FOR INSERT WITH CHECK (business_id = public.current_business_id())', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I_tenant_update ON public.%I', tbl, tbl);
    EXECUTE format('CREATE POLICY %I_tenant_update ON public.%I FOR UPDATE USING (business_id = public.current_business_id() AND public.current_user_role() IN (''admin'', ''manager'', ''staff''))', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I_tenant_delete ON public.%I', tbl, tbl);
    EXECUTE format('CREATE POLICY %I_tenant_delete ON public.%I FOR DELETE USING (business_id = public.current_business_id() AND public.current_user_role() IN (''admin'', ''manager''))', tbl, tbl);
  END LOOP;

  FOREACH tbl IN ARRAY hostel_tables LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I_hostel_select ON public.%I', tbl, tbl);
    EXECUTE format('CREATE POLICY %I_hostel_select ON public.%I FOR SELECT USING (business_id = public.current_business_id() AND public.current_portal_type() = ''hostel'')', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I_hostel_write ON public.%I', tbl, tbl);
    EXECUTE format('CREATE POLICY %I_hostel_write ON public.%I FOR ALL USING (business_id = public.current_business_id() AND public.current_portal_type() = ''hostel'') WITH CHECK (business_id = public.current_business_id() AND public.current_portal_type() = ''hostel'')', tbl, tbl);
  END LOOP;

  FOREACH tbl IN ARRAY restaurant_tables LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I_rest_select ON public.%I', tbl, tbl);
    EXECUTE format('CREATE POLICY %I_rest_select ON public.%I FOR SELECT USING (business_id = public.current_business_id() AND public.current_portal_type() = ''restaurant'')', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I_rest_write ON public.%I', tbl, tbl);
    EXECUTE format('CREATE POLICY %I_rest_write ON public.%I FOR ALL USING (business_id = public.current_business_id() AND public.current_portal_type() = ''restaurant'') WITH CHECK (business_id = public.current_business_id() AND public.current_portal_type() = ''restaurant'')', tbl, tbl);
  END LOOP;

  FOREACH tbl IN ARRAY retailer_tables LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I_retail_select ON public.%I', tbl, tbl);
    EXECUTE format('CREATE POLICY %I_retail_select ON public.%I FOR SELECT USING (business_id = public.current_business_id() AND public.current_portal_type() = ''retailer'')', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I_retail_write ON public.%I', tbl, tbl);
    EXECUTE format('CREATE POLICY %I_retail_write ON public.%I FOR ALL USING (business_id = public.current_business_id() AND public.current_portal_type() = ''retailer'') WITH CHECK (business_id = public.current_business_id() AND public.current_portal_type() = ''retailer'')', tbl, tbl);
  END LOOP;
END $$;
