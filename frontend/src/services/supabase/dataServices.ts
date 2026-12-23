import { requireSupabase } from '../../lib/supabase';

/** Generic helper scoped by PostgreSQL RLS (never disables RLS or trusts frontend role escalation). */
function tableService(tableName: string) {
  return {
    async list(orderColumn = 'created_at', ascending = false) {
      const sb = requireSupabase();
      const { data, error } = await sb
        .from(tableName)
        .select('*')
        .order(orderColumn, { ascending });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
    async insert(payload: Record<string, unknown>) {
      const sb = requireSupabase();
      const { data, error } = await sb.from(tableName).insert(payload).select().single();
      if (error) throw new Error(error.message);
      return data;
    },
    async update(id: number | string, payload: Record<string, unknown>) {
      const sb = requireSupabase();
      const { data, error } = await sb
        .from(tableName)
        .update(payload)
        .eq('id', id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data;
    },
    async remove(id: number | string) {
      const sb = requireSupabase();
      const { error } = await sb.from(tableName).delete().eq('id', id);
      if (error) throw new Error(error.message);
    },
  };
}

export const businessService = tableService('businesses');
export const foodService = tableService('food_items');
export const salesService = tableService('daily_sales');
export const inventoryService = tableService('inventory');
export const wasteService = tableService('food_waste');
export const predictionService = tableService('demand_predictions');
export const recommendationService = tableService('preparation_recommendations');

export const hostelService = {
  students: tableService('students'),
  attendance: tableService('meal_attendance'),
  mealRecords: tableService('meal_records'),
};

export const restaurantService = {
  orders: tableService('customer_orders'),
  orderItems: tableService('order_items'),
  ingredients: tableService('ingredients'),
  ingredientInventory: tableService('ingredient_inventory'),
};

export const retailerService = {
  categories: tableService('product_categories'),
  products: tableService('products'),
  batches: tableService('product_batches'),
  sales: tableService('retailer_sales'),
};

export const chatService = {
  async list(limit = 50) {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('chat_history')
      .select('*')
      .order('created_at', { ascending: true })
      .limit(limit);
    if (error) throw new Error(error.message);
    return data ?? [];
  },
  async clearAll() {
    const sb = requireSupabase();
    const { data: userData } = await sb.auth.getUser();
    if (!userData.user) return;
    const { error } = await sb
      .from('chat_history')
      .delete()
      .eq('user_id', userData.user.id);
    if (error) throw new Error(error.message);
  },
};
