import { OpenOrderWorkspace } from "@/components/operations/OpenOrderWorkspace";

export default async function TableOrderPage({ params }: { params: Promise<{ tableId: string }> }) {
  return <OpenOrderWorkspace tableId={(await params).tableId} />;
}
