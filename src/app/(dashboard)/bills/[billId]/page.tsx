import { SaleDetail } from "@/components/operations/SaleDetail";

export default async function BillDetailPage({
  params, searchParams,
}: { params: Promise<{ billId: string }>; searchParams: Promise<{ print?: string }> }) {
  const [{ billId }, { print }] = await Promise.all([params, searchParams]);
  return <SaleDetail kind="bills" id={billId} print={print === "1"} />;
}
