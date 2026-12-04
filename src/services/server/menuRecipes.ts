import { FieldValue, type DocumentSnapshot, type Firestore, type Transaction } from "firebase-admin/firestore";
import { INVENTORY_ITEMS_COLLECTION, MENU_ITEM_INGREDIENTS_COLLECTION, MENU_ITEMS_COLLECTION } from "@/constants/firestore";
import { authorizeCoreMutation, salesId, SalesRequestError } from "@/services/server/salesAccess";
import { inventoryUnits, type InventoryItem } from "@/types/coreDomain";
import { option, quantityInThousandths } from "@/utils/coreValidation";
import { estimateMenuCost, type RecipeLine } from "@/utils/menuCost";

export function recipeLines(record: DocumentSnapshot | undefined, cafeId: string, menuItemId: string): RecipeLine[] {
  const data = record?.data();
  return data?.cafeId === cafeId && data.menuItemId === menuItemId && Array.isArray(data.ingredients) && data.ingredients.length <= 30
    ? data.ingredients : [];
}

export async function readRecipeInventory(transaction: Transaction, db: Firestore, lines: RecipeLine[]) {
  const ids = [...new Set(lines.map((line) => line?.inventoryItemId).filter((id) => typeof id === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(id)))];
  const inventory = new Map<string, InventoryItem>();
  for (let start = 0; start < ids.length; start += 200) {
    const refs = ids.slice(start, start + 200).map((id) => db.collection(INVENTORY_ITEMS_COLLECTION).doc(id));
    const records = await transaction.getAll(...refs);
    for (const record of records) if (record.exists) inventory.set(record.id, record.data() as InventoryItem);
  }
  return inventory;
}

export function recipeRequest(db: Firestore, uid: string, body: unknown) {
  const input = body as { cafeId?: unknown; menuItemId?: unknown; action?: string; ingredients?: unknown[] } | null;
  const cafeId = salesId(input?.cafeId);
  const menuItemId = salesId(input?.menuItemId);
  const recipe = db.collection(MENU_ITEM_INGREDIENTS_COLLECTION).doc(menuItemId);
  const action = input?.action;
  if (action !== "read" && action !== "save") throw new SalesRequestError("Choose a recipe action.");
  return db.runTransaction(async (transaction) => {
    await authorizeCoreMutation(transaction, db, uid, cafeId, "menu:manage", "menu");
    const [menu, previous] = await transaction.getAll(db.collection(MENU_ITEMS_COLLECTION).doc(menuItemId), recipe);
    if (menu.get("cafeId") !== cafeId) throw new SalesRequestError("Menu item not found.", 404);
    if (previous.exists && (previous.get("cafeId") !== cafeId || previous.get("menuItemId") !== menuItemId)) {
      throw new SalesRequestError("The recipe belongs to a different menu item.", 409);
    }
    const choices = await transaction.get(db.collection(INVENTORY_ITEMS_COLLECTION).where("cafeId", "==", cafeId)
      .select("name", "unit", "status", "estimatedUnitCostNpr").limit(501));
    if (choices.size > 500) throw new SalesRequestError("This cafe exceeds the in-app ingredient catalog limit.", 409);
    const inventory = new Map(choices.docs.map((doc) => [doc.id, { ...doc.data(), id: doc.id, cafeId } as InventoryItem]));
    let ingredients = recipeLines(previous, cafeId, menuItemId);
    if (action === "save") {
      if (!Array.isArray(input?.ingredients) || input.ingredients.length > 30) throw new SalesRequestError("Choose up to 30 ingredients.");
      ingredients = input.ingredients.map((value) => {
        const line = value as Partial<RecipeLine> | null;
        const id = salesId(line?.inventoryItemId);
        const quantity = quantityInThousandths(line?.quantityRequired ?? NaN);
        const unit = option(line?.unit ?? "", inventoryUnits, "unit");
        const item = inventory.get(id);
        if (item?.status !== "active" || item.unit !== unit || !quantity) {
          throw new SalesRequestError("Choose an active ingredient, its inventory unit, and a positive quantity.");
        }
        return { inventoryItemId: id, quantityRequired: quantity / 1000, unit };
      });
      if (new Set(ingredients.map(({ inventoryItemId }) => inventoryItemId)).size !== ingredients.length) {
        throw new SalesRequestError("Combine quantities for the same ingredient.");
      }
      transaction.set(recipe, { cafeId, menuItemId, ingredients, updatedAt: FieldValue.serverTimestamp(), updatedByUserId: uid });
    }
    return {
      ingredients,
      options: [...inventory.values()].sort((a, b) => a.name.localeCompare(b.name)).map(({ id, name, status, unit, estimatedUnitCostNpr }) => ({
        id, name, status, unit, estimatedUnitCostNpr: estimatedUnitCostNpr ?? null,
      })),
      ...estimateMenuCost(cafeId, menu.get("estimatedCostNpr"), ingredients, inventory),
    };
  });
}
