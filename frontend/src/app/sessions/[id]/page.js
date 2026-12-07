import { Suspense } from "react";
import SessionDetailView from "@/components/history/SessionDetailView";

export const metadata = {
  title: "Detail Audit Sesi",
  description:
    "Audit detail hasil validasi aset 3D VALMEDLS termasuk metrik 5 domain, daftar cacat, Inference Trace Log, dan ekspor JSON/PDF.",
};

export default function SessionDetailPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#0a0a0a] pb-16 pt-24 text-center font-mono text-xs text-[#c9d0d6]">
          MEMUAT DETAIL AUDIT VALMEDLS...
        </main>
      }
    >
      <SessionDetailView />
    </Suspense>
  );
}
