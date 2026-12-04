import { recipeRequest } from "@/services/server/menuRecipes";
import { handleSalesRequest } from "@/services/server/salesHttp";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleSalesRequest(request, recipeRequest);
}
