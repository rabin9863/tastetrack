import { orderBy, where } from "firebase/firestore";
import { MENU_ITEMS_COLLECTION } from "@/constants/firestore";
import { createCoreRecord, getCoreRecord, listCoreRecords, updateCoreRecord, type CoreCursor } from "@/services/coreFirestore";
import type { MenuItem, MenuItemStatus } from "@/types/coreDomain";
import { boundedNumber, menuStatuses, option, optionalImage, optionalText, requiredText } from "@/utils/coreValidation";

export type MenuItemInput = Pick<MenuItem,
  "categoryId" | "name" | "description" | "sellingPriceNpr" | "estimatedCostNpr" | "sku" | "status" | "imageUrl" | "trackInventory"
>;

function validateMenuItem(input: MenuItemInput) {
  return {
    categoryId: requiredText(input.categoryId, "a category", 128),
    name: requiredText(input.name, "an item name", 100),
    description: optionalText(input.description, "a description", 500),
    sellingPriceNpr: boundedNumber(input.sellingPriceNpr, "Selling price"),
    estimatedCostNpr: input.estimatedCostNpr == null ? null : boundedNumber(input.estimatedCostNpr, "Estimated cost"),
    sku: optionalText(input.sku, "a SKU", 60),
    status: option(input.status, menuStatuses, "status"),
    imageUrl: optionalImage(input.imageUrl),
    trackInventory: input.trackInventory,
  };
}

export function createMenuItem(cafeId: string, input: MenuItemInput) {
  return createCoreRecord(MENU_ITEMS_COLLECTION, cafeId, validateMenuItem(input));
}

export function updateMenuItem(cafeId: string, id: string, input: MenuItemInput) {
  return updateCoreRecord(MENU_ITEMS_COLLECTION, cafeId, id, validateMenuItem(input));
}

export function setMenuItemStatus(cafeId: string, id: string, status: MenuItemStatus) {
  return updateCoreRecord(MENU_ITEMS_COLLECTION, cafeId, id, { status: option(status, menuStatuses, "status") });
}

export function getMenuItem(cafeId: string, id: string) {
  return getCoreRecord<MenuItem>(MENU_ITEMS_COLLECTION, cafeId, id);
}

export interface MenuFilters {
  categoryId?: string;
  status?: MenuItemStatus;
}

export function listMenuItems(cafeId: string, filters: MenuFilters = {}, cursor: CoreCursor | null = null) {
  return listCoreRecords<MenuItem>(MENU_ITEMS_COLLECTION, cafeId, cursor, [
    ...(filters.categoryId ? [where("categoryId", "==", filters.categoryId)] : []),
    ...(filters.status ? [where("status", "==", filters.status)] : []),
    orderBy("createdAt", "desc"),
  ]);
}
