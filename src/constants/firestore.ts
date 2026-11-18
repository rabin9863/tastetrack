export const USERS_COLLECTION = "users";
export const PLATFORM_USERS_COLLECTION = "platformUsers";
export const CAFE_MEMBERSHIPS_COLLECTION = "cafeMemberships";
export const CAFE_CUSTOMER_RELATIONSHIPS_COLLECTION = "cafeCustomerRelationships";
export const CAFES_COLLECTION = "cafes";
export const BRANCHES_COLLECTION = "branches";
export const SUBSCRIPTIONS_COLLECTION = "subscriptions";

export const WORKSPACE_READ_LIMIT = 25;

export function membershipId(cafeId: string, uid: string) {
  return `${cafeId}__${uid}`;
}

export const CATEGORIES_COLLECTION = "categories";
export const MENU_ITEMS_COLLECTION = "menuItems";
export const CUSTOMERS_COLLECTION = "customers";
export const STAFF_PROFILES_COLLECTION = "staffProfiles";
export const EXPENSES_COLLECTION = "expenses";
export const INVENTORY_ITEMS_COLLECTION = "inventoryItems";
export const BRANCH_INVENTORY_COLLECTION = "branchInventory";
export const BRANCH_STOCK_COLLECTION = "items";
export const INVENTORY_TRANSACTIONS_COLLECTION = "inventoryTransactions";
<<<<<<< Updated upstream
=======

export const ORDERS_COLLECTION = "orders";
export const BILLS_COLLECTION = "bills";
export const SALES_COUNTERS_COLLECTION = "salesCounters";
export const MENU_ITEM_INGREDIENTS_COLLECTION = "menuItemIngredients";
>>>>>>> Stashed changes
