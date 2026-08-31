export interface AnalyticsKpi {
  label: string;
  value: string;
  helper: string;
}

export interface AnalyticsBreakdownItem {
  label: string;
  value: string;
  percentage: number;
}

export interface AnalyticsPageData {
  eyebrow: string;
  title: string;
  description: string;
  kpis: AnalyticsKpi[];
  chartTitle: string;
  chartDescription: string;
  chartData: Array<{ label: string; value: number }>;
  valuePrefix?: string;
  breakdownTitle: string;
  breakdownDescription: string;
  breakdownItems: AnalyticsBreakdownItem[];
  insights: Array<{ title: string; description: string }>;
  tableTitle: string;
  tableDescription: string;
  tableColumns: string[];
  tableRows: Array<Array<string>>;
}

export const analyticsPages: Record<string, AnalyticsPageData> = {
  sales: {
    eyebrow: "Sales Analytics",
    title: "Sales Analytics",
    description:
      "Demo view for revenue, orders, average order value, payment behaviour and branch comparison.",
    kpis: [
      { label: "Revenue", value: "NPR 48,320", helper: "Demo revenue for selected period" },
      { label: "Orders", value: "186", helper: "Sample completed orders" },
      { label: "Average Order Value", value: "NPR 260", helper: "Sample average bill" },
      { label: "Sales Growth", value: "Planned", helper: "Calculated after aggregation work" },
    ],
    chartTitle: "Revenue Trend",
    chartDescription: "Sample sales movement for dashboard layout validation.",
    valuePrefix: "NPR ",
    chartData: [
      { label: "Mon", value: 32000 },
      { label: "Tue", value: 38400 },
      { label: "Wed", value: 35600 },
      { label: "Thu", value: 42100 },
      { label: "Fri", value: 48320 },
      { label: "Sat", value: 51400 },
      { label: "Sun", value: 46800 },
    ],
    breakdownTitle: "Payment Methods",
    breakdownDescription: "Nepal-appropriate sample payment categories.",
    breakdownItems: [
      { label: "Cash", value: "Common", percentage: 45 },
      { label: "Digital Wallet", value: "Growing", percentage: 34 },
      { label: "Card", value: "Steady", percentage: 12 },
      { label: "Bank / QR", value: "Emerging", percentage: 9 },
    ],
    insights: [
      {
        title: "Peak evening activity",
        description: "Friday evening appears strongest in this demo view.",
      },
      {
        title: "Payment mix is broadening",
        description: "Cash remains common while digital payment categories are visible.",
      },
    ],
    tableTitle: "Branch Comparison Preview",
    tableDescription: "Example structure for future branch-level sales comparisons.",
    tableColumns: ["Branch", "Revenue", "Orders", "AOV"],
    tableRows: [
      ["Lalitpur Branch", "NPR 28,400", "104", "NPR 273"],
      ["Kathmandu Branch", "NPR 19,920", "82", "NPR 243"],
    ],
  },
  customers: {
    eyebrow: "Customer Analytics",
    title: "Customer Analytics",
    description:
      "Demo view for customer growth, visit behaviour, segmentation and spending patterns.",
    kpis: [
      { label: "Total Customers", value: "412", helper: "Sample customer records" },
      { label: "New Customers", value: "46", helper: "Demo new customer count" },
      { label: "Returning Customers", value: "132", helper: "Sample repeat visitors" },
      { label: "Average Customer Spend", value: "NPR 740", helper: "Demo customer spend" },
    ],
    chartTitle: "Customer Growth",
    chartDescription: "Sample customer movement for the analytics interface.",
    chartData: [
      { label: "Jan", value: 120 },
      { label: "Feb", value: 156 },
      { label: "Mar", value: 192 },
      { label: "Apr", value: 240 },
      { label: "May", value: 318 },
      { label: "Jun", value: 412 },
    ],
    breakdownTitle: "New vs Returning",
    breakdownDescription: "Demo segmentation split.",
    breakdownItems: [
      { label: "Returning", value: "Higher share", percentage: 62 },
      { label: "New", value: "Growing", percentage: 38 },
    ],
    insights: [
      {
        title: "Repeat customers matter",
        description: "Returning customers account for a larger share of recent sample visits.",
      },
      {
        title: "Segmentation is prepared",
        description: "Future work can group customers by recency, frequency and value.",
      },
    ],
    tableTitle: "Top Customers Preview",
    tableDescription: "Demo-only table for future customer analytics layout.",
    tableColumns: ["Customer", "Visits", "Spend", "Favourite Product"],
    tableRows: [
      ["Customer A", "12", "NPR 8,900", "Cafe Latte"],
      ["Customer B", "9", "NPR 6,740", "Chicken Momo"],
      ["Customer C", "8", "NPR 5,880", "Masala Milk Tea"],
    ],
  },
  products: {
    eyebrow: "Product Analytics",
    title: "Product Analytics",
    description: "Demo view for menu revenue, units sold, trends and menu engineering.",
    kpis: [
      { label: "Product Revenue", value: "NPR 36,420", helper: "Sample product revenue" },
      { label: "Units Sold", value: "312", helper: "Demo units sold" },
      { label: "Best-Selling Product", value: "Masala Milk Tea", helper: "Sample top item" },
      { label: "Highest-Margin Product", value: "Cafe Latte", helper: "Demo margin label" },
    ],
    chartTitle: "Product Trends",
    chartDescription: "Sample item performance across selected days.",
    chartData: [
      { label: "Mon", value: 42 },
      { label: "Tue", value: 58 },
      { label: "Wed", value: 52 },
      { label: "Thu", value: 66 },
      { label: "Fri", value: 78 },
      { label: "Sat", value: 84 },
    ],
    breakdownTitle: "Menu Engineering Preview",
    breakdownDescription: "Illustrative menu category performance.",
    breakdownItems: [
      { label: "Beverages", value: "Strong", percentage: 68 },
      { label: "Snacks", value: "Steady", percentage: 52 },
      { label: "Meals", value: "Watch", percentage: 39 },
    ],
    insights: [
      {
        title: "Beverage demand is strong",
        description: "Beverage items lead this sample product mix.",
      },
      {
        title: "One category needs review",
        description: "A food category is showing lower sales than the previous demo period.",
      },
    ],
    tableTitle: "Product Performance",
    tableDescription: "Demo table for item-level performance.",
    tableColumns: ["Product", "Units", "Revenue", "Status"],
    tableRows: [
      ["Masala Milk Tea", "72", "NPR 8,640", "Strong"],
      ["Chicken Momo", "46", "NPR 7,820", "Strong"],
      ["Cafe Latte", "54", "NPR 6,480", "Steady"],
      ["Veg Sandwich", "28", "NPR 4,120", "Watch"],
    ],
  },
  profit: {
    eyebrow: "Profit Analytics",
    title: "Profit Analytics",
    description:
      "Demo view for revenue, expenses, estimated profit and margin patterns.",
    kpis: [
      { label: "Revenue", value: "NPR 48,320", helper: "Demo revenue" },
      { label: "Expenses", value: "NPR 28,700", helper: "Sample expense inputs" },
      { label: "Estimated Profit", value: "NPR 19,620", helper: "Demo estimate only" },
      { label: "Profit Margin", value: "40.6%", helper: "Sample derived display" },
    ],
    chartTitle: "Revenue vs Expenses",
    chartDescription: "Sample trend for profit dashboard composition.",
    valuePrefix: "NPR ",
    chartData: [
      { label: "Jan", value: 142000 },
      { label: "Feb", value: 154000 },
      { label: "Mar", value: 149000 },
      { label: "Apr", value: 171000 },
      { label: "May", value: 184000 },
      { label: "Jun", value: 192000 },
    ],
    breakdownTitle: "Expense Breakdown",
    breakdownDescription: "Sample categories for later expense analytics.",
    breakdownItems: [
      { label: "Ingredients", value: "Highest", percentage: 46 },
      { label: "Staff", value: "Steady", percentage: 28 },
      { label: "Rent / Utilities", value: "Fixed", percentage: 18 },
      { label: "Other", value: "Variable", percentage: 8 },
    ],
    insights: [
      {
        title: "Ingredient cost drives margin",
        description: "Ingredient expense is the largest sample cost category.",
      },
      {
        title: "Profit analytics is estimate-led",
        description: "Future calculations should read pre-aggregated revenue and expense summaries.",
      },
    ],
    tableTitle: "Monthly Profit Trend",
    tableDescription: "Demo structure for profitability review.",
    tableColumns: ["Month", "Revenue", "Expenses", "Estimated Profit"],
    tableRows: [
      ["April", "NPR 171,000", "NPR 104,600", "NPR 66,400"],
      ["May", "NPR 184,000", "NPR 111,800", "NPR 72,200"],
      ["June", "NPR 192,000", "NPR 118,900", "NPR 73,100"],
    ],
  },
};

export const inventoryAnalytics = {
  kpis: [
    { label: "Inventory Value", value: "NPR 86,400", helper: "Sample inventory valuation" },
    { label: "Low Stock Items", value: "7", helper: "Configured threshold preview" },
    { label: "Fast Moving Items", value: "12", helper: "Demo movement category" },
    { label: "Slow Moving Items", value: "5", helper: "Demo movement category" },
  ],
  movement: [
    { label: "Stock Inflow", value: "Supplier deliveries", percentage: 58 },
    { label: "Stock Outflow", value: "Kitchen usage", percentage: 64 },
    { label: "Sell-through", value: "Tracked later", percentage: 47 },
    { label: "Wastage", value: "Under review", percentage: 18 },
  ],
  insights: [
    {
      title: "Threshold review needed",
      description: "Inventory for a frequently used ingredient is approaching its configured threshold.",
    },
    {
      title: "Stock-out estimation is planned",
      description: "Stock-out timing will be added after inventory aggregation is implemented.",
    },
  ],
};

export const reviewAnalytics = {
  kpis: [
    { label: "Reviews", value: "Demo only", helper: "No external review integration active" },
    { label: "Sentiment", value: "Mixed", helper: "Sample sentiment display" },
    { label: "Food Feedback", value: "Positive", helper: "Demo theme category" },
    { label: "Waiting Time", value: "Watch", helper: "Demo theme category" },
  ],
  themes: [
    { label: "Food", value: "Positive", percentage: 70 },
    { label: "Service", value: "Steady", percentage: 56 },
    { label: "Waiting Time", value: "Needs attention", percentage: 38 },
    { label: "Price", value: "Neutral", percentage: 44 },
    { label: "Ambience", value: "Positive", percentage: 62 },
  ],
  insights: [
    {
      title: "Waiting time appears in feedback",
      description: "The demo view highlights waiting-time feedback as a category to review.",
    },
    {
      title: "No review APIs connected",
      description: "External review integrations are not active in this UI milestone.",
    },
  ],
};

export const ambienceAnalytics = {
  kpis: [
    { label: "Music", value: "Observed", helper: "Demo ambience dimension" },
    { label: "Lighting", value: "Observed", helper: "Demo ambience dimension" },
    { label: "Seating", value: "Observed", helper: "Demo ambience dimension" },
    { label: "Occupancy", value: "Observed", helper: "Demo ambience dimension" },
  ],
  relationships: [
    { label: "Music", value: "Engagement pattern", percentage: 52 },
    { label: "Lighting", value: "Spend relationship", percentage: 46 },
    { label: "Seating", value: "Dwell pattern", percentage: 61 },
    { label: "Occupancy", value: "Peak activity", percentage: 67 },
  ],
  insights: [
    {
      title: "Correlation, not causation",
      description:
        "Observed relationships represent correlation and should not be interpreted automatically as causation.",
    },
    {
      title: "Experience data needs careful design",
      description: "Ambience analytics should connect observations to business context without overclaiming.",
    },
  ],
};

export const forecastingPreview = {
  modules: [
    "Sales Forecasting",
    "Order Demand Forecasting",
    "Peak Period Forecasting",
    "Inventory Demand Estimation",
  ],
  notes: [
    "Planned Advanced Analytics",
    "No prediction accuracy is displayed in this milestone",
    "Future models should use aggregated historical summaries",
  ],
};
