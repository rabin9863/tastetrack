import { SaleDetail } from "@/components/operations/SaleDetail";

export default async function OrderDetailPage({ params }: { params: Promise<{ orderId: string }> }) {
  return <SaleDetail kind="orders" id={(await params).orderId} />;
}
