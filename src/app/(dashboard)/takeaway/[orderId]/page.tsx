import { OpenOrderWorkspace } from "@/components/operations/OpenOrderWorkspace";

export default async function TakeawayOrderPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  return <OpenOrderWorkspace key={orderId} orderId={orderId === "new" ? undefined : orderId} />;
}
