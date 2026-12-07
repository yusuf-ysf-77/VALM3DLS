import ValidateWorkspace from "@/components/validation/ValidateWorkspace";

export const metadata = {
  title: "Workspace Validasi",
  description:
    "Unggah berkas .glb/.gltf, .fbx, atau .obj, pilih 1 dari 4 rute bolak-balik, inspeksi cacat 3D di Three.js, dan tinjau Inference Trace Log VALMEDLS.",
};

export default function ValidatePage() {
  return <ValidateWorkspace />;
}
