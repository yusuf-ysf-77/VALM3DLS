import * as zlib from 'zlib';
import {
  extractAssetMetrics,
  inflateZlib,
  readImageDimensionsFromBytes,
} from '../../../frontend/src/engine/assetMetricsExtractor';

/* -------------------------------------------------------------------------- */
/*  Synthetic Binary Builders (Zero External Files Required)                  */
/* -------------------------------------------------------------------------- */

function makeMinimalPngBytes(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(24);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  const view = new DataView(bytes.buffer);
  view.setUint32(8, 13, false); // IHDR length
  bytes.set([0x49, 0x48, 0x44, 0x52], 12); // "IHDR"
  view.setUint32(16, width, false);
  view.setUint32(20, height, false);
  return bytes;
}

function padTo4(buf: Uint8Array, padByte = 0): Uint8Array {
  const rem = buf.length % 4;
  if (rem === 0) return buf;
  const out = new Uint8Array(buf.length + (4 - rem));
  out.set(buf);
  out.fill(padByte, buf.length);
  return out;
}

function buildSyntheticGlb(gltfObj: Record<string, unknown>, binChunks: Uint8Array[]): Uint8Array {
  const totalBin = binChunks.reduce((acc, c) => acc + c.length, 0);
  const binRaw = new Uint8Array(totalBin);
  let off = 0;
  for (const c of binChunks) {
    binRaw.set(c, off);
    off += c.length;
  }
  const binPadded = padTo4(binRaw, 0x00);

  if (binPadded.length > 0 && !gltfObj.buffers) {
    gltfObj.buffers = [{ byteLength: binPadded.length }];
  }
  const jsonBytes = padTo4(new TextEncoder().encode(JSON.stringify(gltfObj)), 0x20);

  const totalLen = 12 + 8 + jsonBytes.length + (binPadded.length > 0 ? 8 + binPadded.length : 0);
  const glb = new Uint8Array(totalLen);
  const view = new DataView(glb.buffer);

  view.setUint32(0, 0x46546c67, true); // 'glTF'
  view.setUint32(4, 2, true); // version 2
  view.setUint32(8, totalLen, true);

  let p = 12;
  view.setUint32(p, jsonBytes.length, true);
  view.setUint32(p + 4, 0x4e4f534a, true); // 'JSON'
  glb.set(jsonBytes, p + 8);
  p += 8 + jsonBytes.length;

  if (binPadded.length > 0) {
    view.setUint32(p, binPadded.length, true);
    view.setUint32(p + 4, 0x004e4942, true); // 'BIN\0'
    glb.set(binPadded, p + 8);
  }
  return glb;
}

function f32Bytes(arr: number[]): Uint8Array {
  const f = new Float32Array(arr);
  return new Uint8Array(f.buffer, f.byteOffset, f.byteLength);
}

function u16Bytes(arr: number[]): Uint8Array {
  const u = new Uint16Array(arr);
  return new Uint8Array(u.buffer, u.byteOffset, u.byteLength);
}

/**
 * Builds a minimal valid Binary FBX v7400 buffer with real zlib-compressed arrays
 * to verify our pure-JS inflateZlib + binary FBX parser end-to-end.
 */
function buildSyntheticBinaryFbx(): Uint8Array {
  const parts: Uint8Array[] = [];
  const headerStr = 'Kaydara FBX Binary  \u0000\u001a\u0000';
  const header = new Uint8Array(27);
  for (let i = 0; i < headerStr.length; i += 1) header[i] = headerStr.charCodeAt(i);
  new DataView(header.buffer).setUint32(23, 7400, true);
  parts.push(header);

  const encodeProp = (type: string, value: unknown): Uint8Array => {
    const enc = new TextEncoder();
    if (type === 'S') {
      const s = enc.encode(String(value));
      const b = new Uint8Array(1 + 4 + s.length);
      b[0] = 'S'.charCodeAt(0);
      new DataView(b.buffer).setUint32(1, s.length, true);
      b.set(s, 5);
      return b;
    }
    if (type === 'I') {
      const b = new Uint8Array(5);
      b[0] = 'I'.charCodeAt(0);
      new DataView(b.buffer).setInt32(1, Number(value), true);
      return b;
    }
    if (type === 'D') {
      const b = new Uint8Array(9);
      b[0] = 'D'.charCodeAt(0);
      new DataView(b.buffer).setFloat64(1, Number(value), true);
      return b;
    }
    if (type === 'L') {
      const b = new Uint8Array(9);
      b[0] = 'L'.charCodeAt(0);
      new DataView(b.buffer).setUint32(1, Number(value) >>> 0, true);
      return b;
    }
    if (type === 'd' || type === 'i') {
      const arr = value as number[];
      const rawBuf =
        type === 'd'
          ? new Uint8Array(new Float64Array(arr).buffer)
          : new Uint8Array(new Int32Array(arr).buffer);
      const compressed = zlib.deflateSync(Buffer.from(rawBuf));
      const b = new Uint8Array(1 + 12 + compressed.length);
      b[0] = type.charCodeAt(0);
      const dv = new DataView(b.buffer);
      dv.setUint32(1, arr.length, true);
      dv.setUint32(5, 1, true); // zlib compressed
      dv.setUint32(9, compressed.length, true);
      b.set(compressed, 13);
      return b;
    }
    return new Uint8Array(0);
  };

  interface FbxNodeDef {
    name: string;
    props?: Array<[string, unknown]>;
    children?: FbxNodeDef[];
  }

  const encodeNode = (node: FbxNodeDef, startOffset: number): Uint8Array => {
    const nameBytes = new TextEncoder().encode(node.name);
    const propBytesList = (node.props || []).map(([t, v]) => encodeProp(t, v));
    const propListLen = propBytesList.reduce((acc, p) => acc + p.length, 0);

    const headerLen = 13 + nameBytes.length;
    let curOff = startOffset + headerLen + propListLen;

    const childBuffers: Uint8Array[] = [];
    if (node.children && node.children.length > 0) {
      for (const ch of node.children) {
        const chBuf = encodeNode(ch, curOff);
        childBuffers.push(chBuf);
        curOff += chBuf.length;
      }
      const nullRecord = new Uint8Array(13);
      childBuffers.push(nullRecord);
      curOff += 13;
    }

    const totalLen = curOff - startOffset;
    const out = new Uint8Array(totalLen);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, curOff, true);
    dv.setUint32(4, (node.props || []).length, true);
    dv.setUint32(8, propListLen, true);
    out[12] = nameBytes.length;
    out.set(nameBytes, 13);

    let p = headerLen;
    for (const pb of propBytesList) {
      out.set(pb, p);
      p += pb.length;
    }
    for (const cb of childBuffers) {
      out.set(cb, p);
      p += cb.length;
    }
    return out;
  };

  // Pentagon (5-sided N-gon) in cm scale + negative scale model + Armature + _end leaf bone
  const nodes: FbxNodeDef[] = [
    {
      name: 'GlobalSettings',
      children: [
        {
          name: 'Properties70',
          children: [
            { name: 'P', props: [['S', 'UnitScaleFactor'], ['S', 'double'], ['S', 'Number'], ['S', ''], ['D', 1.0]] },
            { name: 'P', props: [['S', 'UpAxis'], ['S', 'int'], ['S', 'Integer'], ['S', ''], ['I', 2]] },
          ],
        },
      ],
    },
    {
      name: 'Objects',
      children: [
        {
          name: 'Geometry',
          props: [['L', 1001], ['S', 'Geo_LOD0\u0000\u0001Geometry'], ['S', 'Mesh']],
          children: [
            {
              name: 'Vertices',
              props: [
                [
                  'd',
                  [
                    0, 0, 0,
                    100, 0, 0,
                    120, 80, 0,
                    50, 130, 0,
                    -20, 80, 0,
                  ],
                ],
              ],
            },
            {
              name: 'PolygonVertexIndex',
              // 5 vertices => 1 pentagon N-gon (last index bitwise inverted: ~4 = -5)
              props: [['i', [0, 1, 2, 3, -5]]],
            },
            {
              name: 'LayerElementUV',
              props: [['I', 0]],
              children: [
                { name: 'MappingInformationType', props: [['S', 'ByControlPoint']] },
                { name: 'UV', props: [['d', [0, 0, 1, 0, 1, 1, 0.5, 1, 0, 1]]] },
              ],
            },
          ],
        },
        {
          name: 'Model',
          props: [['L', 2001], ['S', 'TurretRoot\u0000\u0001Model'], ['S', 'Mesh']],
          children: [
            {
              name: 'Properties70',
              children: [
                { name: 'P', props: [['S', 'Lcl Scaling'], ['S', 'Lcl Scaling'], ['S', ''], ['S', 'A'], ['D', -1], ['D', 1], ['D', 1]] },
              ],
            },
          ],
        },
        {
          name: 'Model',
          props: [['L', 3001], ['S', 'Armature\u0000\u0001Model'], ['S', 'LimbNode']],
        },
        {
          name: 'Model',
          props: [['L', 3002], ['S', 'Hand_L_end\u0000\u0001Model'], ['S', 'LimbNode']],
        },
        {
          name: 'Deformer',
          props: [['L', 4001], ['S', 'Skin\u0000\u0001Deformer'], ['S', 'Skin']],
        },
        {
          name: 'Deformer',
          props: [['L', 4002], ['S', 'Cluster\u0000\u0001Deformer'], ['S', 'Cluster']],
          children: [
            { name: 'Indexes', props: [['i', [0, 1, 2]]] },
            { name: 'Weights', props: [['d', [0.5, 0.5, 0.5]]] }, // sum 0.5 != 1.0 (unnormalized), verts 3,4 unweighted
          ],
        },
      ],
    },
    {
      name: 'Connections',
      children: [
        { name: 'C', props: [['S', 'OO'], ['L', 1001], ['L', 2001]] },
        { name: 'C', props: [['S', 'OO'], ['L', 4001], ['L', 1001]] },
        { name: 'C', props: [['S', 'OO'], ['L', 4002], ['L', 4001]] },
      ],
    },
  ];

  let curOffset = 27;
  for (const n of nodes) {
    const buf = encodeNode(n, curOffset);
    parts.push(buf);
    curOffset += buf.length;
  }
  parts.push(new Uint8Array(13)); // Root null record

  const totalSize = parts.reduce((acc, p) => acc + p.length, 0);
  const full = new Uint8Array(totalSize);
  let pos = 0;
  for (const p of parts) {
    full.set(p, pos);
    pos += p.length;
  }
  return full;
}

describe('AssetMetricsExtractor — Unit Test 5 Domain 3D (.obj, .glb, .fbx)', () => {
  it('Pure-JS inflateZlib men-dekompresi payload zlib.deflateSync identik byte-per-byte', () => {
    const sample = Buffer.from(
      'VALMEDLS Forward Chaining 3D Asset Validator — Deterministik 5 Domain! '.repeat(25),
      'utf-8',
    );
    const deflated = zlib.deflateSync(sample);
    const inflated = inflateZlib(new Uint8Array(deflated));
    expect(Buffer.from(inflated).toString('utf-8')).toBe(sample.toString('utf-8'));
  });

  it('membaca dimensi header PNG secara biner tanpa DOM (PoT & NPOT)', () => {
    expect(readImageDimensionsFromBytes(makeMinimalPngBytes(300, 300))).toEqual({
      width: 300,
      height: 300,
      format: 'PNG',
    });
    expect(readImageDimensionsFromBytes(makeMinimalPngBytes(8192, 4096))).toEqual({
      width: 8192,
      height: 4096,
      format: 'PNG',
    });
  });

  it('Domain Geometri + Material (.obj): mendeteksi N-gon, Non-Manifold, Zero-Area, NaN, Loose Vert/Edge, dan mtllib hilang', () => {
    const objText = [
      '# Blender 4.2 OBJ Export',
      'o Crate_LOD0',
      // 3 triangles sharing edge (1,2) => non-manifold edge!
      'v 0 0 0',
      'v 1 0 0',
      'v 0 1 0',
      'v 0 0 1',
      'v 0 -1 0',
      // Pentagon vertices (6..10) => 1 N-gon
      'v 2 0 0',
      'v 3 0 0',
      'v 3.5 0.8 0',
      'v 2.5 1.4 0',
      'v 1.5 0.8 0',
      // Zero-area collinear triangle vertices (11..13)
      'v 5 0 0',
      'v 6 0 0',
      'v 7 0 0',
      // Loose vertex (14) & NaN loose vertex (15)
      'v 10 10 10',
      'v NaN 0 0',
      'vt 0 0',
      'vt 1.4 0.5', // OOB UV0
      'vt 0.5 1',
      'usemtl Mat_Crate_DX_Normal',
      'f 1/1 2/2 3/3',
      'f 1/1 2/2 4/3',
      'f 1/1 2/2 5/3',
      'f 6/1 7/2 8/3 9/3 10/1', // 5-sided N-gon!
      'f 11/1 12/2 13/3', // Zero-area face!
      'l 1 2', // Loose edge!
    ].join('\n');

    const res = extractAssetMetrics({
      buffer: new TextEncoder().encode(objText),
      fileName: 'crate_defective.obj',
      fileFormat: 'OBJ',
      fileSizeMb: 0.12,
      profileCode: 'BLENDER_TO_UE5',
    });

    expect(res.ok).toBe(true);
    expect(res.facts.mesh_count).toBe(1);
    expect(res.facts.ngon_count).toBe(1);
    expect(res.facts.non_manifold_edges).toBeGreaterThanOrEqual(1);
    expect(res.facts.zero_area_faces).toBeGreaterThanOrEqual(1);
    expect(res.facts.nan_or_inf_vertices).toBe(1);
    expect(res.facts.loose_vertices_count).toBe(2);
    expect(res.facts.loose_edges_count).toBe(1);
    expect(res.facts.missing_vertex_normals).toBe(true);
    expect(res.facts.has_lod_chain).toBe(true);
    expect(res.facts.uv_channel_count).toBe(1);
    expect(res.facts.uv0_out_of_bounds_ratio).toBeGreaterThan(0);
    expect(res.facts.has_mtl_reference).toBe(false);
    expect(res.facts.has_normal_map).toBe(true);
    expect(res.facts.detected_normal_convention).toBe('DIRECTX');
  });

  it('Domain Skala + UV + Material + Rigging (.glb): mendeteksi skala negatif/nol, UV2 OOB & overlap, NPOT >4K, bobot skinning >4 & >8', () => {
    // 2 overlapping triangles on UV0 and UV2 (with UV2 OOB), 9 bone influences via WEIGHTS_0/1/2, unnormalized weight, unweighted vertex
    const positions = f32Bytes([
      0, 0, 0,
      2, 0, 0,
      0, 2, 0,
      0.2, 0.2, 1,
      2.2, 0.2, 1,
      0.2, 2.2, 1,
    ]);
    const normals = f32Bytes([
      0, 0, -1, // Deliberately inverted against +Z geometric normal of tri 0
      0, 0, -1,
      0, 0, -1,
      0, 0, -1,
      0, 0, -1,
      0, 0, -1,
    ]);
    const uv0 = f32Bytes([
      0.0, 0.0, 0.8, 0.0, 0.0, 0.8,
      0.1, 0.1, 0.9, 0.1, 0.1, 0.9, // overlaps tri 0
    ]);
    const uv1 = f32Bytes([
      0.0, 0.0, 1.3, 0.0, 0.0, 0.9, // OOB (> 1.0)
      0.1, 0.1, 0.8, 0.1, 0.1, 0.8, // overlaps tri 0
    ]);
    const indices = u16Bytes([0, 1, 2, 3, 4, 5]);
    // Vertex 0: 9 positive influences across WEIGHTS_0/1/2 (sum 0.9 != 1.0 => unnormalized + >8 influences)
    // Vertex 1: 0 weights => unweighted vertex
    const weights0 = f32Bytes([
      0.1, 0.1, 0.1, 0.1,
      0, 0, 0, 0,
      1, 0, 0, 0,
      1, 0, 0, 0,
      1, 0, 0, 0,
      1, 0, 0, 0,
    ]);
    const weights1 = f32Bytes([
      0.1, 0.1, 0.1, 0.1,
      0, 0, 0, 0,
      0, 0, 0, 0,
      0, 0, 0, 0,
      0, 0, 0, 0,
      0, 0, 0, 0,
    ]);
    const weights2 = f32Bytes([
      0.1, 0, 0, 0,
      0, 0, 0, 0,
      0, 0, 0, 0,
      0, 0, 0, 0,
      0, 0, 0, 0,
      0, 0, 0, 0,
    ]);
    const npotPng = makeMinimalPngBytes(5000, 3000); // NPOT and > 4096

    const chunks = [positions, normals, uv0, uv1, indices, weights0, weights1, weights2, npotPng];
    const bufferViews: Array<Record<string, number>> = [];
    let offset = 0;
    for (const c of chunks) {
      bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: c.length });
      offset += c.length;
    }

    const gltf = {
      asset: { version: '2.0' },
      scene: 0,
      scenes: [{ nodes: [0, 1] }],
      nodes: [
        { name: 'MeshRoot', mesh: 0, skin: 0, scale: [-1, 1, 1], translation: [3, 0, 0] },
        { name: 'Armature', children: [2, 3, 4] },
        { name: 'Spine', scale: [1, 2, 1] }, // non-uniform bone scale
        { name: 'Spine' }, // duplicate bone name
        { name: 'Head_end' }, // leaf _end bone
      ],
      skins: [{ joints: [1, 2, 3, 4], skeleton: 1 }],
      materials: [
        { name: 'HeroMat', normalTexture: { index: 0 } },
        { name: 'UnusedSlotMat' }, // unused material slot
      ],
      textures: [{ source: 0, name: 'Hero_Normal_GL' }],
      images: [
        { bufferView: 8, mimeType: 'image/png', name: 'Hero_Normal_GL.png' },
        { uri: 'textures/missing_albedo.png' }, // external missing texture
      ],
      bufferViews,
      accessors: [
        { bufferView: 0, componentType: 5126, count: 6, type: 'VEC3' }, // 0 pos
        { bufferView: 1, componentType: 5126, count: 6, type: 'VEC3' }, // 1 norm
        { bufferView: 2, componentType: 5126, count: 6, type: 'VEC2' }, // 2 uv0
        { bufferView: 3, componentType: 5126, count: 6, type: 'VEC2' }, // 3 uv1
        { bufferView: 4, componentType: 5123, count: 6, type: 'SCALAR' }, // 4 idx
        { bufferView: 5, componentType: 5126, count: 6, type: 'VEC4' }, // 5 w0
        { bufferView: 6, componentType: 5126, count: 6, type: 'VEC4' }, // 6 w1
        { bufferView: 7, componentType: 5126, count: 6, type: 'VEC4' }, // 7 w2
      ],
      meshes: [
        {
          name: 'HeroMesh',
          primitives: [
            {
              material: 0,
              indices: 4,
              attributes: {
                POSITION: 0,
                NORMAL: 1,
                TEXCOORD_0: 2,
                TEXCOORD_1: 3,
                WEIGHTS_0: 5,
                WEIGHTS_1: 6,
                WEIGHTS_2: 7,
              },
            },
          ],
        },
      ],
    };

    const glbBytes = buildSyntheticGlb(gltf, chunks);
    const res = extractAssetMetrics({
      buffer: glbBytes,
      fileName: 'hero_rigged.glb',
      fileFormat: 'GLB',
      fileSizeMb: 4.5,
      profileCode: 'BLENDER_TO_UE5',
    });

    expect(res.ok).toBe(true);
    // Geometry & Scale
    expect(res.facts.inverted_normals_ratio).toBe(1);
    expect(res.facts.has_negative_scale).toBe(true);
    expect(res.facts.pivot_offset_from_origin).toBeGreaterThan(1.0);
    // UV
    expect(res.facts.uv_channel_count).toBe(2);
    expect(res.facts.uv0_overlap_ratio).toBeGreaterThan(0.5);
    expect(res.facts.uv2_out_of_bounds_ratio).toBeGreaterThan(0);
    expect(res.facts.uv2_overlap_ratio).toBeGreaterThan(0.5);
    // Material & Texture
    expect(res.facts.material_count).toBe(2);
    expect(res.facts.unused_material_slots).toBe(1);
    expect(res.facts.non_power_of_two_textures).toBe(1);
    expect(res.facts.max_texture_resolution).toBe(5000);
    expect(res.facts.has_normal_map).toBe(true);
    expect(res.facts.detected_normal_convention).toBe('OPENGL');
    expect(res.facts.external_missing_textures).toBe(1);
    // Rigging
    expect(res.facts.is_rigged).toBe(true);
    expect(res.facts.is_static_mesh).toBe(false);
    expect(res.facts.max_bone_influences_per_vertex).toBe(9);
    expect(res.facts.unnormalized_skin_weights).toBe(1);
    expect(res.facts.unweighted_vertices).toBe(1);
    expect(res.facts.has_armature_root_bone).toBe(true);
    expect(res.facts.leaf_end_bones_count).toBe(1);
    expect(res.facts.duplicate_bone_names).toBe(1);
    expect(res.facts.has_non_uniform_bone_scale).toBe(true);
  });

  it('Binary FBX (zlib compressed): mendeteksi N-gon pra-triangulasi, UnitScaleFactor cm, skala negatif, Armature & _end, dan bobot skinning', () => {
    const fbxBytes = buildSyntheticBinaryFbx();
    const res = extractAssetMetrics({
      buffer: fbxBytes,
      fileName: 'ue5_turret.fbx',
      fileFormat: 'FBX',
      fileSizeMb: 2.1,
      profileCode: 'UE5_TO_BLENDER',
    });

    expect(res.ok).toBe(true);
    expect(res.facts.mesh_count).toBe(1);
    expect(res.facts.ngon_count).toBe(1);
    expect(res.facts.triangle_count).toBe(3); // 5-gon fan-triangulated into 3 triangles
    expect(res.facts.has_lod_chain).toBe(true);
    expect(res.facts.up_axis).toBe('+Z');
    expect(res.facts.unit_scale_factor).toBe(1.0);
    expect(res.facts.source_unit_cm).toBe(true);
    expect(res.facts.max_bbox_extent).toBeGreaterThan(50);
    expect(res.facts.has_negative_scale).toBe(true);
    expect(res.facts.is_rigged).toBe(true);
    expect(res.facts.has_armature_root_bone).toBe(true);
    expect(res.facts.leaf_end_bones_count).toBe(1);
    expect(res.facts.unnormalized_skin_weights).toBe(3);
    expect(res.facts.unweighted_vertices).toBe(2);
  });

  it('Pengaman anti-crash: berkas kosong (0 byte) atau file teks berekstensi .glb mengembalikan hasil aman tanpa throw', () => {
    const emptyRes = extractAssetMetrics({
      buffer: new Uint8Array(0),
      fileName: 'empty.glb',
      fileFormat: 'GLB',
      fileSizeMb: 0,
      profileCode: 'BLENDER_TO_UE5',
    });
    expect(emptyRes.ok).toBe(false);
    expect(emptyRes.facts.mesh_count).toBe(0);
    expect(emptyRes.facts.vertex_count).toBe(0);
    expect(emptyRes.parseError).toBeTruthy();

    const fakeGlbRes = extractAssetMetrics({
      buffer: new TextEncoder().encode('bukan berkas biner glb'),
      fileName: 'fake.glb',
      fileFormat: 'GLB',
      fileSizeMb: 0.01,
      profileCode: 'BLENDER_TO_UE5',
    });
    expect(fakeGlbRes.ok).toBe(false);
    expect(fakeGlbRes.facts.mesh_count).toBe(0);
    expect(fakeGlbRes.facts.triangle_count).toBe(0);
  });
});
