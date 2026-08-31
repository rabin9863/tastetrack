export type ModulePageKey =
  | "cafe-overview"
  | "business-insights"
  | "sales-analytics"
  | "customer-analytics"
  | "product-analytics"
  | "profit-analytics"
  | "inventory-analytics"
  | "staff-analytics"
  | "review-analytics"
  | "ambience-analytics"
  | "forecasting"
  | "pos"
  | "orders"
  | "bills"
  | "customers"
  | "menu"
  | "inventory"
  | "expenses"
  | "staff"
  | "branches"
  | "data-import"
  | "reports"
  | "subscription"
  | "cafe-settings"
  | "super-admin-dashboard"
  | "super-admin-cafes"
  | "super-admin-plans"
  | "super-admin-subscriptions"
  | "super-admin-imports"
  | "super-admin-users"
  | "super-admin-settings"
  | "customer-dashboard"
  | "customer-orders"
  | "customer-bills"
  | "customer-spending"
  | "customer-rewards"
  | "customer-profile";

export interface ModulePageContent {
  eyebrow: string;
  title: string;
  description: string;
  plannedFor: string;
  notes: string[];
}

export const modulePages: Record<ModulePageKey, ModulePageContent> = {
  "cafe-overview": {
    eyebrow: "Cafe Workspace",
    title: "Overview",
    description: "A foundation page for cafe-level KPIs, alerts, and analytics summaries.",
    plannedFor: "Current foundation milestone",
    notes: ["Shared dashboard shell", "Role-aware navigation", "Mock-only preview values"],
  },
  "business-insights": {
    eyebrow: "Cafe Analytics",
    title: "Business Insights",
    description: "A future executive summary for cafe health, growth signals, and priorities.",
    plannedFor: "Next analytics milestone",
    notes: ["Pre-aggregated metrics", "Branch-aware filtering", "No raw order scans"],
  },
  "sales-analytics": {
    eyebrow: "Cafe Analytics",
    title: "Sales Analytics",
    description: "A planned module for sales trends, revenue views, and order performance.",
    plannedFor: "Next analytics milestone",
    notes: ["Daily summaries", "Monthly summaries", "Small dashboard reads"],
  },
  "customer-analytics": {
    eyebrow: "Cafe Analytics",
    title: "Customer Analytics",
    description: "A planned module for customer behavior, retention, and visit patterns.",
    plannedFor: "Future customer analytics milestone",
    notes: ["Customer summary documents", "Privacy-aware profile access", "Segment-ready structure"],
  },
  "product-analytics": {
    eyebrow: "Cafe Analytics",
    title: "Product Analytics",
    description: "A planned module for menu performance, product mix, and item-level demand.",
    plannedFor: "Future product analytics milestone",
    notes: ["Product summaries", "Menu performance views", "Inventory linkage"],
  },
  "profit-analytics": {
    eyebrow: "Cafe Analytics",
    title: "Profit Analytics",
    description: "A planned module for margin signals, expense impact, and profitability trends.",
    plannedFor: "Future profitability milestone",
    notes: ["Owner-only visibility", "Expense summaries", "Plan for cost inputs"],
  },
  "inventory-analytics": {
    eyebrow: "Cafe Analytics",
    title: "Inventory Analytics",
    description: "A planned module for stock movement, reorder signals, and usage trends.",
    plannedFor: "Future inventory milestone",
    notes: ["Inventory summaries", "Branch-level stock", "Low-stock alert foundation"],
  },
  "staff-analytics": {
    eyebrow: "Cafe Analytics",
    title: "Staff Analytics",
    description: "A planned module for staff activity, shift performance, and service patterns.",
    plannedFor: "Future staff milestone",
    notes: ["Role-scoped access", "Operational summaries", "No payroll implementation yet"],
  },
  "review-analytics": {
    eyebrow: "Cafe Analytics",
    title: "Review Analytics",
    description: "A planned module for review themes, sentiment direction, and service feedback.",
    plannedFor: "Future review milestone",
    notes: ["Review summaries", "Theme tagging later", "No external review ingestion yet"],
  },
  "ambience-analytics": {
    eyebrow: "Cafe Analytics",
    title: "Ambience Analytics",
    description: "A planned module for ambience feedback and cafe experience signals.",
    plannedFor: "Future experience milestone",
    notes: ["Feedback categories", "Branch comparison later", "No sensor integrations"],
  },
  forecasting: {
    eyebrow: "Predictive Analytics",
    title: "Forecasting",
    description: "A planned workspace for demand forecasts and predictive cafe planning.",
    plannedFor: "Future predictive analytics milestone",
    notes: ["Prepared data contracts", "No machine learning in this milestone", "Aggregation-first inputs"],
  },
  pos: {
    eyebrow: "Operations",
    title: "POS",
    description: "A placeholder for future point-of-sale workflows connected to analytics.",
    plannedFor: "Future operations milestone",
    notes: ["No payment processing", "No production transaction writes", "Role-limited staff access"],
  },
  orders: {
    eyebrow: "Operations",
    title: "Orders",
    description: "A placeholder for future order management and operational order lists.",
    plannedFor: "Future operations milestone",
    notes: ["Paginated list expected", "Tenant-owned records", "Aggregation events later"],
  },
  bills: {
    eyebrow: "Operations",
    title: "Bills",
    description: "A placeholder for future bill viewing, settlement status, and receipts.",
    plannedFor: "Future operations milestone",
    notes: ["No payment gateway", "Scoped access", "Prepared billing route"],
  },
  customers: {
    eyebrow: "Operations",
    title: "Customers",
    description: "A placeholder for future customer records and cafe-facing customer views.",
    plannedFor: "Future customer milestone",
    notes: ["Paginated records", "Privacy-aware fields", "Analytics summaries later"],
  },
  menu: {
    eyebrow: "Operations",
    title: "Menu",
    description: "A placeholder for future menu items, pricing, and product setup.",
    plannedFor: "Future product milestone",
    notes: ["Product catalog types later", "Storage-ready image path", "No sample Firestore writes"],
  },
  inventory: {
    eyebrow: "Operations",
    title: "Inventory",
    description: "A placeholder for future stock records, suppliers, and reorder workflows.",
    plannedFor: "Future inventory milestone",
    notes: ["Branch-owned data", "Paginated operational list", "Summary documents later"],
  },
  expenses: {
    eyebrow: "Operations",
    title: "Expenses",
    description: "A placeholder for future expense tracking and cost visibility.",
    plannedFor: "Future profitability milestone",
    notes: ["Owner/admin workflow", "No accounting integration", "Profit summaries later"],
  },
  staff: {
    eyebrow: "Operations",
    title: "Staff",
    description: "A placeholder for future staff records, roles, and branch assignments.",
    plannedFor: "Future staff milestone",
    notes: ["Membership model prepared", "Branch access later", "No payroll implementation"],
  },
  branches: {
    eyebrow: "Operations",
    title: "Branches",
    description: "A placeholder for future multi-branch cafe administration.",
    plannedFor: "Future SaaS milestone",
    notes: ["Branch type prepared", "Branch-aware analytics", "Tenant isolation required"],
  },
  "data-import": {
    eyebrow: "Data",
    title: "Data Import",
    description: "A placeholder for future historical imports and one-time aggregation workflows.",
    plannedFor: "Future import milestone",
    notes: ["No CSV processing yet", "Process once later", "Aggregate once later"],
  },
  reports: {
    eyebrow: "Reports",
    title: "Reports",
    description: "A placeholder for future exportable reports and scheduled summaries.",
    plannedFor: "Future reporting milestone",
    notes: ["Reusable report routes", "Aggregation-backed data", "No PDF generation yet"],
  },
  subscription: {
    eyebrow: "Billing",
    title: "Subscription",
    description: "A placeholder for future cafe subscription status and plan management.",
    plannedFor: "Future billing milestone",
    notes: ["No payment gateway", "Plan type prepared", "Owner-scoped access"],
  },
  "cafe-settings": {
    eyebrow: "Settings",
    title: "Cafe Settings",
    description: "A placeholder for future tenant configuration, profile, and access settings.",
    plannedFor: "Future configuration milestone",
    notes: ["Tenant settings", "Slow-changing cache candidate", "No live updates yet"],
  },
  "super-admin-dashboard": {
    eyebrow: "Platform",
    title: "Super Admin Dashboard",
    description: "A foundation page for platform-wide cafe, subscription, and user monitoring.",
    plannedFor: "Current foundation milestone",
    notes: ["Platform role shell", "Admin route group", "No production datasets"],
  },
  "super-admin-cafes": {
    eyebrow: "Platform",
    title: "Cafes",
    description: "A placeholder for future cafe onboarding and tenant lifecycle management.",
    plannedFor: "Future platform milestone",
    notes: ["Tenant registry later", "Status controls later", "No seeded cafe collection"],
  },
  "super-admin-plans": {
    eyebrow: "Platform",
    title: "Subscription Plans",
    description: "A placeholder for future plan catalog configuration.",
    plannedFor: "Future billing milestone",
    notes: ["Plan type prepared", "Replaceable frontend sample plans", "No payment gateway"],
  },
  "super-admin-subscriptions": {
    eyebrow: "Platform",
    title: "Subscriptions",
    description: "A placeholder for future subscription oversight and cafe billing status.",
    plannedFor: "Future billing milestone",
    notes: ["Subscription type prepared", "Gateway integration later", "No backend simulation"],
  },
  "super-admin-imports": {
    eyebrow: "Platform",
    title: "Data Imports",
    description: "A placeholder for future import monitoring and historical aggregation jobs.",
    plannedFor: "Future import milestone",
    notes: ["No CSV processing", "One-time aggregation plan", "Admin visibility later"],
  },
  "super-admin-users": {
    eyebrow: "Platform",
    title: "Users",
    description: "A placeholder for future user oversight, roles, and access support.",
    plannedFor: "Future access milestone",
    notes: ["User profile type prepared", "Role table documented", "No fake auth flows"],
  },
  "super-admin-settings": {
    eyebrow: "Platform",
    title: "Settings",
    description: "A placeholder for future platform configuration and operational settings.",
    plannedFor: "Future platform milestone",
    notes: ["Slow-changing configuration", "Admin-only access", "No production settings writes"],
  },
  "customer-dashboard": {
    eyebrow: "Customer",
    title: "Dashboard",
    description: "A foundation page for a customer-facing account overview.",
    plannedFor: "Current foundation milestone",
    notes: ["Customer shell", "Customer navigation", "No personal data stored"],
  },
  "customer-orders": {
    eyebrow: "Customer",
    title: "Orders",
    description: "A placeholder for future customer order history.",
    plannedFor: "Future customer milestone",
    notes: ["User-scoped reads", "Paginated history", "No order backend yet"],
  },
  "customer-bills": {
    eyebrow: "Customer",
    title: "Bills",
    description: "A placeholder for future customer bill history and receipt views.",
    plannedFor: "Future customer milestone",
    notes: ["User-scoped reads", "No payment gateway", "Receipt views later"],
  },
  "customer-spending": {
    eyebrow: "Customer",
    title: "Spending",
    description: "A placeholder for future personal spending trends.",
    plannedFor: "Future customer analytics milestone",
    notes: ["Customer summaries later", "No raw bill scans", "Privacy-scoped analytics"],
  },
  "customer-rewards": {
    eyebrow: "Customer",
    title: "Rewards",
    description: "A placeholder for future loyalty points and reward history.",
    plannedFor: "Future loyalty milestone",
    notes: ["No reward engine yet", "Customer-scoped data", "Cafe rules later"],
  },
  "customer-profile": {
    eyebrow: "Customer",
    title: "Profile",
    description: "A placeholder for future profile management and account preferences.",
    plannedFor: "Future account milestone",
    notes: ["Firebase Auth later", "Profile type prepared", "No phone OTP yet"],
  },
};
