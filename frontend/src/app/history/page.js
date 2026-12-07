import HistoryView from "@/components/history/HistoryView";

export const metadata = {
  title: "Riwayat Validasi",
  description:
    "Daftar riwayat sesi validasi aset 3D VALMEDLS beserta filter 4 rute bolak-balik, status kelayakan, dan ekspor laporan.",
};

export default function HistoryPage() {
  return <HistoryView />;
}
