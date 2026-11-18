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
