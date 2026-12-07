/**
 * VALMEDLS — Complete English Translations for All 65 Forward Chaining Rules
 * Keyed by ruleCode (R-SYS-01 .. R-DEC-05) so PostgreSQL validation_rules schema
 * stays untouched while the frontend renders seamless ID | EN bilingual diagnostics.
 */

export const RULE_TRANSLATIONS_EN = {
  "R-SYS-01": {
    name: "Unsupported File Format",
    message: "The uploaded file is not one of the supported 3D exchange formats.",
    recommendation: "Re-export the asset to .glb/.gltf (ISO/IEC 12113), .fbx, or .obj.",
  },
  "R-SYS-02": {
    name: "File Size Exceeds 100 MB Limit",
    message: "File size exceeds the safe 100 MB maximum threshold for browser-side validation.",
    recommendation: "Compress embedded textures or optimize mesh density so the file size is <= 100 MB.",
  },
  "R-SYS-03": {
    name: "Large File Size Warning (50–100 MB)",
    message: "File size is between 50 and 100 MB and approaches the safe browser memory threshold.",
    recommendation: "Consider compressing textures or reducing geometry before batch importing.",
  },
  "R-SYS-04": {
    name: "File Contains No Mesh Geometry",
    message: "The 3D file contains no valid mesh objects or vertex geometry.",
    recommendation: "Verify 'Selected Objects' and ensure 'Mesh' is checked when exporting from the source DCC.",
  },
  "R-SYS-05": {
    name: "Automatic Fast Mode Activation (>500,000 Triangles)",
    message: "Triangle count exceeds 500,000; Fast Mode is activated and the 3D viewport is disabled automatically.",
    recommendation: "Perform decimation or retopology if this asset is intended for real-time game engine rendering.",
  },
  "R-GEO-01": {
    name: "Corrupt Vertex Coordinates (NaN / Infinity)",
    message: "Vertex coordinates containing NaN or Infinity values were detected and may crash importers.",
    recommendation: "Clean up or rebuild the affected mesh geometry before re-exporting.",
  },
  "R-GEO-02": {
    name: "Non-Manifold Edges Detected",
    message: "Non-manifold edges were found that can break smooth shading, UV unwrapping, and collision generation.",
    recommendation: "Run Select -> Select All by Trait -> Non Manifold and Merge by Distance in Blender Edit Mode.",
  },
  "R-GEO-03": {
    name: "Zero-Area Faces Detected",
    message: "Surface polygons with zero surface area (zero-area faces) were detected.",
    recommendation: "Run Mesh -> Clean Up -> Degenerate Dissolve in Blender to remove zero-area faces.",
  },
  "R-GEO-04": {
    name: "Degenerate Triangles Detected",
    message: "Degenerate triangles with overlapping vertices were detected and may cause shading artifacts.",
    recommendation: "Remove degenerate triangles using mesh cleanup tools in your modeling software before export.",
  },
  "R-GEO-05": {
    name: "Inverted Surface Normal Orientation",
    message: "More than 25% of faces have surface normals pointing inward.",
    recommendation: "Select all faces in Blender Edit Mode and run Recalculate Outside (Shift+N).",
  },
  "R-GEO-06": {
    name: "N-gon Polygons (>4 Sides) in FBX/OBJ",
    message: "N-gon polygons (>4 vertices) were detected in FBX/OBJ and risk inconsistent engine triangulation.",
    recommendation: "Convert N-gons to quads or triangles via the Triangulate modifier before exporting.",
  },
  "R-GEO-07": {
    name: "High Duplicate Vertex Ratio",
    message: "More than 15% of vertices are duplicated at identical coordinate positions.",
    recommendation: "Run Merge by Distance in Edit Mode to weld duplicate vertices and reduce vertex overhead.",
  },
  "R-GEO-08": {
    name: "Loose Geometry (Floating Vertices / Edges)",
    message: "Floating vertices or edges exist that are not connected to any polygon face.",
    recommendation: "Run Mesh -> Clean Up -> Delete Loose in Blender before re-exporting.",
  },
  "R-GEO-09": {
    name: "Missing Vertex Normals Attribute",
    message: "Geometry buffers do not include explicit vertex normals data.",
    recommendation: "Enable 'Write Normals' on export or enable 'Compute Normals' in the target engine import settings.",
  },
  "R-GEO-10": {
    name: "Dense UE5 Asset Without LOD Chain",
    message: "Asset exceeds 100,000 triangles without an LOD chain for Unreal Engine 5.",
    recommendation: "Prepare at least LOD0–LOD2 meshes or enable Build Nanite when importing Static Meshes in UE5.",
  },
  "R-GEO-11": {
    name: "Submesh Exceeds Unity 16-bit Index Limit",
    message: "A submesh contains more than 65,535 vertices, exceeding Unity's default 16-bit index buffer.",
    recommendation: "Split the mesh into smaller submeshes or ensure Unity uses 32-bit Index Format.",
  },
  "R-GEO-12": {
    name: "Dense Polygon Budget (250K–500K Triangles)",
    message: "Polygon density lies between 250,000 and 500,000 triangles.",
    recommendation: "Consider retopology or baking high-frequency detail into a normal map for real-time usage.",
  },
  "R-GEO-13": {
    name: "Automatic Collision & LOD Failure Risk (Tier 2)",
    message: "Combining non-manifold edges with zero-area faces creates a high risk of collision and LOD generation failure.",
    recommendation: "Fix all non-manifold edges and zero-area faces before generating collision hulls in the game engine.",
  },
  "R-SCL-01": {
    name: "Negative Scale Flips Triangle Winding Order",
    message: "A node has negative scale values that invert triangle winding order.",
    recommendation: "Run Ctrl+A -> Apply Scale in Blender, then run Recalculate Outside (Shift+N) on normals.",
  },
  "R-SCL-02": {
    name: "Zero Scale Axis (Singular Matrix)",
    message: "A scale axis equals 0, creating a singular transform matrix that collapses geometry.",
    recommendation: "Set all scale axes to valid positive values and apply scale transforms.",
  },
  "R-SCL-03": {
    name: "100x Micro-Scale Conflict (Blender to UE5)",
    message: "Asset dimensions are 100x too small due to Blender meter vs Unreal Engine 5 centimeter unit mismatch.",
    recommendation: "Set Blender Unit Scale to 0.01 (cm) or apply scale before exporting FBX to UE5.",
  },
  "R-SCL-04": {
    name: "Giant Scale Conflict (Blender to UE5)",
    message: "Bounding box extent exceeds 500 units without a UE5 centimeter scale factor.",
    recommendation: "Verify real-world physical scale and confirm meter-to-centimeter conversion for UE5.",
  },
  "R-SCL-05": {
    name: "100x Giant Scale Conflict (UE5 to Blender)",
    message: "Centimeter-unit asset from UE5 scales up 100x when imported into Blender meter space.",
    recommendation: "Set Import Scale to 0.01 when importing UE5 files into Blender, then run Apply Scale.",
  },
  "R-SCL-06": {
    name: "+Z to +Y Up-Axis Rotation Offset (Blender to Unity)",
    message: "Blender +Z Up orientation has not been baked for Unity +Y Up, risking a -90° X rotation offset.",
    recommendation: "Enable Apply Transform with -Z Forward and +Y Up in Blender's FBX export dialog.",
  },
  "R-SCL-07": {
    name: "+Y to +Z Up-Axis Rotation Offset (Unity to Blender)",
    message: "Unity (+Y Up) asset retains residual X-axis rotation on the root node in Blender.",
    recommendation: "Run Ctrl+A -> Apply Rotation after importing into Blender so rotation resets cleanly to (0, 0, 0).",
  },
  "R-SCL-08": {
    name: "Unapplied Scale Transforms",
    message: "One or more object nodes have non-uniform or unfrozen scale values != (1, 1, 1).",
    recommendation: "Select affected objects and run Ctrl+A -> Apply Scale before cross-software export.",
  },
  "R-SCL-09": {
    name: "Unapplied Rotation Transforms",
    message: "One or more object nodes retain non-zero local rotation transforms.",
    recommendation: "Freeze object rotations to (0, 0, 0) using Apply Rotation for consistent facing in game engines.",
  },
  "R-SCL-10": {
    name: "Pivot Point Far From World Origin (0,0,0)",
    message: "Object pivot point is offset by more than 1 unit from world origin (0, 0, 0).",
    recommendation: "Move the object origin to the bottom center of the mesh and place it at (0, 0, 0) before export.",
  },
  "R-SCL-11": {
    name: "Handedness Flip Risk (Unity to Blender)",
    message: "Moving from left-handed Unity coordinates to right-handed Blender risks X-axis mirroring.",
    recommendation: "Inspect mesh symmetry, decals, and text orientation after importing into Blender.",
  },
  "R-SCL-12": {
    name: "Severe Inside-Out Rendering Risk (Tier 2)",
    message: "Combining negative scale with inverted normals guarantees inside-out rendering in target engines.",
    recommendation: "Always run Apply Scale first, then run Recalculate Normals Outside before re-exporting.",
  },
  "R-UV-01": {
    name: "Missing Primary UV Channel (UV0)",
    message: "Mesh has no primary texture coordinate mapping channel (UV0).",
    recommendation: "Perform UV Unwrapping across the entire mesh before exporting.",
  },
  "R-UV-02": {
    name: "Corrupt UV0 Coordinates (NaN / Infinity)",
    message: "UV0 coordinates contain NaN or Infinity values that break texture sampling.",
    recommendation: "Delete the corrupted UV map and perform a fresh UV unwrap in Blender.",
  },
  "R-UV-03": {
    name: "Missing Lightmap UV Channel (UV1) for UE5",
    message: "Static Mesh targeting Unreal Engine 5 lacks a second UV channel for Lightmaps.",
    recommendation: "Add a non-overlapping second UV channel (UV1) or enable Generate Lightmap UVs in UE5.",
  },
  "R-UV-04": {
    name: "Missing Lightmap UV Channel (UV2) for Unity",
    message: "Static asset targeting Unity lacks a second UV channel for baked lighting.",
    recommendation: "Add a second UV channel or enable Generate Lightmap UVs in Unity's Model Importer.",
  },
  "R-UV-05": {
    name: "Lightmap UV Islands Out of [0, 1] Bounds",
    message: "Lightmap UV coordinates fall outside the normalized [0, 1] texture space.",
    recommendation: "Run Pack Islands in UV Editor so all Lightmap UV islands fit strictly within [0, 1].",
  },
  "R-UV-06": {
    name: "Overlapping Lightmap UV Islands",
    message: "More than 1% of Lightmap UV island area overlaps itself.",
    recommendation: "Separate and repack UV2 islands with at least 0.02 margin to prevent dark shadow artifacts.",
  },
  "R-UV-07": {
    name: "High Overlap Ratio on UV0",
    message: "More than 5% of UV0 island area overlaps.",
    recommendation: "Verify whether overlapping UV0 islands are intentional for mirrored symmetry; separate if baking.",
  },
  "R-UV-08": {
    name: "UV0 Coordinates Outside [0, 1] (UDIM / Tiling)",
    message: "UV0 coordinates extend beyond [0, 1] (UDIM workflow or tiled textures detected).",
    recommendation: "Ensure Virtual Texturing/UDIM support or Repeat texture wrap mode is enabled in the target engine.",
  },
  "R-UV-09": {
    name: "Extra UV Channels Exported From UE5 to Blender",
    message: "More than 2 UV channels were detected from Unreal Engine 5 export.",
    recommendation: "Ensure Active Render UV in Blender Object Data Properties points to UV0.",
  },
  "R-UV-10": {
    name: "Lightmap Baking Failure Predicted (Tier 2)",
    message: "Out-of-bounds or overlapping UV2 islands will cause black blotches during lightmap baking.",
    recommendation: "Repack all UV2 islands with zero overlap strictly inside [0, 1] before lighting bakes.",
  },
  "R-MAT-01": {
    name: "Asset Has No Material Assigned",
    message: "Mesh has no PBR material definition attached.",
    recommendation: "Assign at least one Principled BSDF material before exporting.",
  },
  "R-MAT-02": {
    name: "Unused Empty Material Slots Detected",
    message: "Unused material slots were found and may introduce redundant draw calls.",
    recommendation: "Remove empty slots via Clean Up -> Unused Data-Blocks in Blender.",
  },
  "R-MAT-03": {
    name: "Non-Power-of-Two Texture Dimensions",
    message: "Embedded textures have dimensions that are not a power of two (Non-Power-of-Two).",
    recommendation: "Resize textures to 512, 1024, 2048, or 4096 px so GPU mipmapping and compression work properly.",
  },
  "R-MAT-04": {
    name: "Texture Resolution Exceeds 4K (>4096 px)",
    message: "Texture resolution exceeds 4096 px, placing heavy VRAM pressure on real-time GPUs.",
    recommendation: "Downscale textures to 2048 px or 4096 px depending on asset screen-space priority.",
  },
  "R-MAT-05": {
    name: "Normal Map Green Channel Conflict (Blender to UE5)",
    message: "Blender normal map (OpenGL +Y) will appear inverted under lighting in Unreal Engine 5 (DirectX -Y).",
    recommendation: "Enable Flip Green Channel in UE5 Texture Editor or re-export the normal map as DirectX.",
  },
  "R-MAT-06": {
    name: "Normal Map Green Channel Conflict (UE5 to Blender)",
    message: "UE5 normal map (DirectX -Y) must be converted to OpenGL +Y for correct surface relief in Blender.",
    recommendation: "Invert the Green Channel using Separate/Combine Color (1 - G) nodes in Blender Shader Editor.",
  },
  "R-MAT-07": {
    name: "DirectX Normal Convention Detected for Unity",
    message: "Normal map naming/metadata indicates DirectX, whereas Unity expects OpenGL (+Y).",
    recommendation: "Convert the normal map to OpenGL (+Y) before using it in Unity Standard/URP/HDRP shaders.",
  },
  "R-MAT-08": {
    name: "Missing External Texture References",
    message: "External texture links are missing or not embedded inside the 3D file.",
    recommendation: "Use Path Mode: Copy with Embed Textures when exporting FBX, or pack into self-contained .glb.",
  },
  "R-MAT-09": {
    name: "OBJ File Missing Material Reference (.mtl)",
    message: "The .obj file contains no mtllib (.mtl) directive, so material definitions will not transfer.",
    recommendation: "Include the companion .mtl file during OBJ export or switch to .glb/.fbx format.",
  },
  "R-MAT-10": {
    name: "High Draw Call & VRAM Overhead Risk (Tier 2)",
    message: "More than 8 materials combined with non-power-of-two textures risks frame rate degradation.",
    recommendation: "Consolidate materials into power-of-two texture atlases (2048/4096 px).",
  },
  "R-RIG-01": {
    name: "Unnormalized Skinning Weights",
    message: "Vertices were found whose total skinning bone weights do not sum to 1.0.",
    recommendation: "Run Weights -> Normalize All in Blender Weight Paint Mode before exporting.",
  },
  "R-RIG-02": {
    name: "Unweighted Skinned Vertices Detected",
    message: "Some vertices on the rigged mesh are not bound to any skeleton bone.",
    recommendation: "Assign bone weights to every vertex so geometry does not lag at the origin during animation.",
  },
  "R-RIG-03": {
    name: "Bone Influences Exceed Unity 4-Bone Limit",
    message: "Vertices influenced by more than 4 bones exceed Unity SkinnedMeshRenderer's standard limit.",
    recommendation: "Run Weights -> Limit Total (Limit = 4) followed by Normalize All in Blender before exporting to Unity.",
  },
  "R-RIG-04": {
    name: "Bone Influences Exceed UE5 8-Bone Limit",
    message: "Vertices influenced by more than 8 bones increase GPU skinning overhead in Unreal Engine 5.",
    recommendation: "Clamp bone influences to 4–8 bones per vertex using Limit Total in Blender.",
  },
  "R-RIG-05": {
    name: "Duplicate 'Armature' Root Bone for UE5",
    message: "Blender's default 'Armature' container inserts an extra root bone that breaks UE5 Root Motion.",
    recommendation: "Rename the Armature object to lowercase 'armature' or use a clean UE5 export preset.",
  },
  "R-RIG-06": {
    name: "Extra '_end' Leaf Bones Detected",
    message: "Skeleton hierarchy includes extra '_end' leaf bones generated by Blender FBX export.",
    recommendation: "Uncheck 'Add Leaf Bones' under Armature settings in Blender's FBX exporter.",
  },
  "R-RIG-07": {
    name: "Duplicate Bone Names in Skeleton",
    message: "Two or more bones share an identical name inside the skeleton hierarchy.",
    recommendation: "Assign a unique name to every bone so animation mapping and IK Rigs do not collide.",
  },
  "R-RIG-08": {
    name: "Non-Uniform Bone Scale on Rest Pose",
    message: "Bones with non-uniform scale on the rest pose were detected and will distort animations.",
    recommendation: "Reset all bone scales to (1, 1, 1) in Pose Mode and apply as Rest Pose.",
  },
  "R-RIG-09": {
    name: "UE5 Mannequin Bone Orientation Note",
    message: "Bones exported from UE5 may appear disconnected in orientation when opened in Blender.",
    recommendation: "Enable 'Automatic Bone Orientation' under Armature options when importing FBX into Blender.",
  },
  "R-RIG-10": {
    name: "UE5 Physics Asset & Root Motion Failure Risk (Tier 2)",
    message: "Extra 'Armature' root bone combined with 100x micro-scale breaks UE5 Physics Assets and Root Motion.",
    recommendation: "Fix Unit Scale to 0.01 (cm), Apply Scale to Armature & Mesh, and remove the extra root bone.",
  },
  "R-DEC-01": {
    name: "Pre-Validation System Rejection (Tier 3)",
    message: "File rejected during pre-validation due to unsupported format, size > 100 MB, or empty mesh.",
    recommendation: "Resolve pre-validation errors and upload the asset again.",
  },
  "R-DEC-02": {
    name: "Not Ready for Import Verdict (Tier 3)",
    message: "Asset is marked NOT READY FOR IMPORT (FAIL) because CRITICAL defects remain.",
    recommendation: "Resolve all CRITICAL defects listed in the diagnostic report before importing to the target software.",
  },
  "R-DEC-03": {
    name: "Conditional Pass — Fast Mode Active (Tier 3)",
    message: "Asset is CONDITIONALLY READY (Fast Mode active > 500,000 triangles) with technical warnings.",
    recommendation: "Review all warnings and consider polygon optimization before entering production.",
  },
  "R-DEC-04": {
    name: "Ready With Warnings Verdict (Tier 3)",
    message: "Asset is READY WITH NOTES; importable, but addressing warnings is recommended.",
    recommendation: "Apply warning recommendations for optimal shading, textures, and animation in the target engine.",
  },
  "R-DEC-05": {
    name: "Production Ready Verdict (Tier 3)",
    message: "Asset is marked PRODUCTION READY (PASS); all 5 domain parameters satisfy the target route.",
    recommendation: "The asset is ready to import directly into the target software.",
  },
};

export function localizeRule(rule, lang = "id") {
  if (!rule || lang !== "en") return rule;
  const tr = RULE_TRANSLATIONS_EN[rule.ruleCode];
  if (!tr) return rule;
  return {
    ...rule,
    name: tr.name,
    recommendation: tr.recommendation,
    actionsJson: rule.actionsJson
      ? {
          ...rule.actionsJson,
          message: tr.message,
        }
      : rule.actionsJson,
  };
}

export function localizeDefect(defect, lang = "id") {
  if (!defect || lang !== "en") return defect;
  const tr = RULE_TRANSLATIONS_EN[defect.ruleCode];
  if (!tr) return defect;
  return {
    ...defect,
    ruleName: tr.name,
    message: tr.message,
    fixSteps: tr.recommendation,
  };
}

export function localizeTraceLog(trace, lang = "id") {
  if (!trace || lang !== "en") return trace;
  const tr = RULE_TRANSLATIONS_EN[trace.ruleCode];
  if (!tr) return trace;
  return {
    ...trace,
    ruleName: tr.name,
  };
}
