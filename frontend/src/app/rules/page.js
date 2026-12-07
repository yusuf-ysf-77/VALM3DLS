import RulesGuideView from "@/components/rules/RulesGuideView";

export const metadata = {
  title: "Inspeksi 65 Aturan Forward Chaining",
  description:
    "Panduan lengkap cara validasi aset 3D lintas-software menggunakan 65 aturan produksi Forward Chaining (Match-Resolve-Act, Salience, Specificity, Refraction) pada VALMEDLS.",
};

export default function RulesGuidePage() {
  return <RulesGuideView />;
}
