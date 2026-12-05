import { Badge } from "@/components/ui/Badge";
import { formatDate, trialEnd } from "@/services/cafeService";
import type { CafeStatus, Subscription, SubscriptionStatus, UserStatus } from "@/types";

const labels = {
  active: "Active", pending: "Pending", rejected: "Rejected", suspended: "Suspended",
  trial: "Trial", past_due: "Past due", cancelled: "Cancelled", disabled: "Disabled",
};

export function StatusBadge({ status }: { status?: CafeStatus | SubscriptionStatus | UserStatus }) {
  if (!status) return <Badge>Unassigned</Badge>;
  return <Badge variant={status === "active" ? "success" : status === "trial" ? "info" : "warning"}>{labels[status]}</Badge>;
}

export function SubscriptionDate({ subscription }: { subscription: Subscription }) {
  const trial = subscription.status === "trial";
  const date = trial ? trialEnd(subscription) : subscription.renewalDate;
  return date ? (
    <span className="flex flex-col">
      <span>{formatDate(date)}</span>
      <span className="text-xs opacity-75">{trial ? "Trial end" : "Renewal"}</span>
    </span>
  ) : <span className="opacity-75">Not scheduled</span>;
}
