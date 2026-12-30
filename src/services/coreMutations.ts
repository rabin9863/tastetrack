import { auth } from "@/lib/firebase/config";
import { postSale } from "@/services/sales";
import { CoreValidationError } from "@/utils/coreValidation";

export async function submitCoreMutation<T>(uid: string, path: "/api/expenses" | "/api/inventory" | "/api/customers" | "/api/customers/remediation" | "/api/menu/category" | "/api/menu/recipe" | "/api/branches" | "/api/cafe-settings" | "/api/staff" | "/api/staff-access" | "/api/workspace-usage", body: object) {
  const user = auth.currentUser;
  if (!user || user.uid !== uid) throw new CoreValidationError("Sign in again to continue.");
  try {
    return await postSale<T>(user, path, body);
  } catch (error) {
    throw new CoreValidationError(error instanceof Error ? error.message : "The change could not be saved.");
  }
}
