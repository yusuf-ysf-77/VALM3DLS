import AdminRulesWorkspace from "@/components/admin/AdminRulesWorkspace";

export const metadata = {
  title: "Admin 65 Aturan",
  description:
    "Panel Admin VALMEDLS untuk mengelola 65 aturan produksi Forward Chaining JSONB dan 4 profil rute bolak-balik.",
};

export default function AdminRulesPage() {
  return <AdminRulesWorkspace />;
}
