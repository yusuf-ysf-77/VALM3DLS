// Auto-synced from prisma/rules.seed.json (4 profiles + 65 rules)
export const SEED_VERSION = "1.0.0";

export const SOFTWARE_PROFILES = [
  {
    "id": "prof-0001-valmedls",
    "code": "BLENDER_TO_UE5",
    "name": "Blender -> Unreal Engine 5",
    "sourceSoftware": "Blender",
    "targetSoftware": "Unreal Engine 5",
    "unitScale": 100,
    "upAxis": "+Z",
    "handedness": "LEFT_HANDED",
    "normalConvention": "DIRECTX",
    "isActive": true
  },
  {
    "id": "prof-0002-valmedls",
    "code": "UE5_TO_BLENDER",
    "name": "Unreal Engine 5 -> Blender",
    "sourceSoftware": "Unreal Engine 5",
    "targetSoftware": "Blender",
    "unitScale": 0.01,
    "upAxis": "+Z",
    "handedness": "RIGHT_HANDED",
    "normalConvention": "OPENGL",
    "isActive": true
  },
  {
    "id": "prof-0003-valmedls",
    "code": "BLENDER_TO_UNITY",
    "name": "Blender -> Unity",
    "sourceSoftware": "Blender",
    "targetSoftware": "Unity",
    "unitScale": 1,
    "upAxis": "+Y",
    "handedness": "LEFT_HANDED",
    "normalConvention": "OPENGL",
    "isActive": true
  },
  {
    "id": "prof-0004-valmedls",
    "code": "UNITY_TO_BLENDER",
    "name": "Unity -> Blender",
    "sourceSoftware": "Unity",
    "targetSoftware": "Blender",
    "unitScale": 1,
    "upAxis": "+Z",
    "handedness": "RIGHT_HANDED",
    "normalConvention": "OPENGL",
    "isActive": true
  }
];

export const INITIAL_RULES = [
  {
    "id": "rule-0001-valmedls",
    "profileId": null,
    "ruleCode": "R-SYS-01",
    "name": "Format Berkas Tidak Didukung",
    "profileCode": null,
    "domain": "SYSTEM",
    "tier": 1,
    "severity": "CRITICAL",
    "salience": 100,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "file_format",
          "operator": "NOT_IN",
          "value": [
            "GLB",
            "GLTF",
            "FBX",
            "OBJ"
          ]
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:invalid_format",
        "value": true
      },
      "emitDefect": true,
      "message": "Format berkas tidak termasuk format pertukaran 3D yang didukung sistem."
    },
    "recommendation": "Ekspor ulang aset ke format .glb/.gltf (ISO/IEC 12113), .fbx, atau .obj.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0002-valmedls",
    "profileId": null,
    "ruleCode": "R-SYS-02",
    "name": "Ukuran Berkas Melampaui Batas 100 MB",
    "profileCode": null,
    "domain": "SYSTEM",
    "tier": 1,
    "severity": "CRITICAL",
    "salience": 99,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "file_size_mb",
          "operator": ">",
          "value": 100
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:file_size_exceeded",
        "value": true
      },
      "emitDefect": true,
      "message": "Ukuran berkas melebihi ambang aman maksimal 100 MB untuk pemrosesan peramban."
    },
    "recommendation": "Kompresi tekstur atau optimasi kepadatan mesh agar ukuran berkas <= 100 MB.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0003-valmedls",
    "profileId": null,
    "ruleCode": "R-SYS-03",
    "name": "Peringatan Ukuran Berkas Besar (50-100 MB)",
    "profileCode": null,
    "domain": "SYSTEM",
    "tier": 1,
    "severity": "WARNING",
    "salience": 98,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "file_size_mb",
          "operator": ">",
          "value": 50
        },
        {
          "fact": "file_size_mb",
          "operator": "<=",
          "value": 100
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:large_file_warning",
        "value": true
      },
      "emitDefect": true,
      "message": "Ukuran berkas berada di rentang 50-100 MB dan mendekati batas aman memori peramban."
    },
    "recommendation": "Pertimbangkan kompresi tekstur atau pengurangan geometri sebelum impor massal.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0004-valmedls",
    "profileId": null,
    "ruleCode": "R-SYS-04",
    "name": "Berkas Tidak Memiliki Geometri Mesh",
    "profileCode": null,
    "domain": "SYSTEM",
    "tier": 1,
    "severity": "CRITICAL",
    "salience": 97,
    "conditionsJson": {
      "logic": "OR",
      "clauses": [
        {
          "fact": "mesh_count",
          "operator": "==",
          "value": 0
        },
        {
          "fact": "vertex_count",
          "operator": "==",
          "value": 0
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:empty_mesh_fatal",
        "value": true
      },
      "emitDefect": true,
      "message": "Berkas 3D tidak memuat objek mesh maupun vertex yang valid."
    },
    "recommendation": "Periksa kembali pilihan Selected Objects dan centang Mesh saat ekspor dari aplikasi sumber.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0005-valmedls",
    "profileId": null,
    "ruleCode": "R-SYS-05",
    "name": "Aktivasi Mode Cepat Otomatis (>500.000 Segitiga)",
    "profileCode": null,
    "domain": "SYSTEM",
    "tier": 1,
    "severity": "INFO",
    "salience": 96,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "triangle_count",
          "operator": ">",
          "value": 500000
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:high_poly_fast_mode",
        "value": true
      },
      "emitDefect": true,
      "message": "Jumlah segitiga melampaui 500.000; Mode Cepat diaktifkan dan pratinjau 3D Three.js dinonaktifkan otomatis."
    },
    "recommendation": "Lakukan decimation atau retopology apabila aset ditujukan untuk rendering real-time di game engine.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0006-valmedls",
    "profileId": null,
    "ruleCode": "R-GEO-01",
    "name": "Koordinat Vertex Korup (NaN / Infinity)",
    "profileCode": null,
    "domain": "GEOMETRY",
    "tier": 1,
    "severity": "CRITICAL",
    "salience": 92,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "nan_or_inf_vertices",
          "operator": ">",
          "value": 0
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:corrupt_vertex_coords",
        "value": true
      },
      "emitDefect": true,
      "message": "Ditemukan koordinat vertex bernilai NaN atau Infinity yang dapat menyebabkan crash impor."
    },
    "recommendation": "Bersihkan atau rekonstruksi mesh bermasalah sebelum melakukan ekspor ulang.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0007-valmedls",
    "profileId": null,
    "ruleCode": "R-GEO-02",
    "name": "Tepi Non-Manifold Terdeteksi",
    "profileCode": null,
    "domain": "GEOMETRY",
    "tier": 1,
    "severity": "CRITICAL",
    "salience": 91,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "non_manifold_edges",
          "operator": ">",
          "value": 0
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:has_non_manifold",
        "value": true
      },
      "emitDefect": true,
      "message": "Ditemukan tepi non-manifold yang dapat merusak shading, UV unwrapping, dan collision."
    },
    "recommendation": "Jalankan Select -> Select All by Trait -> Non Manifold dan Merge by Distance di Edit Mode Blender.",
    "visualMarker": "NON_MANIFOLD_EDGES",
    "isActive": true
  },
  {
    "id": "rule-0008-valmedls",
    "profileId": null,
    "ruleCode": "R-GEO-03",
    "name": "Bidang Luas Nol (Zero-Area Faces)",
    "profileCode": null,
    "domain": "GEOMETRY",
    "tier": 1,
    "severity": "CRITICAL",
    "salience": 90,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "zero_area_faces",
          "operator": ">",
          "value": 0
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:has_zero_area_faces",
        "value": true
      },
      "emitDefect": true,
      "message": "Ditemukan bidang permukaan bernilai luas nol (zero-area faces)."
    },
    "recommendation": "Jalankan Mesh -> Clean Up -> Degenerate Dissolve di Blender untuk menghapus bidang nol.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0009-valmedls",
    "profileId": null,
    "ruleCode": "R-GEO-04",
    "name": "Segitiga Degeneratif Terdeteksi",
    "profileCode": null,
    "domain": "GEOMETRY",
    "tier": 1,
    "severity": "WARNING",
    "salience": 89,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "degenerate_triangles",
          "operator": ">",
          "value": 0
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:has_degenerate_tris",
        "value": true
      },
      "emitDefect": true,
      "message": "Terdapat segitiga degeneratif dengan titik bertumpuk yang berpotensi menimbulkan artefak."
    },
    "recommendation": "Hapus segitiga degeneratif memakai fitur Clean Up pada aplikasi pemodelan sebelum ekspor.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0010-valmedls",
    "profileId": null,
    "ruleCode": "R-GEO-05",
    "name": "Orientasi Normal Permukaan Terbalik",
    "profileCode": null,
    "domain": "GEOMETRY",
    "tier": 1,
    "severity": "CRITICAL",
    "salience": 88,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "inverted_normals_ratio",
          "operator": ">",
          "value": 0.25
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:has_inverted_normals",
        "value": true
      },
      "emitDefect": true,
      "message": "Lebih dari 25% bidang memiliki orientasi normal menghadap ke dalam."
    },
    "recommendation": "Pilih seluruh face di Edit Mode Blender lalu jalankan Recalculate Outside (Shift+N).",
    "visualMarker": "INVERTED_NORMALS",
    "isActive": true
  },
  {
    "id": "rule-0011-valmedls",
    "profileId": null,
    "ruleCode": "R-GEO-06",
    "name": "Poligon N-gon (>4 Sisi) pada FBX/OBJ",
    "profileCode": null,
    "domain": "GEOMETRY",
    "tier": 1,
    "severity": "WARNING",
    "salience": 86,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "file_format",
          "operator": "IN",
          "value": [
            "FBX",
            "OBJ"
          ]
        },
        {
          "fact": "ngon_count",
          "operator": ">",
          "value": 0
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:has_ngons",
        "value": true
      },
      "emitDefect": true,
      "message": "Ditemukan poligon N-gon (>4 sisi) pada berkas FBX/OBJ yang rawan salah triangulasi di engine."
    },
    "recommendation": "Ubah N-gon menjadi quad atau segitiga melalui modifier Triangulate sebelum ekspor.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0012-valmedls",
    "profileId": null,
    "ruleCode": "R-GEO-07",
    "name": "Rasio Vertex Duplikat Tinggi",
    "profileCode": null,
    "domain": "GEOMETRY",
    "tier": 1,
    "severity": "WARNING",
    "salience": 85,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "duplicate_vertices_ratio",
          "operator": ">",
          "value": 0.15
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:unmerged_vertices",
        "value": true
      },
      "emitDefect": true,
      "message": "Lebih dari 15% vertex terindikasi duplikat pada posisi koordinat yang sama."
    },
    "recommendation": "Jalankan Merge by Distance di Edit Mode untuk menyatukan vertex duplikat dan meringankan mesh.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0013-valmedls",
    "profileId": null,
    "ruleCode": "R-GEO-08",
    "name": "Geometri Lepas (Loose Vertices / Edges)",
    "profileCode": null,
    "domain": "GEOMETRY",
    "tier": 1,
    "severity": "WARNING",
    "salience": 84,
    "conditionsJson": {
      "logic": "OR",
      "clauses": [
        {
          "fact": "loose_vertices_count",
          "operator": ">",
          "value": 0
        },
        {
          "fact": "loose_edges_count",
          "operator": ">",
          "value": 0
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:has_loose_geometry",
        "value": true
      },
      "emitDefect": true,
      "message": "Terdapat titik atau ruas melayang yang tidak terhubung ke bidang permukaan mana pun."
    },
    "recommendation": "Jalankan Mesh -> Clean Up -> Delete Loose di Blender sebelum ekspor ulang.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0014-valmedls",
    "profileId": null,
    "ruleCode": "R-GEO-09",
    "name": "Atribut Vertex Normals Tidak Tersedia",
    "profileCode": null,
    "domain": "GEOMETRY",
    "tier": 1,
    "severity": "WARNING",
    "salience": 83,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "missing_vertex_normals",
          "operator": "==",
          "value": true
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:missing_normals",
        "value": true
      },
      "emitDefect": true,
      "message": "Berkas geometri tidak menyertakan data vertex normals eksplisit."
    },
    "recommendation": "Aktifkan opsi Write Normals saat ekspor atau aktifkan Compute Normals pada pengaturan impor engine.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0015-valmedls",
    "profileId": "prof-0001-valmedls",
    "ruleCode": "R-GEO-10",
    "name": "Aset Padat UE5 Tanpa Rantai LOD",
    "profileCode": "BLENDER_TO_UE5",
    "domain": "GEOMETRY",
    "tier": 1,
    "severity": "WARNING",
    "salience": 82,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "triangle_count",
          "operator": ">",
          "value": 100000
        },
        {
          "fact": "triangle_count",
          "operator": "<=",
          "value": 500000
        },
        {
          "fact": "has_lod_chain",
          "operator": "==",
          "value": false
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:ue5_lod_or_nanite_needed",
        "value": true
      },
      "emitDefect": true,
      "message": "Aset melebihi 100.000 segitiga tanpa rantai LOD untuk target Unreal Engine 5."
    },
    "recommendation": "Siapkan minimal LOD0-LOD2 atau aktifkan opsi Build Nanite saat mengimpor Static Mesh di UE5.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0016-valmedls",
    "profileId": "prof-0003-valmedls",
    "ruleCode": "R-GEO-11",
    "name": "Submesh Melebihi Batas 16-bit Index Unity",
    "profileCode": "BLENDER_TO_UNITY",
    "domain": "GEOMETRY",
    "tier": 1,
    "severity": "WARNING",
    "salience": 82,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "max_submesh_vertices",
          "operator": ">",
          "value": 65535
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:unity_index_format_32bit_needed",
        "value": true
      },
      "emitDefect": true,
      "message": "Terdapat submesh dengan lebih dari 65.535 vertex yang melampaui buffer indeks 16-bit Unity."
    },
    "recommendation": "Pisahkan mesh menjadi beberapa bagian lebih kecil atau pastikan Unity menggunakan Index Format 32-bit.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0017-valmedls",
    "profileId": null,
    "ruleCode": "R-GEO-12",
    "name": "Anggaran Poligon Cukup Padat (250K-500K)",
    "profileCode": null,
    "domain": "GEOMETRY",
    "tier": 1,
    "severity": "INFO",
    "salience": 80,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "triangle_count",
          "operator": ">",
          "value": 250000
        },
        {
          "fact": "triangle_count",
          "operator": "<=",
          "value": 500000
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:heavy_mesh_budget",
        "value": true
      },
      "emitDefect": true,
      "message": "Kepadatan poligon berada di kisaran 250.000 hingga 500.000 segitiga."
    },
    "recommendation": "Pertimbangkan optimasi retopology atau baking detail tinggi ke normal map jika dipakai sebagai aset real-time.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0018-valmedls",
    "profileId": null,
    "ruleCode": "R-GEO-13",
    "name": "Risiko Kegagalan Collision & LOD Otomatis (Tingkat 2)",
    "profileCode": null,
    "domain": "GEOMETRY",
    "tier": 2,
    "severity": "CRITICAL",
    "salience": 76,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "fact:has_non_manifold",
          "operator": "==",
          "value": true
        },
        {
          "fact": "fact:has_zero_area_faces",
          "operator": "==",
          "value": true
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:collision_and_lod_failure_risk",
        "value": true
      },
      "emitDefect": true,
      "message": "Kombinasi tepi non-manifold dan zero-area faces berisiko tinggi menggagalkan pembuatan collision dan LOD."
    },
    "recommendation": "Perbaiki seluruh tepi non-manifold dan bidang luas nol sebelum membangun collision volume di game engine.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0019-valmedls",
    "profileId": null,
    "ruleCode": "R-SCL-01",
    "name": "Skala Negatif Membalik Winding Order",
    "profileCode": null,
    "domain": "SCALE",
    "tier": 1,
    "severity": "CRITICAL",
    "salience": 95,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "has_negative_scale",
          "operator": "==",
          "value": true
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:negative_scale_winding_flip",
        "value": true
      },
      "emitDefect": true,
      "message": "Ditemukan nilai skala negatif pada node objek yang membalik arah winding order segitiga."
    },
    "recommendation": "Terapkan Ctrl+A -> Apply Scale di Blender lalu jalankan Recalculate Outside pada normal permukaan.",
    "visualMarker": "BOUNDING_BOX_SCALE",
    "isActive": true
  },
  {
    "id": "rule-0020-valmedls",
    "profileId": null,
    "ruleCode": "R-SCL-02",
    "name": "Skala Bernilai Nol (Matriks Singular)",
    "profileCode": null,
    "domain": "SCALE",
    "tier": 1,
    "severity": "CRITICAL",
    "salience": 94,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "has_zero_scale_axis",
          "operator": "==",
          "value": true
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:singular_scale_matrix",
        "value": true
      },
      "emitDefect": true,
      "message": "Terdapat sumbu skala bernilai 0 yang menyebabkan matriks transformasi singular dan objek kolaps."
    },
    "recommendation": "Ubah nilai skala sumbu menjadi angka positif valid lalu terapkan Apply Scale.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0021-valmedls",
    "profileId": "prof-0001-valmedls",
    "ruleCode": "R-SCL-03",
    "name": "Konflik Skala Mikro 100x Blender ke UE5",
    "profileCode": "BLENDER_TO_UE5",
    "domain": "SCALE",
    "tier": 1,
    "severity": "CRITICAL",
    "salience": 93,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "file_format",
          "operator": "==",
          "value": "FBX"
        },
        {
          "fact": "unit_scale_factor",
          "operator": "==",
          "value": 1
        },
        {
          "fact": "max_bbox_extent",
          "operator": "<",
          "value": 0.05
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:ue5_micro_scale_100x",
        "value": true
      },
      "emitDefect": true,
      "message": "Dimensi berkas terlalu kecil akibat selisih konvensi meter Blender terhadap sentimeter UE5 (100x)."
    },
    "recommendation": "Setel Unit Scale ke 0,01 (cm) di Blender atau terapkan Apply Scale sebelum ekspor FBX ke UE5.",
    "visualMarker": "BOUNDING_BOX_SCALE",
    "isActive": true
  },
  {
    "id": "rule-0022-valmedls",
    "profileId": "prof-0001-valmedls",
    "ruleCode": "R-SCL-04",
    "name": "Konflik Skala Raksasa Blender ke UE5",
    "profileCode": "BLENDER_TO_UE5",
    "domain": "SCALE",
    "tier": 1,
    "severity": "CRITICAL",
    "salience": 92,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "max_bbox_extent",
          "operator": ">",
          "value": 500
        },
        {
          "fact": "unit_scale_factor",
          "operator": "!=",
          "value": 0.01
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:ue5_giant_scale_mismatch",
        "value": true
      },
      "emitDefect": true,
      "message": "Dimensi bounding box melampaui 500 unit tanpa faktor skala sentimeter UE5."
    },
    "recommendation": "Periksa skala fisik objek dan pastikan konversi satuan meter ke sentimeter sesuai standar adegan UE5.",
    "visualMarker": "BOUNDING_BOX_SCALE",
    "isActive": true
  },
  {
    "id": "rule-0023-valmedls",
    "profileId": "prof-0002-valmedls",
    "ruleCode": "R-SCL-05",
    "name": "Konflik Skala Raksasa 100x UE5 ke Blender",
    "profileCode": "UE5_TO_BLENDER",
    "domain": "SCALE",
    "tier": 1,
    "severity": "CRITICAL",
    "salience": 93,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "max_bbox_extent",
          "operator": ">",
          "value": 50
        },
        {
          "fact": "source_unit_cm",
          "operator": "==",
          "value": true
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:blender_giant_100x_from_ue5",
        "value": true
      },
      "emitDefect": true,
      "message": "Aset bersatuan sentimeter dari UE5 membesar 100x saat masuk ke ruang meter Blender."
    },
    "recommendation": "Atur faktor Scale sebesar 0,01 saat mengimpor berkas dari Unreal Engine 5 ke Blender lalu Apply Scale.",
    "visualMarker": "BOUNDING_BOX_SCALE",
    "isActive": true
  },
  {
    "id": "rule-0024-valmedls",
    "profileId": "prof-0003-valmedls",
    "ruleCode": "R-SCL-06",
    "name": "Offset Rotasi Sumbu +Z ke +Y (Blender ke Unity)",
    "profileCode": "BLENDER_TO_UNITY",
    "domain": "SCALE",
    "tier": 1,
    "severity": "WARNING",
    "salience": 91,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "up_axis",
          "operator": "==",
          "value": "+Z"
        },
        {
          "fact": "root_rotation_x_applied",
          "operator": "==",
          "value": false
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:unity_z_up_rotation_offset",
        "value": true
      },
      "emitDefect": true,
      "message": "Orientasi +Z up Blender belum disesuaikan terhadap +Y up Unity sehingga rawan rotasi -90 derajat pada sumbu X."
    },
    "recommendation": "Aktifkan Apply Transform dengan orientasi -Z Forward dan +Y Up pada dialog ekspor FBX Blender.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0025-valmedls",
    "profileId": "prof-0004-valmedls",
    "ruleCode": "R-SCL-07",
    "name": "Offset Rotasi Sumbu +Y ke +Z (Unity ke Blender)",
    "profileCode": "UNITY_TO_BLENDER",
    "domain": "SCALE",
    "tier": 1,
    "severity": "WARNING",
    "salience": 91,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "up_axis",
          "operator": "==",
          "value": "+Y"
        },
        {
          "fact": "root_rotation_x_deg",
          "operator": "!=",
          "value": 0
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:blender_y_up_rotation_offset",
        "value": true
      },
      "emitDefect": true,
      "message": "Aset dari Unity (+Y up) masih membawa sisa rotasi sumbu X pada hierarki root di Blender."
    },
    "recommendation": "Jalankan Ctrl+A -> Apply Rotation setelah impor ke Blender agar rotasi bersih di (0, 0, 0).",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0026-valmedls",
    "profileId": null,
    "ruleCode": "R-SCL-08",
    "name": "Transformasi Skala Belum Dibekukan",
    "profileCode": null,
    "domain": "SCALE",
    "tier": 1,
    "severity": "WARNING",
    "salience": 87,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "unapplied_scale_nodes",
          "operator": ">",
          "value": 0
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:unapplied_scale",
        "value": true
      },
      "emitDefect": true,
      "message": "Ditemukan node objek dengan skala belum seragam di (1, 1, 1)."
    },
    "recommendation": "Pilih objek terkait dan jalankan Apply Scale (Ctrl+A) sebelum ekspor lintas perangkat lunak.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0027-valmedls",
    "profileId": null,
    "ruleCode": "R-SCL-09",
    "name": "Transformasi Rotasi Belum Dibekukan",
    "profileCode": null,
    "domain": "SCALE",
    "tier": 1,
    "severity": "WARNING",
    "salience": 86,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "unapplied_rotation_nodes",
          "operator": ">",
          "value": 0
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:unapplied_rotation",
        "value": true
      },
      "emitDefect": true,
      "message": "Ditemukan node objek yang masih memiliki nilai rotasi tidak nol pada transformasi lokal."
    },
    "recommendation": "Bekukan rotasi objek ke (0, 0, 0) dengan Apply Rotation agar arah hadap konsisten di engine.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0028-valmedls",
    "profileId": null,
    "ruleCode": "R-SCL-10",
    "name": "Posisi Pivot Jauh dari Titik Origin (0,0,0)",
    "profileCode": null,
    "domain": "SCALE",
    "tier": 1,
    "severity": "INFO",
    "salience": 83,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "pivot_offset_from_origin",
          "operator": ">",
          "value": 1
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:off_center_pivot",
        "value": true
      },
      "emitDefect": true,
      "message": "Titik pivot objek berada lebih dari 1 unit dari koordinat pusat dunia (0, 0, 0)."
    },
    "recommendation": "Pindahkan origin objek ke pusat bagian bawah mesh dan posisikan di (0, 0, 0) sebelum ekspor.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0029-valmedls",
    "profileId": "prof-0004-valmedls",
    "ruleCode": "R-SCL-11",
    "name": "Risiko Pembalikan Handedness Unity ke Blender",
    "profileCode": "UNITY_TO_BLENDER",
    "domain": "SCALE",
    "tier": 1,
    "severity": "WARNING",
    "salience": 82,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "handedness_flipped_warning",
          "operator": "==",
          "value": true
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:handedness_mirror_risk",
        "value": true
      },
      "emitDefect": true,
      "message": "Perpindahan dari koordinat left-handed Unity ke right-handed Blender berpotensi membalik orientasi sumbu X."
    },
    "recommendation": "Periksa simetri model dan arah teks atau decal setelah proses impor ke Blender.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0030-valmedls",
    "profileId": null,
    "ruleCode": "R-SCL-12",
    "name": "Risiko Rendering Terbalik Inside-Out Parah (Tingkat 2)",
    "profileCode": null,
    "domain": "SCALE",
    "tier": 2,
    "severity": "CRITICAL",
    "salience": 74,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "fact:negative_scale_winding_flip",
          "operator": "==",
          "value": true
        },
        {
          "fact": "fact:has_inverted_normals",
          "operator": "==",
          "value": true
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:severe_inside_out_rendering",
        "value": true
      },
      "emitDefect": true,
      "message": "Gabungan skala negatif dan normal terbalik dipastikan menyebabkan objek tembus pandang (inside-out) di engine."
    },
    "recommendation": "Wajib jalankan Apply Scale terlebih dahulu, lalu Recalculate Normals Outside sebelum ekspor ulang.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0031-valmedls",
    "profileId": null,
    "ruleCode": "R-UV-01",
    "name": "Kanal UV Utama (UV0) Tidak Ditemukan",
    "profileCode": null,
    "domain": "UV",
    "tier": 1,
    "severity": "CRITICAL",
    "salience": 89,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "uv_channel_count",
          "operator": "==",
          "value": 0
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:missing_primary_uv",
        "value": true
      },
      "emitDefect": true,
      "message": "Mesh tidak memiliki koordinat pemetaan tekstur utama (UV0)."
    },
    "recommendation": "Lakukan UV Unwrap pada seluruh bagian mesh sebelum mengekspor aset.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0032-valmedls",
    "profileId": null,
    "ruleCode": "R-UV-02",
    "name": "Data Koordinat UV0 Korup (NaN / Infinity)",
    "profileCode": null,
    "domain": "UV",
    "tier": 1,
    "severity": "CRITICAL",
    "salience": 88,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "uv0_has_nan_or_inf",
          "operator": "==",
          "value": true
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:corrupt_uv0_data",
        "value": true
      },
      "emitDefect": true,
      "message": "Koordinat UV0 mengandung nilai NaN atau Infinity yang merusak pemetaan tekstur."
    },
    "recommendation": "Hapus peta UV yang rusak lalu lakukan UV Unwrap ulang di Blender.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0033-valmedls",
    "profileId": "prof-0001-valmedls",
    "ruleCode": "R-UV-03",
    "name": "Kanal Lightmap UV (UV1) Hilang untuk UE5",
    "profileCode": "BLENDER_TO_UE5",
    "domain": "UV",
    "tier": 1,
    "severity": "CRITICAL",
    "salience": 87,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "is_static_mesh",
          "operator": "==",
          "value": true
        },
        {
          "fact": "uv_channel_count",
          "operator": "<",
          "value": 2
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:ue5_missing_lightmap_uv2",
        "value": true
      },
      "emitDefect": true,
      "message": "Static Mesh untuk Unreal Engine 5 tidak memiliki kanal UV kedua khusus Lightmap."
    },
    "recommendation": "Tambahkan UV Map kedua (UV1) bebas tumpang tindih atau aktifkan Generate Lightmap UVs di UE5.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0034-valmedls",
    "profileId": "prof-0003-valmedls",
    "ruleCode": "R-UV-04",
    "name": "Kanal Lightmap UV (UV2) Hilang untuk Unity",
    "profileCode": "BLENDER_TO_UNITY",
    "domain": "UV",
    "tier": 1,
    "severity": "WARNING",
    "salience": 86,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "is_static_mesh",
          "operator": "==",
          "value": true
        },
        {
          "fact": "uv_channel_count",
          "operator": "<",
          "value": 2
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:unity_missing_lightmap_uv2",
        "value": true
      },
      "emitDefect": true,
      "message": "Aset statis untuk Unity belum memiliki kanal UV kedua untuk baked lighting."
    },
    "recommendation": "Tambahkan kanal UV kedua atau centang Generate Lightmap UVs di Model Importer Unity.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0035-valmedls",
    "profileId": null,
    "ruleCode": "R-UV-05",
    "name": "Pulau Lightmap UV Keluar Rentang [0, 1]",
    "profileCode": null,
    "domain": "UV",
    "tier": 1,
    "severity": "CRITICAL",
    "salience": 85,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "uv_channel_count",
          "operator": ">=",
          "value": 2
        },
        {
          "fact": "uv2_out_of_bounds_ratio",
          "operator": ">",
          "value": 0
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:lightmap_uv2_oob",
        "value": true
      },
      "emitDefect": true,
      "message": "Terdapat koordinat kanal Lightmap UV yang berada di luar rentang baku [0, 1]."
    },
    "recommendation": "Gunakan Pack Islands di UV Editor agar seluruh pulau Lightmap UV masuk penuh ke area [0, 1].",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0036-valmedls",
    "profileId": null,
    "ruleCode": "R-UV-06",
    "name": "Pulau Lightmap UV Saling Tumpang Tindih",
    "profileCode": null,
    "domain": "UV",
    "tier": 1,
    "severity": "CRITICAL",
    "salience": 85,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "uv_channel_count",
          "operator": ">=",
          "value": 2
        },
        {
          "fact": "uv2_overlap_ratio",
          "operator": ">",
          "value": 0.01
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:lightmap_uv2_overlap",
        "value": true
      },
      "emitDefect": true,
      "message": "Lebih dari 1% area pulau pada kanal Lightmap UV saling bertumpuk."
    },
    "recommendation": "Pisahkan dan kemas ulang pulau UV2 dengan margin minimal 0,02 agar tidak muncul artefak bayangan.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0037-valmedls",
    "profileId": null,
    "ruleCode": "R-UV-07",
    "name": "Tumpang Tindih Tinggi pada UV0",
    "profileCode": null,
    "domain": "UV",
    "tier": 1,
    "severity": "WARNING",
    "salience": 81,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "uv0_overlap_ratio",
          "operator": ">",
          "value": 0.05
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:uv0_texture_overlap",
        "value": true
      },
      "emitDefect": true,
      "message": "Lebih dari 5% pulau pada UV0 saling tumpang tindih."
    },
    "recommendation": "Periksa apakah tumpang tindih disengaja untuk simetri mirrored UV; pisahkan jika aset akan di-bake.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0038-valmedls",
    "profileId": null,
    "ruleCode": "R-UV-08",
    "name": "Koordinat UV0 di Luar [0, 1] (UDIM / Tiling)",
    "profileCode": null,
    "domain": "UV",
    "tier": 1,
    "severity": "INFO",
    "salience": 80,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "uv0_out_of_bounds_ratio",
          "operator": ">",
          "value": 0
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:uv0_udim_or_tiling_detected",
        "value": true
      },
      "emitDefect": true,
      "message": "Koordinat UV0 melampaui batas [0, 1] (pola UDIM atau tekstur berulang)."
    },
    "recommendation": "Pastikan dukungan Virtual Texturing/UDIM atau mode Texture Wrap Repeat aktif di engine tujuan.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0039-valmedls",
    "profileId": "prof-0002-valmedls",
    "ruleCode": "R-UV-09",
    "name": "Kanal UV Tambahan dari UE5 ke Blender",
    "profileCode": "UE5_TO_BLENDER",
    "domain": "UV",
    "tier": 1,
    "severity": "INFO",
    "salience": 79,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "uv_channel_count",
          "operator": ">",
          "value": 2
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:ue5_extra_uv_channels",
        "value": true
      },
      "emitDefect": true,
      "message": "Ditemukan lebih dari 2 kanal UV bawaan hasil ekspor Unreal Engine 5."
    },
    "recommendation": "Pastikan kanal Active Render UV di Object Data Properties Blender menunjuk ke UV0.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0040-valmedls",
    "profileId": null,
    "ruleCode": "R-UV-10",
    "name": "Kegagalan Lightmap Baking Diprediksi (Tingkat 2)",
    "profileCode": null,
    "domain": "UV",
    "tier": 2,
    "severity": "CRITICAL",
    "salience": 72,
    "conditionsJson": {
      "logic": "OR",
      "clauses": [
        {
          "fact": "fact:lightmap_uv2_oob",
          "operator": "==",
          "value": true
        },
        {
          "fact": "fact:lightmap_uv2_overlap",
          "operator": "==",
          "value": true
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:lightmap_baking_will_fail",
        "value": true
      },
      "emitDefect": true,
      "message": "Cacat rentang atau tumpang tindih pada UV2 dipastikan memicu bercak hitam saat lightmap baking."
    },
    "recommendation": "Kemas ulang seluruh pulau UV2 bebas tumpang tindih di dalam [0, 1] sebelum proses bake pencahayaan.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0041-valmedls",
    "profileId": null,
    "ruleCode": "R-MAT-01",
    "name": "Aset Tidak Memiliki Material",
    "profileCode": null,
    "domain": "MATERIAL",
    "tier": 1,
    "severity": "WARNING",
    "salience": 85,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "material_count",
          "operator": "==",
          "value": 0
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:missing_material",
        "value": true
      },
      "emitDefect": true,
      "message": "Mesh tidak memiliki definisi material PBR yang terpasang."
    },
    "recommendation": "Tetapkan minimal satu material Principled BSDF sebelum mengekspor aset.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0042-valmedls",
    "profileId": null,
    "ruleCode": "R-MAT-02",
    "name": "Slot Material Kosong Terdeteksi",
    "profileCode": null,
    "domain": "MATERIAL",
    "tier": 1,
    "severity": "WARNING",
    "salience": 84,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "unused_material_slots",
          "operator": ">",
          "value": 0
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:empty_material_slots",
        "value": true
      },
      "emitDefect": true,
      "message": "Ditemukan slot material tidak terpakai yang dapat menambah beban draw call."
    },
    "recommendation": "Bersihkan slot material kosong melalui Clean Up -> Unused Data-Blocks di Blender.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0043-valmedls",
    "profileId": null,
    "ruleCode": "R-MAT-03",
    "name": "Dimensi Tekstur Bukan Kelipatan Pangkat Dua",
    "profileCode": null,
    "domain": "MATERIAL",
    "tier": 1,
    "severity": "WARNING",
    "salience": 83,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "non_power_of_two_textures",
          "operator": ">",
          "value": 0
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:non_pot_textures",
        "value": true
      },
      "emitDefect": true,
      "message": "Terdapat berkas tekstur yang ukurannya bukan kelipatan pangkat dua (Non-Power-of-Two)."
    },
    "recommendation": "Ubah resolusi tekstur menjadi 512, 1024, 2048, atau 4096 px agar mipmapping dan kompresi GPU bekerja.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0044-valmedls",
    "profileId": null,
    "ruleCode": "R-MAT-04",
    "name": "Resolusi Tekstur Melampaui 4K (>4096 px)",
    "profileCode": null,
    "domain": "MATERIAL",
    "tier": 1,
    "severity": "WARNING",
    "salience": 82,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "max_texture_resolution",
          "operator": ">",
          "value": 4096
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:oversized_texture_vram",
        "value": true
      },
      "emitDefect": true,
      "message": "Resolusi tekstur di atas 4096 px sangat membebani VRAM GPU pada aplikasi real-time."
    },
    "recommendation": "Turunkan dimensi tekstur maksimal ke 2048 px atau 4096 px sesuai kelas kepentingan aset.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0045-valmedls",
    "profileId": "prof-0001-valmedls",
    "ruleCode": "R-MAT-05",
    "name": "Konflik Green Channel Normal Map (Blender ke UE5)",
    "profileCode": "BLENDER_TO_UE5",
    "domain": "MATERIAL",
    "tier": 1,
    "severity": "WARNING",
    "salience": 81,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "has_normal_map",
          "operator": "==",
          "value": true
        },
        {
          "fact": "detected_normal_convention",
          "operator": "!=",
          "value": "DIRECTX"
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:ue5_normal_green_flip_needed",
        "value": true
      },
      "emitDefect": true,
      "message": "Peta normal Blender (OpenGL +Y) berpotensi terbalik pencahayaannya pada Unreal Engine 5 (DirectX -Y)."
    },
    "recommendation": "Aktifkan opsi Flip Green Channel di Texture Editor UE5 atau ekspor ulang peta normal ke format DirectX.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0046-valmedls",
    "profileId": "prof-0002-valmedls",
    "ruleCode": "R-MAT-06",
    "name": "Konflik Green Channel Normal Map (UE5 ke Blender)",
    "profileCode": "UE5_TO_BLENDER",
    "domain": "MATERIAL",
    "tier": 1,
    "severity": "WARNING",
    "salience": 81,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "has_normal_map",
          "operator": "==",
          "value": true
        },
        {
          "fact": "detected_normal_convention",
          "operator": "!=",
          "value": "OPENGL"
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:blender_normal_green_flip_needed",
        "value": true
      },
      "emitDefect": true,
      "message": "Peta normal UE5 (DirectX -Y) perlu dikonversi ke standar OpenGL +Y agar relief permukaan benar di Blender."
    },
    "recommendation": "Balik saluran hijau (Green Channel) menggunakan node Separate/Combine Color (1 - G) di Shader Editor Blender.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0047-valmedls",
    "profileId": "prof-0003-valmedls",
    "ruleCode": "R-MAT-07",
    "name": "Konvensi DirectX Terdeteksi untuk Target Unity",
    "profileCode": "BLENDER_TO_UNITY",
    "domain": "MATERIAL",
    "tier": 1,
    "severity": "INFO",
    "salience": 80,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "has_normal_map",
          "operator": "==",
          "value": true
        },
        {
          "fact": "detected_normal_convention",
          "operator": "==",
          "value": "DIRECTX"
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:unity_normal_dx_mismatch",
        "value": true
      },
      "emitDefect": true,
      "message": "Penamaan/metadata peta normal mengarah ke DirectX, sedangkan Unity memakai konvensi OpenGL +Y."
    },
    "recommendation": "Konversi peta normal ke OpenGL (+Y) sebelum digunakan di Unity Standard/URP/HDRP shader.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0048-valmedls",
    "profileId": null,
    "ruleCode": "R-MAT-08",
    "name": "Referensi Tekstur Eksternal Tidak Ditemukan",
    "profileCode": null,
    "domain": "MATERIAL",
    "tier": 1,
    "severity": "WARNING",
    "salience": 79,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "external_missing_textures",
          "operator": ">",
          "value": 0
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:broken_texture_paths",
        "value": true
      },
      "emitDefect": true,
      "message": "Terdapat tautan tekstur eksternal yang hilang atau tidak disematkan dalam berkas 3D."
    },
    "recommendation": "Gunakan Path Mode: Copy dengan Embed Textures saat ekspor FBX, atau gunakan format .glb terkemas.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0049-valmedls",
    "profileId": null,
    "ruleCode": "R-MAT-09",
    "name": "Berkas OBJ Tanpa Referensi Material (.mtl)",
    "profileCode": null,
    "domain": "MATERIAL",
    "tier": 1,
    "severity": "INFO",
    "salience": 78,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "file_format",
          "operator": "==",
          "value": "OBJ"
        },
        {
          "fact": "has_mtl_reference",
          "operator": "==",
          "value": false
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:obj_missing_mtl",
        "value": true
      },
      "emitDefect": true,
      "message": "Berkas .obj tidak menyertakan referensi mtllib (.mtl) sehingga material tidak akan ikut terbawa."
    },
    "recommendation": "Sertakan berkas .mtl pendamping saat ekspor OBJ atau beralih ke format .glb/.fbx.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0050-valmedls",
    "profileId": null,
    "ruleCode": "R-MAT-10",
    "name": "Risiko Beban Draw Call & VRAM Tinggi (Tingkat 2)",
    "profileCode": null,
    "domain": "MATERIAL",
    "tier": 2,
    "severity": "WARNING",
    "salience": 68,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "material_count",
          "operator": ">",
          "value": 8
        },
        {
          "fact": "fact:non_pot_textures",
          "operator": "==",
          "value": true
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:high_drawcall_and_vram_risk",
        "value": true
      },
      "emitDefect": true,
      "message": "Jumlah material melebihi 8 disertai tekstur non-pangkat-dua berisiko menurunkan frame rate."
    },
    "recommendation": "Gabungkan beberapa material ke dalam texture atlas berdimensi pangkat dua (2048/4096 px).",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0051-valmedls",
    "profileId": null,
    "ruleCode": "R-RIG-01",
    "name": "Bobot Skinning Belum Ternormalisasi",
    "profileCode": null,
    "domain": "RIGGING",
    "tier": 1,
    "severity": "CRITICAL",
    "salience": 90,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "is_rigged",
          "operator": "==",
          "value": true
        },
        {
          "fact": "unnormalized_skin_weights",
          "operator": ">",
          "value": 0
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:unnormalized_weights",
        "value": true
      },
      "emitDefect": true,
      "message": "Ditemukan vertex dengan total bobot skinning tidak sama dengan 1,0."
    },
    "recommendation": "Jalankan Weights -> Normalize All di Weight Paint Mode Blender sebelum ekspor.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0052-valmedls",
    "profileId": null,
    "ruleCode": "R-RIG-02",
    "name": "Terdapat Vertex Tanpa Bobot Tulang",
    "profileCode": null,
    "domain": "RIGGING",
    "tier": 1,
    "severity": "CRITICAL",
    "salience": 89,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "is_rigged",
          "operator": "==",
          "value": true
        },
        {
          "fact": "unweighted_vertices",
          "operator": ">",
          "value": 0
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:unweighted_skinned_verts",
        "value": true
      },
      "emitDefect": true,
      "message": "Sebagian vertex pada karakter berkerangka tidak terikat pada tulang mana pun."
    },
    "recommendation": "Tetapkan bobot tulang pada seluruh vertex agar mesh tidak tertinggal di titik origin saat beranimasi.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0053-valmedls",
    "profileId": "prof-0003-valmedls",
    "ruleCode": "R-RIG-03",
    "name": "Bobot Tulang Melampaui Batas 4 Pengaruh Unity",
    "profileCode": "BLENDER_TO_UNITY",
    "domain": "RIGGING",
    "tier": 1,
    "severity": "CRITICAL",
    "salience": 88,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "is_rigged",
          "operator": "==",
          "value": true
        },
        {
          "fact": "max_bone_influences_per_vertex",
          "operator": ">",
          "value": 4
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:unity_max4_weights_exceeded",
        "value": true
      },
      "emitDefect": true,
      "message": "Ditemukan vertex yang dipengaruhi lebih dari 4 tulang, melebihi batas standar SkinnedMeshRenderer Unity."
    },
    "recommendation": "Jalankan Weights -> Limit Total (Limit = 4) lalu Normalize All di Blender sebelum ekspor ke Unity.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0054-valmedls",
    "profileId": "prof-0001-valmedls",
    "ruleCode": "R-RIG-04",
    "name": "Bobot Tulang Melampaui 8 Pengaruh untuk UE5",
    "profileCode": "BLENDER_TO_UE5",
    "domain": "RIGGING",
    "tier": 1,
    "severity": "WARNING",
    "salience": 87,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "is_rigged",
          "operator": "==",
          "value": true
        },
        {
          "fact": "max_bone_influences_per_vertex",
          "operator": ">",
          "value": 8
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:ue5_max8_weights_exceeded",
        "value": true
      },
      "emitDefect": true,
      "message": "Terdapat vertex dengan pengaruh lebih dari 8 tulang yang membebani skinning GPU Unreal Engine 5."
    },
    "recommendation": "Pangkas pengaruh maksimal menjadi 4 hingga 8 tulang per vertex memakai Limit Total di Blender.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0055-valmedls",
    "profileId": "prof-0001-valmedls",
    "ruleCode": "R-RIG-05",
    "name": "Tulang Akar Duplikat 'Armature' untuk UE5",
    "profileCode": "BLENDER_TO_UE5",
    "domain": "RIGGING",
    "tier": 1,
    "severity": "WARNING",
    "salience": 86,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "is_rigged",
          "operator": "==",
          "value": true
        },
        {
          "fact": "has_armature_root_bone",
          "operator": "==",
          "value": true
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:ue5_extra_armature_root",
        "value": true
      },
      "emitDefect": true,
      "message": "Objek Armature bawaan Blender berpotensi menyisipkan tulang akar tambahan yang mengganggu Root Motion UE5."
    },
    "recommendation": "Ubah nama objek Armature di Blender menjadi 'armature' (huruf kecil) atau gunakan skrip ekspor bersih UE5.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0056-valmedls",
    "profileId": null,
    "ruleCode": "R-RIG-06",
    "name": "Tulang Daun Berakhiran '_end' Terdeteksi",
    "profileCode": null,
    "domain": "RIGGING",
    "tier": 1,
    "severity": "WARNING",
    "salience": 85,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "is_rigged",
          "operator": "==",
          "value": true
        },
        {
          "fact": "leaf_end_bones_count",
          "operator": ">",
          "value": 0
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:has_blender_leaf_bones",
        "value": true
      },
      "emitDefect": true,
      "message": "Hierarki skeleton mengandung tulang daun tambahan berakhiran '_end' dari ekspor FBX Blender."
    },
    "recommendation": "Hapus centang Add Leaf Bones pada bagian Armature di pengaturan ekspor FBX Blender.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0057-valmedls",
    "profileId": null,
    "ruleCode": "R-RIG-07",
    "name": "Nama Tulang Duplikat pada Skeleton",
    "profileCode": null,
    "domain": "RIGGING",
    "tier": 1,
    "severity": "CRITICAL",
    "salience": 84,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "is_rigged",
          "operator": "==",
          "value": true
        },
        {
          "fact": "duplicate_bone_names",
          "operator": ">",
          "value": 0
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:duplicate_bone_names",
        "value": true
      },
      "emitDefect": true,
      "message": "Ditemukan dua atau lebih tulang dengan nama identik di dalam hierarki skeleton."
    },
    "recommendation": "Berikan nama unik pada setiap tulang agar pemetaan animasi dan IK Rig tidak bentrok.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0058-valmedls",
    "profileId": null,
    "ruleCode": "R-RIG-08",
    "name": "Skala Tulang Non-Uniform pada Rest Pose",
    "profileCode": null,
    "domain": "RIGGING",
    "tier": 1,
    "severity": "CRITICAL",
    "salience": 83,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "is_rigged",
          "operator": "==",
          "value": true
        },
        {
          "fact": "has_non_uniform_bone_scale",
          "operator": "==",
          "value": true
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:non_uniform_bone_scale",
        "value": true
      },
      "emitDefect": true,
      "message": "Terdapat tulang dengan skala non-uniform pada pose istirahat yang mendistorsi animasi."
    },
    "recommendation": "Reset skala seluruh tulang ke (1, 1, 1) pada Pose Mode dan terapkan sebagai Rest Pose.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0059-valmedls",
    "profileId": "prof-0002-valmedls",
    "ruleCode": "R-RIG-09",
    "name": "Catatan Orientasi Tulang Mannequin UE5 ke Blender",
    "profileCode": "UE5_TO_BLENDER",
    "domain": "RIGGING",
    "tier": 1,
    "severity": "INFO",
    "salience": 80,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "is_rigged",
          "operator": "==",
          "value": true
        },
        {
          "fact": "disconnected_ue5_mannequin_bones",
          "operator": "==",
          "value": true
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:ue5_bone_orientation_note",
        "value": true
      },
      "emitDefect": true,
      "message": "Tulang hasil ekspor UE5 tampak terputus orientasinya saat dibuka di Blender."
    },
    "recommendation": "Aktifkan opsi Automatic Bone Orientation pada panel Armature saat mengimpor FBX di Blender.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0060-valmedls",
    "profileId": "prof-0001-valmedls",
    "ruleCode": "R-RIG-10",
    "name": "Risiko Kerusakan Physics Asset & Root Motion UE5 (Tingkat 2)",
    "profileCode": "BLENDER_TO_UE5",
    "domain": "RIGGING",
    "tier": 2,
    "severity": "CRITICAL",
    "salience": 66,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "fact:ue5_extra_armature_root",
          "operator": "==",
          "value": true
        },
        {
          "fact": "fact:ue5_micro_scale_100x",
          "operator": "==",
          "value": true
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "fact:ue5_root_motion_and_physics_broken",
        "value": true
      },
      "emitDefect": true,
      "message": "Kombinasi tulang akar Armature tambahan dan skala mikro 100x dipastikan merusak Physics Asset dan Root Motion UE5."
    },
    "recommendation": "Perbaiki Unit Scale ke 0,01 (cm), terapkan Apply Scale pada Armature & Mesh, serta bersihkan tulang akar ekstra.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0061-valmedls",
    "profileId": null,
    "ruleCode": "R-DEC-01",
    "name": "Keputusan Tolak Pra-Validasi Sistem (Tingkat 3)",
    "profileCode": null,
    "domain": "DECISION",
    "tier": 3,
    "severity": "CRITICAL",
    "salience": 20,
    "conditionsJson": {
      "logic": "OR",
      "clauses": [
        {
          "fact": "fact:invalid_format",
          "operator": "==",
          "value": true
        },
        {
          "fact": "fact:file_size_exceeded",
          "operator": "==",
          "value": true
        },
        {
          "fact": "fact:empty_mesh_fatal",
          "operator": "==",
          "value": true
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "verdict:rejected_precheck",
        "value": true
      },
      "emitDefect": false,
      "message": "Berkas ditolak pada tahap pra-validasi karena format tidak didukung, ukuran > 100 MB, atau mesh kosong.",
      "setVerdict": "FAIL"
    },
    "recommendation": "Perbaiki berkas sesuai temuan pra-validasi lalu unggah kembali.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0062-valmedls",
    "profileId": null,
    "ruleCode": "R-DEC-02",
    "name": "Keputusan Tidak Layak Impor (Tingkat 3)",
    "profileCode": null,
    "domain": "DECISION",
    "tier": 3,
    "severity": "CRITICAL",
    "salience": 18,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "critical_defect_count",
          "operator": ">",
          "value": 0
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "verdict:not_ready",
        "value": true
      },
      "emitDefect": false,
      "message": "Aset dinyatakan TIDAK LAYAK IMPOR karena masih terdapat cacat berstatus CRITICAL.",
      "setVerdict": "FAIL"
    },
    "recommendation": "Selesaikan seluruh temuan berstatus CRITICAL pada daftar diagnostik sebelum mengimpor ke software tujuan.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0063-valmedls",
    "profileId": null,
    "ruleCode": "R-DEC-03",
    "name": "Keputusan Layak Bersyarat — Mode Cepat Aktif (Tingkat 3)",
    "profileCode": null,
    "domain": "DECISION",
    "tier": 3,
    "severity": "WARNING",
    "salience": 15,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "critical_defect_count",
          "operator": "==",
          "value": 0
        },
        {
          "fact": "warning_defect_count",
          "operator": ">",
          "value": 0
        },
        {
          "fact": "fact:high_poly_fast_mode",
          "operator": "==",
          "value": true
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "verdict:conditional_fast_mode",
        "value": true
      },
      "emitDefect": false,
      "message": "Aset berstatus LAYAK BERSYARAT (Mode Cepat Aktif > 500.000 segitiga) dengan beberapa peringatan teknis.",
      "setVerdict": "WARNING"
    },
    "recommendation": "Tinjau seluruh peringatan dan pertimbangkan optimasi jumlah poligon sebelum masuk proyek produksi.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0064-valmedls",
    "profileId": null,
    "ruleCode": "R-DEC-04",
    "name": "Keputusan Layak dengan Catatan (Tingkat 3)",
    "profileCode": null,
    "domain": "DECISION",
    "tier": 3,
    "severity": "WARNING",
    "salience": 14,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "critical_defect_count",
          "operator": "==",
          "value": 0
        },
        {
          "fact": "warning_defect_count",
          "operator": ">",
          "value": 0
        },
        {
          "fact": "fact:high_poly_fast_mode",
          "operator": "==",
          "value": false
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "verdict:ready_with_warnings",
        "value": true
      },
      "emitDefect": false,
      "message": "Aset berstatus LAYAK DENGAN CATATAN; dapat diimpor namun disarankan menindaklanjuti peringatan.",
      "setVerdict": "WARNING"
    },
    "recommendation": "Terapkan rekomendasi peringatan agar kualitas shading, tekstur, dan animasi optimal di software tujuan.",
    "visualMarker": null,
    "isActive": true
  },
  {
    "id": "rule-0065-valmedls",
    "profileId": null,
    "ruleCode": "R-DEC-05",
    "name": "Keputusan Layak Produksi Penuh (Tingkat 3)",
    "profileCode": null,
    "domain": "DECISION",
    "tier": 3,
    "severity": "INFO",
    "salience": 10,
    "conditionsJson": {
      "logic": "AND",
      "clauses": [
        {
          "fact": "critical_defect_count",
          "operator": "==",
          "value": 0
        },
        {
          "fact": "warning_defect_count",
          "operator": "==",
          "value": 0
        }
      ]
    },
    "actionsJson": {
      "setFact": {
        "key": "verdict:production_ready",
        "value": true
      },
      "emitDefect": false,
      "message": "Aset dinyatakan LAYAK PRODUKSI; seluruh parameter 5 domain memenuhi standar profil rute terpilih.",
      "setVerdict": "PASS"
    },
    "recommendation": "Aset siap diimpor langsung ke perangkat lunak tujuan.",
    "visualMarker": null,
    "isActive": true
  }
];
