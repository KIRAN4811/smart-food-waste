// Clearly labelled demonstration datasets used ONLY when previewing a portal
// that is not the signed-in user's assigned SQLite organisation.
// Never mixed with live SQLite records and never claims to be live ML/AI output.

export const CANTEEN_DEMO = {
  kpis: {
    mealsPrepared: 840,
    mealsSold: 785,
    tomorrowDemand: 810,
    wasteKg: 14.2,
    wasteReductionPct: 18.4,
  },
  dailySales: [
    { day: 'Mon', sold: 760, revenue: 30400 },
    { day: 'Tue', sold: 790, revenue: 31600 },
    { day: 'Wed', sold: 825, revenue: 33000 },
    { day: 'Thu', sold: 745, revenue: 29800 },
    { day: 'Fri', sold: 830, revenue: 33200 },
    { day: 'Sat', sold: 610, revenue: 24400 },
  ],
  actualVsPredicted: [
    { day: 'Mon', actual: 760, planned: 780 },
    { day: 'Tue', actual: 790, planned: 795 },
    { day: 'Wed', actual: 825, planned: 810 },
    { day: 'Thu', actual: 745, planned: 770 },
    { day: 'Fri', actual: 830, planned: 820 },
    { day: 'Sat', actual: 610, planned: 640 },
  ],
  mostWasted: [
    { item: 'Rice', wasteKg: 4.8, plates: 22 },
    { item: 'Sambar', wasteKg: 3.1, plates: 16 },
    { item: 'Chapati', wasteKg: 2.6, plates: 14 },
    { item: 'Idli', wasteKg: 2.1, plates: 12 },
    { item: 'Curd Rice', wasteKg: 1.6, plates: 8 },
  ],
  recommendations: [
    { id: 1, item: 'Idli', mealType: 'Breakfast', avgSold: 215, recommended: 220, previousWaste: 4, action: 'Keep steady' },
    { id: 2, item: 'Veg Meals', mealType: 'Lunch', avgSold: 290, recommended: 295, previousWaste: 18, action: 'Reduce by 12 plates' },
    { id: 3, item: 'Biryani', mealType: 'Lunch', avgSold: 185, recommended: 190, previousWaste: 3, action: 'High demand item' },
    { id: 4, item: 'Dosa', mealType: 'Breakfast', avgSold: 140, recommended: 145, previousWaste: 5, action: 'Cook fresh batches' },
    { id: 5, item: 'Chapati', mealType: 'Snacks', avgSold: 95, recommended: 90, previousWaste: 11, action: 'Trim evening batch' },
  ],
};

export const HOSTEL_DEMO = {
  kpis: {
    registeredStudents: 520,
    expectedMeals: 1380,
    breakfastDemand: 465,
    lunchDemand: 480,
    dinnerDemand: 435,
    dailyWasteKg: 18.6,
  },
  weeklyConsumption: [
    { day: 'Mon', breakfast: 470, lunch: 492, dinner: 448 },
    { day: 'Tue', breakfast: 462, lunch: 485, dinner: 430 },
    { day: 'Wed', breakfast: 480, lunch: 498, dinner: 455 },
    { day: 'Thu', breakfast: 455, lunch: 476, dinner: 425 },
    { day: 'Fri', breakfast: 448, lunch: 460, dinner: 410 },
    { day: 'Sat', breakfast: 390, lunch: 415, dinner: 380 },
    { day: 'Sun', breakfast: 410, lunch: 440, dinner: 395 },
  ],
  mealForecast: [
    { meal: 'Breakfast', expected: 465, prepared: 475, avgLeftover: 10 },
    { meal: 'Lunch', expected: 480, prepared: 490, avgLeftover: 12 },
    { meal: 'Dinner', expected: 435, prepared: 450, avgLeftover: 15 },
  ],
  attendanceRecords: [
    { id: 1, date: '2026-12-22', hostelBlock: 'Block A (Boys)', mealType: 'Breakfast', registered: 260, attending: 238, status: 'Confirmed' },
    { id: 2, date: '2026-12-22', hostelBlock: 'Block B (Girls)', mealType: 'Breakfast', registered: 260, attending: 227, status: 'Confirmed' },
    { id: 3, date: '2026-12-22', hostelBlock: 'Block A (Boys)', mealType: 'Lunch', registered: 260, attending: 245, status: 'Confirmed' },
    { id: 4, date: '2026-12-22', hostelBlock: 'Block B (Girls)', mealType: 'Lunch', registered: 260, attending: 235, status: 'Pending' },
    { id: 5, date: '2026-12-22', hostelBlock: 'Block A (Boys)', mealType: 'Dinner', registered: 260, attending: 220, status: 'Pending' },
    { id: 6, date: '2026-12-22', hostelBlock: 'Block B (Girls)', mealType: 'Dinner', registered: 260, attending: 215, status: 'Pending' },
  ],
  mealSlots: {
    Breakfast: [
      { id: 1, item: 'Idli & Sambar', planned: 250, served: 238, leftover: 12, status: 'Completed' },
      { id: 2, item: 'Upma & Chutney', planned: 140, served: 132, leftover: 8, status: 'Completed' },
      { id: 3, item: 'Bread & Milk', planned: 95, served: 95, leftover: 0, status: 'Completed' },
    ],
    Lunch: [
      { id: 1, item: 'Steamed Rice', planned: 490, served: 472, leftover: 18, status: 'Scheduled' },
      { id: 2, item: 'Dal Tadka', planned: 490, served: 480, leftover: 10, status: 'Scheduled' },
      { id: 3, item: 'Mixed Veg Curry', planned: 475, served: 460, leftover: 15, status: 'Scheduled' },
    ],
    Dinner: [
      { id: 1, item: 'Chapati', planned: 450, served: 432, leftover: 18, status: 'Scheduled' },
      { id: 2, item: 'Paneer Masala', planned: 440, served: 435, leftover: 5, status: 'Scheduled' },
      { id: 3, item: 'Curd Rice', planned: 210, served: 196, leftover: 14, status: 'Scheduled' },
    ],
  },
};

export const RESTAURANT_DEMO = {
  kpis: {
    totalOrders: 248,
    dailyRevenue: 84650,
    predictedDemand: 265,
    wasteKg: 9.4,
    bestSeller: 'Hyderabadi Biryani',
  },
  salesPerformance: [
    { day: 'Mon', revenue: 62400, orders: 188 },
    { day: 'Tue', revenue: 68100, orders: 204 },
    { day: 'Wed', revenue: 74200, orders: 221 },
    { day: 'Thu', revenue: 71900, orders: 215 },
    { day: 'Fri', revenue: 95400, orders: 282 },
    { day: 'Sat', revenue: 112800, orders: 334 },
  ],
  actualVsPredictedOrders: [
    { day: 'Mon', actual: 188, planned: 195 },
    { day: 'Tue', actual: 204, planned: 200 },
    { day: 'Wed', actual: 221, planned: 218 },
    { day: 'Thu', actual: 215, planned: 222 },
    { day: 'Fri', actual: 282, planned: 270 },
    { day: 'Sat', actual: 334, planned: 325 },
  ],
  bestSellers: [
    { dish: 'Hyderabadi Biryani', orders: 94, revenue: 28200 },
    { dish: 'Paneer Butter Masala', orders: 68, revenue: 17680 },
    { dish: 'Masala Dosa', orders: 56, revenue: 7280 },
    { dish: 'Veg Fried Rice', orders: 49, revenue: 9310 },
  ],
  ingredientStatus: [
    { name: 'Basmati Rice', stock: '18 kg', status: 'In Stock' },
    { name: 'Fresh Paneer', stock: '2.5 kg', status: 'Low Stock' },
    { name: 'Tomatoes', stock: '14 kg', status: 'In Stock' },
    { name: 'Cooking Oil', stock: '3 L', status: 'Low Stock' },
  ],
  orders: [
    { id: 'ORD-1041', customer: 'Ananya Rao', dish: 'Hyderabadi Biryani', qty: 3, amount: 900, channel: 'Dine-In', status: 'Served' },
    { id: 'ORD-1042', customer: 'Karthik M.', dish: 'Paneer Butter Masala', qty: 2, amount: 520, channel: 'Takeaway', status: 'Preparing' },
    { id: 'ORD-1043', customer: 'Priya Nair', dish: 'Veg Fried Rice', qty: 4, amount: 760, channel: 'Delivery', status: 'Served' },
    { id: 'ORD-1044', customer: 'Rohan Desai', dish: 'Masala Dosa', qty: 2, amount: 260, channel: 'Dine-In', status: 'Pending' },
  ],
};

export const RETAILER_DEMO = {
  kpis: {
    totalProducts: 142,
    stockAvailable: 3480,
    dailySales: 58900,
    nearExpiry: 11,
    predictedDemand: 615,
    lowStockAlerts: 7,
  },
  productSales: [
    { product: 'Fresh Milk 1L', sold: 145, stock: 38 },
    { product: 'Whole Wheat Bread', sold: 98, stock: 22 },
    { product: 'Curd Tub 400g', sold: 84, stock: 16 },
    { product: 'Paneer Pack', sold: 62, stock: 12 },
    { product: 'Fruit Juice 1L', sold: 51, stock: 45 },
  ],
  expiryRows: [
    { id: 1, product: 'Fresh Milk 1L', batch: 'B-204', stock: 18, unit: 'packs', expiryDate: '2026-12-23', daysLeft: 1, supplier: 'Heritage Dairy', action: '40% Markdown' },
    { id: 2, product: 'Whole Wheat Bread', batch: 'W-118', stock: 12, unit: 'loaves', expiryDate: '2026-12-24', daysLeft: 2, supplier: 'Harvest Bake', action: 'Bundle Offer' },
    { id: 3, product: 'Curd Tub 400g', batch: 'C-089', stock: 16, unit: 'tubs', expiryDate: '2026-12-25', daysLeft: 3, supplier: 'Heritage Dairy', action: 'Front Shelf' },
    { id: 4, product: 'Greek Yogurt', batch: 'G-044', stock: 9, unit: 'cups', expiryDate: '2026-12-22', daysLeft: 0, supplier: 'MilkyMist', action: 'Remove / Donate' },
    { id: 5, product: 'Paneer 200g', batch: 'P-311', stock: 14, unit: 'packs', expiryDate: '2026-12-26', daysLeft: 4, supplier: 'Amul Foods', action: 'Monitor' },
  ],
  surplusRows: [
    { id: 1, product: 'Whole Wheat Bread', qty: 10, originalPrice: 55, clearancePrice: 35, channel: 'Evening Markdown', status: 'Active' },
    { id: 2, product: 'Fresh Milk 1L', qty: 12, originalPrice: 64, clearancePrice: 40, channel: 'Flash Sale', status: 'Active' },
    { id: 3, product: 'Banana Bunch', qty: 8, originalPrice: 50, clearancePrice: 0, channel: 'Community Donation', status: 'Scheduled' },
    { id: 4, product: 'Muffin Box (6pc)', qty: 6, originalPrice: 180, clearancePrice: 100, channel: 'Clearance Rack', status: 'Cleared' },
  ],
};
