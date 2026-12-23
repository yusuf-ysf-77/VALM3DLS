/**
 * VALMEDLS — Real 5-Domain 3D Asset Metrics Extractor (DOM-Free Pure JavaScript)
 *
 * Extracts deterministic facts across all 5 validation domains + system metadata:
 *   1. Geometry & Topology (.glb/.gltf, .fbx binary & ASCII, .obj)
 *   2. Scale & Transformation
 *   3. UV Map & Lightmap Channels
 *   4. Material PBR & Textures (binary PNG/JPEG/WebP/BMP/GIF dimension reader)
 *   5. Rigging & Skinning
 *
 * Strictly DOM-free (zero window/document/Image/Canvas references) so it runs
 * safely inside Web Workers (Next.js 16 Turbopack) and Node.js / Jest unit tests.
 */

const FAST_MODE_TRI_THRESHOLD = 500000;
const HEAVY_EDGE_CAP = 120000;
const HEAVY_UV_TRI_CAP = 20000;
const HEAVY_DUP_VERT_CAP = 200000;

/* -------------------------------------------------------------------------- */
/*  Pure-JS RFC 1950 / RFC 1951 Zlib Inflate (for Binary FBX compressed arrays) */
/* -------------------------------------------------------------------------- */

const LEN_BASE = [
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131,
  163, 195, 227, 258,
];
const LEN_EXTRA = [
  0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
];
const DIST_BASE = [
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049,
  3073, 4097, 6145, 8193, 12289, 16385, 24577,
];
const DIST_EXTRA = [
  0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13,
];
const CL_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

function buildHuffmanTable(lengths) {
  let maxBits = 0;
  for (let i = 0; i < lengths.length; i += 1) {
    if (lengths[i] > maxBits) maxBits = lengths[i];
  }
  if (maxBits === 0) return { maxBits: 1, counts: new Int32Array(2), symbols: new Int32Array(0) };

  const counts = new Int32Array(maxBits + 1);
  for (let i = 0; i < lengths.length; i += 1) {
    if (lengths[i] > 0) counts[lengths[i]] += 1;
  }

  const offsets = new Int32Array(maxBits + 1);
  let total = 0;
  for (let bits = 1; bits <= maxBits; bits += 1) {
    offsets[bits] = total;
    total += counts[bits];
  }

  const symbols = new Int32Array(total);
  for (let sym = 0; sym < lengths.length; sym += 1) {
    const len = lengths[sym];
    if (len > 0) {
      symbols[offsets[len]] = sym;
      offsets[len] += 1;
    }
  }
  return { maxBits, counts, symbols };
}

const FIXED_LIT_LENGTHS = (() => {
  const arr = new Uint8Array(288);
  for (let i = 0; i <= 143; i += 1) arr[i] = 8;
  for (let i = 144; i <= 255; i += 1) arr[i] = 9;
  for (let i = 256; i <= 279; i += 1) arr[i] = 7;
  for (let i = 280; i <= 287; i += 1) arr[i] = 8;
  return arr;
})();
const FIXED_DIST_LENGTHS = new Uint8Array(32).fill(5);
const FIXED_LIT_TABLE = buildHuffmanTable(FIXED_LIT_LENGTHS);
const FIXED_DIST_TABLE = buildHuffmanTable(FIXED_DIST_LENGTHS);

export function inflateZlib(input, expectedSize = 0) {
  if (!input || input.length < 2) {
    throw new Error("Zlib stream terlalu pendek.");
  }
  const cmf = input[0];
  const flg = input[1];
  let startPos = 2;
  if ((cmf & 0x0f) !== 8 || ((cmf << 8) + flg) % 31 !== 0) {
    // Attempt raw deflate fallback if not wrapped in zlib header
    startPos = 0;
  } else if ((flg & 0x20) !== 0) {
    startPos = 6; // Preset dictionary header
  }

  let bytePos = startPos;
  let bitBuf = 0;
  let bitCnt = 0;

  const readBits = (n) => {
    while (bitCnt < n) {
      if (bytePos >= input.length) throw new Error("Zlib unexpected EOF.");
      bitBuf |= input[bytePos] << bitCnt;
      bytePos += 1;
      bitCnt += 8;
    }
    const val = bitBuf & ((1 << n) - 1);
    bitBuf >>>= n;
    bitCnt -= n;
    return val;
  };

  const decodeSymbol = (table) => {
    let code = 0;
    let first = 0;
    let index = 0;
    for (let len = 1; len <= table.maxBits; len += 1) {
      code |= readBits(1);
      const count = table.counts[len];
      if (code - count < first) {
        return table.symbols[index + (code - first)];
      }
      index += count;
      first = (first + count) << 1;
      code <<= 1;
    }
    throw new Error("Kode Huffman zlib tidak valid.");
  };

  let outCap = Math.max(expectedSize || input.length * 4, 1024);
  let out = new Uint8Array(outCap);
  let outLen = 0;

  const ensureCap = (extra) => {
    if (outLen + extra <= outCap) return;
    let nextCap = outCap;
    while (nextCap < outLen + extra) {
      nextCap = Math.min(nextCap * 2, Math.max(outLen + extra, nextCap + 4 * 1024 * 1024));
    }
    const grown = new Uint8Array(nextCap);
    grown.set(out.subarray(0, outLen));
    out = grown;
    outCap = nextCap;
  };

  let isFinal = 0;
  while (!isFinal) {
    isFinal = readBits(1);
    const btype = readBits(2);

    if (btype === 0) {
      // Align to byte boundary
      bitBuf = 0;
      bitCnt = 0;
      if (bytePos + 4 > input.length) throw new Error("Blok stored zlib terpotong.");
      const len = input[bytePos] | (input[bytePos + 1] << 8);
      bytePos += 4; // skip len & nlen
      if (bytePos + len > input.length) throw new Error("Payload stored zlib terpotong.");
      ensureCap(len);
      out.set(input.subarray(bytePos, bytePos + len), outLen);
      outLen += len;
      bytePos += len;
    } else if (btype === 1 || btype === 2) {
      let litTable = FIXED_LIT_TABLE;
      let distTable = FIXED_DIST_TABLE;

      if (btype === 2) {
        const hlit = readBits(5) + 257;
        const hdist = readBits(5) + 1;
        const hclen = readBits(4) + 4;
        const clLengths = new Uint8Array(19);
        for (let i = 0; i < hclen; i += 1) {
          clLengths[CL_ORDER[i]] = readBits(3);
        }
        const clTable = buildHuffmanTable(clLengths);
        const combined = new Uint8Array(hlit + hdist);
        let idx = 0;
        while (idx < combined.length) {
          const sym = decodeSymbol(clTable);
          if (sym < 16) {
            combined[idx] = sym;
            idx += 1;
          } else if (sym === 16) {
            const repeat = readBits(2) + 3;
            const prev = idx > 0 ? combined[idx - 1] : 0;
            for (let r = 0; r < repeat && idx < combined.length; r += 1) {
              combined[idx] = prev;
              idx += 1;
            }
          } else if (sym === 17) {
            const repeat = readBits(3) + 3;
            idx += repeat;
          } else if (sym === 18) {
            const repeat = readBits(7) + 11;
            idx += repeat;
          }
        }
        litTable = buildHuffmanTable(combined.subarray(0, hlit));
        distTable = buildHuffmanTable(combined.subarray(hlit));
      }

      while (true) {
        const sym = decodeSymbol(litTable);
        if (sym < 256) {
          ensureCap(1);
          out[outLen] = sym;
          outLen += 1;
        } else if (sym === 256) {
          break;
        } else {
          const lenIdx = sym - 257;
          if (lenIdx < 0 || lenIdx >= LEN_BASE.length) throw new Error("Simbol panjang zlib tidak valid.");
          const length = LEN_BASE[lenIdx] + (LEN_EXTRA[lenIdx] ? readBits(LEN_EXTRA[lenIdx]) : 0);
          const distSym = decodeSymbol(distTable);
          if (distSym < 0 || distSym >= DIST_BASE.length) throw new Error("Simbol jarak zlib tidak valid.");
          const dist = DIST_BASE[distSym] + (DIST_EXTRA[distSym] ? readBits(DIST_EXTRA[distSym]) : 0);
          if (dist > outLen) throw new Error("Referensi jarak zlib keluar batas.");
          ensureCap(length);
          for (let i = 0; i < length; i += 1) {
            out[outLen] = out[outLen - dist];
            outLen += 1;
          }
        }
      }
    } else {
      throw new Error("Tipe blok deflate tidak didukung.");
    }
  }

  return out.subarray(0, outLen);
}

/* -------------------------------------------------------------------------- */
/*  Binary Image Header Dimension Reader (PNG / JPEG / WebP / BMP / GIF)      */
/* -------------------------------------------------------------------------- */

export function readImageDimensionsFromBytes(bytes) {
  if (!bytes || bytes.length < 16) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A, IHDR width@16, height@20 (big-endian)
  if (
    bytes.length >= 24 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const width = view.getUint32(16, false);
    const height = view.getUint32(20, false);
    if (width > 0 && height > 0) return { width, height, format: "PNG" };
  }

  // JPEG: FF D8
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      while (offset < bytes.length && bytes[offset] === 0xff) offset += 1;
      if (offset >= bytes.length) break;
      const marker = bytes[offset];
      offset += 1;
      if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (offset + 2 > bytes.length) break;
      const segLen = (bytes[offset] << 8) | bytes[offset + 1];
      if (segLen < 2) break;
      // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
      const isSof =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);
      if (isSof && offset + 7 < bytes.length) {
        const height = (bytes[offset + 3] << 8) | bytes[offset + 4];
        const width = (bytes[offset + 5] << 8) | bytes[offset + 6];
        if (width > 0 && height > 0) return { width, height, format: "JPEG" };
      }
      offset += segLen;
    }
  }

  // WebP: RIFF .... WEBP
  if (
    bytes.length >= 30 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (chunk === "VP8X" && bytes.length >= 30) {
      const width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
      const height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
      return { width, height, format: "WEBP" };
    }
    if (chunk === "VP8 " && bytes.length >= 30) {
      const width = view.getUint16(26, true) & 0x3fff;
      const height = view.getUint16(28, true) & 0x3fff;
      if (width > 0 && height > 0) return { width, height, format: "WEBP" };
    }
    if (chunk === "VP8L" && bytes.length >= 25) {
      const bits = view.getUint32(21, true);
      const width = (bits & 0x3fff) + 1;
      const height = ((bits >>> 14) & 0x3fff) + 1;
      return { width, height, format: "WEBP" };
    }
  }

  // GIF: GIF87a / GIF89a
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes.length >= 10) {
    const width = bytes[6] | (bytes[7] << 8);
    const height = bytes[8] | (bytes[9] << 8);
    if (width > 0 && height > 0) return { width, height, format: "GIF" };
  }

  // BMP: BM
  if (bytes[0] === 0x42 && bytes[1] === 0x4d && bytes.length >= 26) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const width = Math.abs(view.getInt32(18, true));
    const height = Math.abs(view.getInt32(22, true));
    if (width > 0 && height > 0) return { width, height, format: "BMP" };
  }

  return null;
}

function isPowerOfTwo(n) {
  return Number.isInteger(n) && n > 0 && (n & (n - 1)) === 0;
}

function decodeBase64ToBytes(base64Str) {
  const clean = base64Str.replace(/\s+/g, "");
  if (typeof atob === "function") {
    const bin = atob(clean);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  if (typeof Buffer !== "undefined") {
    const buf = Buffer.from(clean, "base64");
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  return new Uint8Array(0);
}

function decodeDataUri(uri) {
  if (typeof uri !== "string" || !uri.startsWith("data:")) return null;
  const commaIdx = uri.indexOf(",");
  if (commaIdx < 0) return null;
  const meta = uri.slice(5, commaIdx);
  const body = uri.slice(commaIdx + 1);
  if (meta.includes(";base64")) {
    return decodeBase64ToBytes(body);
  }
  const decoded = decodeURIComponent(body);
  return new TextEncoder().encode(decoded);
}

/* -------------------------------------------------------------------------- */
/*  Linear Algebra & Geometry Diagnostics Helpers (DOM-Free)                  */
/* -------------------------------------------------------------------------- */

function mat4Identity() {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

function mat4Multiply(a, b) {
  const out = new Array(16);
  for (let col = 0; col < 4; col += 1) {
    const b0 = b[col * 4];
    const b1 = b[col * 4 + 1];
    const b2 = b[col * 4 + 2];
    const b3 = b[col * 4 + 3];
    out[col * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

function mat4FromTRS(t, q, s) {
  const x = q[0];
  const y = q[1];
  const z = q[2];
  const w = q[3];
  const x2 = x + x;
  const y2 = y + y;
  const z2 = z + z;
  const xx = x * x2;
  const xy = x * y2;
  const xz = x * z2;
  const yy = y * y2;
  const yz = y * z2;
  const zz = z * z2;
  const wx = w * x2;
  const wy = w * y2;
  const wz = w * z2;

  const sx = s[0];
  const sy = s[1];
  const sz = s[2];

  return [
    (1 - (yy + zz)) * sx,
    (xy + wz) * sx,
    (xz - wy) * sx,
    0,
    (xy - wz) * sy,
    (1 - (xx + zz)) * sy,
    (yz + wx) * sy,
    0,
    (xz + wy) * sz,
    (yz - wx) * sz,
    (1 - (xx + yy)) * sz,
    0,
    t[0],
    t[1],
    t[2],
    1,
  ];
}

function quatFromEulerXYZDeg(rxDeg, ryDeg, rzDeg) {
  const rad = Math.PI / 180;
  const hx = (rxDeg * rad) / 2;
  const hy = (ryDeg * rad) / 2;
  const hz = (rzDeg * rad) / 2;
  const cx = Math.cos(hx);
  const sx = Math.sin(hx);
  const cy = Math.cos(hy);
  const sy = Math.sin(hy);
  const cz = Math.cos(hz);
  const sz = Math.sin(hz);
  return [
    sx * cy * cz + cx * sy * sz,
    cx * sy * cz - sx * cy * sz,
    cx * cy * sz + sx * sy * cz,
    cx * cy * cz - sx * sy * sz,
  ];
}

function eulerXDegFromQuat(q) {
  const [x, y, z, w] = q;
  const sinrCosp = 2 * (w * x + y * z);
  const cosrCosp = 1 - 2 * (x * x + y * y);
  return (Math.atan2(sinrCosp, cosrCosp) * 180) / Math.PI;
}

function mat3Determinant(m) {
  const a00 = m[0];
  const a01 = m[4];
  const a02 = m[8];
  const a10 = m[1];
  const a11 = m[5];
  const a12 = m[9];
  const a20 = m[2];
  const a21 = m[6];
  const a22 = m[10];
  return (
    a00 * (a11 * a22 - a12 * a21) -
    a01 * (a10 * a22 - a12 * a20) +
    a02 * (a10 * a21 - a11 * a20)
  );
}

function extractMat4Scale(m) {
  const sx = Math.hypot(m[0], m[1], m[2]);
  const sy = Math.hypot(m[4], m[5], m[6]);
  const sz = Math.hypot(m[8], m[9], m[10]);
  const det = mat3Determinant(m);
  return [det < 0 ? -sx : sx, sy, sz];
}

function transformPoint(m, x, y, z) {
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
  ];
}

function hasLodPattern(name) {
  if (!name) return false;
  return /(^|[^A-Z0-9])LOD\d|(_LOD\b|_LOD\d)/i.test(name);
}

function detectNormalConventionFromNames(names, profileCode, hasNormalMap) {
  if (!hasNormalMap) return "UNKNOWN";
  const joined = names.filter(Boolean).join(" ").toLowerCase();
  if (/(^|[_\-\s.])(dx|directx|d3d)([_\-\s.]|$)/.test(joined) || joined.includes("_dx.") || joined.includes("directx")) {
    return "DIRECTX";
  }
  if (/(^|[_\-\s.])(gl|opengl)([_\-\s.]|$)/.test(joined) || joined.includes("_gl.") || joined.includes("opengl")) {
    return "OPENGL";
  }
  if (profileCode === "UE5_TO_BLENDER") return "DIRECTX";
  return "OPENGL";
}

function isNormalMapName(name) {
  if (!name) return false;
  const lower = name.toLowerCase();
  return /(normal|nrm|norm|_n\.|_n_|bump|ddn)/.test(lower);
}

function detectUe5MannequinDisconnected(bones) {
  if (!bones || bones.length === 0) return false;
  const namesLower = new Set(bones.map((b) => (b.name || "").toLowerCase()));
  const ue5Markers = ["pelvis", "spine_01", "thigh_l", "calf_l", "ik_foot_root", "upperarm_l"];
  let hits = 0;
  for (const m of ue5Markers) {
    if (namesLower.has(m)) hits += 1;
  }
  if (hits < 2) return false;

  // UE5 Mannequin skeletons exported to Blender either have multiple disconnected roots
  // or leaf/IK branches not sharing a single contiguous parent chain
  let rootCount = 0;
  for (const b of bones) {
    if (!b.parentName) rootCount += 1;
  }
  if (rootCount > 1) return true;
  if (namesLower.has("ik_foot_root") || namesLower.has("ik_hand_root")) return true;
  return hits >= 3;
}

/* -------------------------------------------------------------------------- */
/*  2D UV Triangle Overlap Detector (Deterministic Spatial Grid)              */
/* -------------------------------------------------------------------------- */

function orient2D(ax, ay, bx, by, cx, cy) {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

function segmentsProperlyIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
  const eps = 1e-7;
  const o1 = orient2D(ax, ay, bx, by, cx, cy);
  const o2 = orient2D(ax, ay, bx, by, dx, dy);
  const o3 = orient2D(cx, cy, dx, dy, ax, ay);
  const o4 = orient2D(cx, cy, dx, dy, bx, by);
  return (
    ((o1 > eps && o2 < -eps) || (o1 < -eps && o2 > eps)) &&
    ((o3 > eps && o4 < -eps) || (o3 < -eps && o4 > eps))
  );
}

function pointStrictlyInTriangle(px, py, ax, ay, bx, by, cx, cy) {
  const eps = 1e-7;
  const d1 = orient2D(ax, ay, bx, by, px, py);
  const d2 = orient2D(bx, by, cx, cy, px, py);
  const d3 = orient2D(cx, cy, ax, ay, px, py);
  return (d1 > eps && d2 > eps && d3 > eps) || (d1 < -eps && d2 < -eps && d3 < -eps);
}

function uvTrianglesOverlap(t1, t2) {
  // Fast AABB reject with small inward epsilon to ignore touching seams
  const eps = 1e-6;
  if (
    t1.maxU <= t2.minU + eps ||
    t2.maxU <= t1.minU + eps ||
    t1.maxV <= t2.minV + eps ||
    t2.maxV <= t1.minV + eps
  ) {
    return false;
  }

  // Check centroid of t1 inside t2 or centroid of t2 inside t1
  const c1u = (t1.u0 + t1.u1 + t1.u2) / 3;
  const c1v = (t1.v0 + t1.v1 + t1.v2) / 3;
  if (pointStrictlyInTriangle(c1u, c1v, t2.u0, t2.v0, t2.u1, t2.v1, t2.u2, t2.v2)) return true;

  const c2u = (t2.u0 + t2.u1 + t2.u2) / 3;
  const c2v = (t2.v0 + t2.v1 + t2.v2) / 3;
  if (pointStrictlyInTriangle(c2u, c2v, t1.u0, t1.v0, t1.u1, t1.v1, t1.u2, t1.v2)) return true;

  // Check if any vertex of one triangle lies strictly inside the other
  if (
    pointStrictlyInTriangle(t1.u0, t1.v0, t2.u0, t2.v0, t2.u1, t2.v1, t2.u2, t2.v2) ||
    pointStrictlyInTriangle(t1.u1, t1.v1, t2.u0, t2.v0, t2.u1, t2.v1, t2.u2, t2.v2) ||
    pointStrictlyInTriangle(t1.u2, t1.v2, t2.u0, t2.v0, t2.u1, t2.v1, t2.u2, t2.v2) ||
    pointStrictlyInTriangle(t2.u0, t2.v0, t1.u0, t1.v0, t1.u1, t1.v1, t1.u2, t1.v2) ||
    pointStrictlyInTriangle(t2.u1, t2.v1, t1.u0, t1.v0, t1.u1, t1.v1, t1.u2, t1.v2) ||
    pointStrictlyInTriangle(t2.u2, t2.v2, t1.u0, t1.v0, t1.u1, t1.v1, t1.u2, t1.v2)
  ) {
    return true;
  }

  // Check proper edge-edge intersections
  const e1 = [
    [t1.u0, t1.v0, t1.u1, t1.v1],
    [t1.u1, t1.v1, t1.u2, t1.v2],
    [t1.u2, t1.v2, t1.u0, t1.v0],
  ];
  const e2 = [
    [t2.u0, t2.v0, t2.u1, t2.v1],
    [t2.u1, t2.v1, t2.u2, t2.v2],
    [t2.u2, t2.v2, t2.u0, t2.v0],
  ];
  for (let i = 0; i < 3; i += 1) {
    for (let j = 0; j < 3; j += 1) {
      if (
        segmentsProperlyIntersect(
          e1[i][0],
          e1[i][1],
          e1[i][2],
          e1[i][3],
          e2[j][0],
          e2[j][1],
          e2[j][2],
          e2[j][3]
        )
      ) {
        return true;
      }
    }
  }
  return false;
}

function computeUvMetrics(uvTriangles, fastMode) {
  if (!uvTriangles || uvTriangles.length === 0) {
    return { hasNanOrInf: false, oobRatio: 0, overlapRatio: 0 };
  }

  let hasNanOrInf = false;
  let totalCoords = 0;
  let oobCoords = 0;
  const validTris = [];

  for (let i = 0; i < uvTriangles.length; i += 1) {
    const [u0, v0, u1, v1, u2, v2] = uvTriangles[i];
    const vals = [u0, v0, u1, v1, u2, v2];
    let bad = false;
    for (let k = 0; k < 6; k += 2) {
      const u = vals[k];
      const v = vals[k + 1];
      totalCoords += 1;
      if (!Number.isFinite(u) || !Number.isFinite(v)) {
        hasNanOrInf = true;
        bad = true;
      } else if (u < -1e-4 || u > 1.0001 || v < -1e-4 || v > 1.0001) {
        oobCoords += 1;
      }
    }
    if (bad) continue;

    // Ignore degenerate zero-area UV triangles for overlap check
    const area2 = Math.abs(orient2D(u0, v0, u1, v1, u2, v2));
    if (area2 < 1e-10) continue;

    if (validTris.length < (fastMode ? 4000 : HEAVY_UV_TRI_CAP)) {
      validTris.push({
        u0,
        v0,
        u1,
        v1,
        u2,
        v2,
        minU: Math.min(u0, u1, u2),
        maxU: Math.max(u0, u1, u2),
        minV: Math.min(v0, v1, v2),
        maxV: Math.max(v0, v1, v2),
      });
    }
  }

  const oobRatio = totalCoords > 0 ? Number((oobCoords / totalCoords).toFixed(4)) : 0;
  if (validTris.length < 2) {
    return { hasNanOrInf, oobRatio, overlapRatio: 0 };
  }

  // Deterministic 32x32 spatial hash grid in UV space
  const GRID = 32;
  const cells = new Map();
  const overlapped = new Uint8Array(validTris.length);

  for (let i = 0; i < validTris.length; i += 1) {
    const t = validTris[i];
    const x0 = Math.max(-4, Math.min(GRID + 4, Math.floor(t.minU * GRID)));
    const x1 = Math.max(-4, Math.min(GRID + 4, Math.floor(t.maxU * GRID)));
    const y0 = Math.max(-4, Math.min(GRID + 4, Math.floor(t.minV * GRID)));
    const y1 = Math.max(-4, Math.min(GRID + 4, Math.floor(t.maxV * GRID)));

    for (let gx = x0; gx <= x1; gx += 1) {
      for (let gy = y0; gy <= y1; gy += 1) {
        const key = `${gx},${gy}`;
        let bucket = cells.get(key);
        if (!bucket) {
          bucket = [];
          cells.set(key, bucket);
        }
        // Cap per-cell pairwise checks for adversarial overlapping stacks
        const checkLimit = Math.min(bucket.length, 64);
        for (let b = 0; b < checkLimit; b += 1) {
          const otherIdx = bucket[b];
          if (overlapped[i] && overlapped[otherIdx]) continue;
          if (uvTrianglesOverlap(t, validTris[otherIdx])) {
            overlapped[i] = 1;
            overlapped[otherIdx] = 1;
          }
        }
        if (bucket.length < 128) bucket.push(i);
      }
    }
  }

  let overlappedCount = 0;
  for (let i = 0; i < overlapped.length; i += 1) {
    if (overlapped[i]) overlappedCount += 1;
  }

  return {
    hasNanOrInf,
    oobRatio,
    overlapRatio: Number((overlappedCount / validTris.length).toFixed(4)),
  };
}

/* -------------------------------------------------------------------------- */
/*  Shared Mesh Geometry & Topology Evaluator                                 */
/* -------------------------------------------------------------------------- */

function createDefaultFacts(fileFormat, fileSizeMb, profileCode) {
  const defaultUpAxis = profileCode === "UNITY_TO_BLENDER" ? "+Y" : "+Z";
  return {
    file_format: fileFormat || "UNKNOWN",
    file_size_mb: Number(Number(fileSizeMb || 0).toFixed(2)),
    mesh_count: 0,
    vertex_count: 0,
    triangle_count: 0,
    nan_or_inf_vertices: 0,
    non_manifold_edges: 0,
    zero_area_faces: 0,
    degenerate_triangles: 0,
    inverted_normals_ratio: 0,
    ngon_count: 0,
    duplicate_vertices_ratio: 0,
    loose_vertices_count: 0,
    loose_edges_count: 0,
    missing_vertex_normals: false,
    has_lod_chain: false,
    max_submesh_vertices: 0,
    has_negative_scale: false,
    has_zero_scale_axis: false,
    unit_scale_factor: 1.0,
    max_bbox_extent: 0,
    source_unit_cm: false,
    up_axis: defaultUpAxis,
    root_rotation_x_applied: true,
    root_rotation_x_deg: 0,
    unapplied_scale_nodes: 0,
    unapplied_rotation_nodes: 0,
    pivot_offset_from_origin: 0,
    handedness_flipped_warning: false,
    uv_channel_count: 0,
    uv0_has_nan_or_inf: false,
    is_static_mesh: true,
    uv2_out_of_bounds_ratio: 0,
    uv2_overlap_ratio: 0,
    uv0_overlap_ratio: 0,
    uv0_out_of_bounds_ratio: 0,
    material_count: 0,
    unused_material_slots: 0,
    non_power_of_two_textures: 0,
    max_texture_resolution: 0,
    has_normal_map: false,
    detected_normal_convention: "UNKNOWN",
    external_missing_textures: 0,
    has_mtl_reference: false,
    is_rigged: false,
    unnormalized_skin_weights: 0,
    unweighted_vertices: 0,
    max_bone_influences_per_vertex: 0,
    has_armature_root_bone: false,
    leaf_end_bones_count: 0,
    duplicate_bone_names: 0,
    has_non_uniform_bone_scale: false,
    disconnected_ue5_mannequin_bones: false,
  };
}

/**
 * Evaluates a normalized intermediate scene representation produced by any of
 * the 3 format parsers (GLB/GLTF, FBX, OBJ) into the exact 5-domain facts map.
 */
function finalizeSceneFacts(scene, fileFormat, fileSizeMb, profileCode) {
  const facts = createDefaultFacts(fileFormat, fileSizeMb, profileCode);
  const meshes = scene.meshes || [];

  // Early triangle count pass for anti-OOM fast-mode protection (> 500,000 tris)
  let totalTris = 0;
  let totalVerts = 0;
  let maxSubmeshVerts = 0;
  for (const m of meshes) {
    const vCount = Math.floor((m.positions?.length || 0) / 3);
    const tCount = m.indices
      ? Math.floor(m.indices.length / 3)
      : Math.floor(vCount / 3);
    totalVerts += vCount;
    totalTris += tCount;
    if (vCount > maxSubmeshVerts) maxSubmeshVerts = vCount;
  }

  const fastMode = totalTris > FAST_MODE_TRI_THRESHOLD;

  facts.mesh_count = meshes.length;
  facts.vertex_count = totalVerts;
  facts.triangle_count = totalTris;
  facts.max_submesh_vertices = maxSubmeshVerts;
  facts.ngon_count = scene.ngonCount || 0;
  facts.loose_edges_count = scene.looseEdgesCount || 0;
  facts.has_lod_chain = Boolean(scene.hasLodChain);

  let nanOrInfVertices = 0;
  let nonManifoldEdges = 0;
  let zeroAreaFaces = 0;
  let degenerateTriangles = 0;
  let totalValidAreaTris = 0;
  let invertedNormalTris = 0;
  let looseVerticesCount = 0;
  let missingVertexNormals = false;
  let duplicateVertNumerator = 0;
  let duplicateVertDenominator = 0;

  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;

  const uv0Tris = [];
  const uv2Tris = [];
  let maxUvChannels = 0;

  let edgeBudgetRemaining = fastMode ? 25000 : HEAVY_EDGE_CAP;
  let dupBudgetRemaining = fastMode ? 25000 : HEAVY_DUP_VERT_CAP;

  for (const m of meshes) {
    const pos = m.positions || [];
    const vCount = Math.floor(pos.length / 3);
    const worldMat = m.worldMatrix || mat4Identity();
    const triCount = m.indices ? Math.floor(m.indices.length / 3) : Math.floor(vCount / 3);
    const hasNormals = Boolean(
      m.normals &&
        m.normals.length >= 3 &&
        vCount > 0 &&
        (m.normalIndices ? m.normalIndices.length >= triCount * 3 : m.normals.length >= vCount * 3)
    );

    if (triCount > 0 && !hasNormals) {
      missingVertexNormals = true;
    }

    const uv0 = m.uv0 && m.uv0.length >= 2 ? m.uv0 : null;
    const uv1 = m.uv1 && m.uv1.length >= 2 ? m.uv1 : null;
    const extraUvCount = m.extraUvChannels || 0;
    const meshUvCount = (uv0 ? 1 : 0) + (uv1 ? 1 : 0) + extraUvCount;
    if (meshUvCount > maxUvChannels) maxUvChannels = meshUvCount;

    // 1. Vertex NaN/Inf, BBox, & Duplicate vertex analysis
    const seenVertKeys = dupBudgetRemaining > 0 ? new Set() : null;
    const isGlbSplitVerts = fileFormat === "GLB" || fileFormat === "GLTF";
    const norm = m.normals;

    for (let v = 0; v < vCount; v += 1) {
      const px = pos[v * 3];
      const py = pos[v * 3 + 1];
      const pz = pos[v * 3 + 2];
      if (!Number.isFinite(px) || !Number.isFinite(py) || !Number.isFinite(pz)) {
        nanOrInfVertices += 1;
        continue;
      }

      const [wx, wy, wz] = transformPoint(worldMat, px, py, pz);
      if (Number.isFinite(wx) && Number.isFinite(wy) && Number.isFinite(wz)) {
        if (wx < minX) minX = wx;
        if (wy < minY) minY = wy;
        if (wz < minZ) minZ = wz;
        if (wx > maxX) maxX = wx;
        if (wy > maxY) maxY = wy;
        if (wz > maxZ) maxZ = wz;
      }

      if (seenVertKeys && dupBudgetRemaining > 0) {
        dupBudgetRemaining -= 1;
        duplicateVertDenominator += 1;
        let key = `${Math.round(px * 1e5)}_${Math.round(py * 1e5)}_${Math.round(pz * 1e5)}`;
        if (isGlbSplitVerts) {
          // For indexed split-attribute GLB meshes, count true unmerged duplicates (same pos + normal + uv0)
          if (hasNormals) {
            key += `|${Math.round((norm[v * 3] || 0) * 1e3)}_${Math.round((norm[v * 3 + 1] || 0) * 1e3)}_${Math.round((norm[v * 3 + 2] || 0) * 1e3)}`;
          }
          if (uv0 && v * 2 + 1 < uv0.length) {
            key += `|${Math.round((uv0[v * 2] || 0) * 1e4)}_${Math.round((uv0[v * 2 + 1] || 0) * 1e4)}`;
          }
        }
        if (seenVertKeys.has(key)) {
          duplicateVertNumerator += 1;
        } else {
          seenVertKeys.add(key);
        }
      }
    }

    // 2. Triangle topology, zero-area, degenerate, non-manifold, inverted normals, loose verts
    const usedVerts = m.checkLooseVertices !== false && vCount > 0 ? new Uint8Array(vCount) : null;
    const edgeCounts = edgeBudgetRemaining > 0 ? new Map() : null;

    let meshValidAreaTris = 0;
    let meshNormalDisagreeTris = 0;
    let meshSignedVolume6 = 0;
    let meshInspectEdgesComplete = triCount <= edgeBudgetRemaining;

    for (let t = 0; t < triCount; t += 1) {
      const i0 = m.indices ? m.indices[t * 3] : t * 3;
      const i1 = m.indices ? m.indices[t * 3 + 1] : t * 3 + 1;
      const i2 = m.indices ? m.indices[t * 3 + 2] : t * 3 + 2;

      if (
        i0 < 0 ||
        i1 < 0 ||
        i2 < 0 ||
        i0 >= vCount ||
        i1 >= vCount ||
        i2 >= vCount
      ) {
        degenerateTriangles += 1;
        continue;
      }

      if (usedVerts) {
        usedVerts[i0] = 1;
        usedVerts[i1] = 1;
        usedVerts[i2] = 1;
      }

      // Collect UV triangles (even if degenerate check follows, skip bad indices)
      if (uv0) {
        const ui0 = m.uv0Indices ? m.uv0Indices[t * 3] : i0;
        const ui1 = m.uv0Indices ? m.uv0Indices[t * 3 + 1] : i1;
        const ui2 = m.uv0Indices ? m.uv0Indices[t * 3 + 2] : i2;
        if (
          ui0 >= 0 &&
          ui1 >= 0 &&
          ui2 >= 0 &&
          ui0 * 2 + 1 < uv0.length &&
          ui1 * 2 + 1 < uv0.length &&
          ui2 * 2 + 1 < uv0.length
        ) {
          uv0Tris.push([
            uv0[ui0 * 2],
            uv0[ui0 * 2 + 1],
            uv0[ui1 * 2],
            uv0[ui1 * 2 + 1],
            uv0[ui2 * 2],
            uv0[ui2 * 2 + 1],
          ]);
        }
      }

      if (uv1) {
        const ui0 = m.uv1Indices ? m.uv1Indices[t * 3] : i0;
        const ui1 = m.uv1Indices ? m.uv1Indices[t * 3 + 1] : i1;
        const ui2 = m.uv1Indices ? m.uv1Indices[t * 3 + 2] : i2;
        if (
          ui0 >= 0 &&
          ui1 >= 0 &&
          ui2 >= 0 &&
          ui0 * 2 + 1 < uv1.length &&
          ui1 * 2 + 1 < uv1.length &&
          ui2 * 2 + 1 < uv1.length
        ) {
          uv2Tris.push([
            uv1[ui0 * 2],
            uv1[ui0 * 2 + 1],
            uv1[ui1 * 2],
            uv1[ui1 * 2 + 1],
            uv1[ui2 * 2],
            uv1[ui2 * 2 + 1],
          ]);
        }
      }

      const x0 = pos[i0 * 3];
      const y0 = pos[i0 * 3 + 1];
      const z0 = pos[i0 * 3 + 2];
      const x1 = pos[i1 * 3];
      const y1 = pos[i1 * 3 + 1];
      const z1 = pos[i1 * 3 + 2];
      const x2 = pos[i2 * 3];
      const y2 = pos[i2 * 3 + 1];
      const z2 = pos[i2 * 3 + 2];

      if (
        !Number.isFinite(x0) ||
        !Number.isFinite(y0) ||
        !Number.isFinite(z0) ||
        !Number.isFinite(x1) ||
        !Number.isFinite(y1) ||
        !Number.isFinite(z1) ||
        !Number.isFinite(x2) ||
        !Number.isFinite(y2) ||
        !Number.isFinite(z2)
      ) {
        degenerateTriangles += 1;
        continue;
      }

      const e1x = x1 - x0;
      const e1y = y1 - y0;
      const e1z = z1 - z0;
      const e2x = x2 - x0;
      const e2y = y2 - y0;
      const e2z = z2 - z0;

      const cx = e1y * e2z - e1z * e2y;
      const cy = e1z * e2x - e1x * e2z;
      const cz = e1x * e2y - e1y * e2x;
      const crossLen = Math.hypot(cx, cy, cz);
      const area = 0.5 * crossLen;

      const isDupIndex = i0 === i1 || i1 === i2 || i2 === i0;
      const lenA = Math.hypot(e1x, e1y, e1z);
      const lenB = Math.hypot(e2x, e2y, e2z);
      const lenC = Math.hypot(x2 - x1, y2 - y1, z2 - z1);
      const maxEdge = Math.max(lenA, lenB, lenC);
      const minEdge = Math.min(lenA, lenB, lenC);

      if (area < 1e-10) {
        zeroAreaFaces += 1;
        degenerateTriangles += 1;
      } else if (isDupIndex || minEdge < 1e-7 || (maxEdge > 1e-6 && area / (maxEdge * maxEdge) < 1e-6)) {
        degenerateTriangles += 1;
      } else {
        meshValidAreaTris += 1;
        // Signed volume contribution 6*V = v0 . (v1 x v2)
        const v1xv2x = y1 * z2 - z1 * y2;
        const v1xv2y = z1 * x2 - x1 * z2;
        const v1xv2z = x1 * y2 - y1 * x2;
        meshSignedVolume6 += x0 * v1xv2x + y0 * v1xv2y + z0 * v1xv2z;

        if (hasNormals) {
          const ni0 = m.normalIndices ? m.normalIndices[t * 3] : i0;
          const ni1 = m.normalIndices ? m.normalIndices[t * 3 + 1] : i1;
          const ni2 = m.normalIndices ? m.normalIndices[t * 3 + 2] : i2;
          if (
            ni0 >= 0 &&
            ni1 >= 0 &&
            ni2 >= 0 &&
            ni0 * 3 + 2 < norm.length &&
            ni1 * 3 + 2 < norm.length &&
            ni2 * 3 + 2 < norm.length
          ) {
            const nx = norm[ni0 * 3] + norm[ni1 * 3] + norm[ni2 * 3];
            const ny = norm[ni0 * 3 + 1] + norm[ni1 * 3 + 1] + norm[ni2 * 3 + 1];
            const nz = norm[ni0 * 3 + 2] + norm[ni1 * 3 + 2] + norm[ni2 * 3 + 2];
            const nLen = Math.hypot(nx, ny, nz);
            if (nLen > 1e-6) {
              const dot = (cx * nx + cy * ny + cz * nz) / (crossLen * nLen);
              if (dot < -0.1) {
                meshNormalDisagreeTris += 1;
              }
            }
          }
        }
      }

      // Edge non-manifold tracking (quantized coordinates)
      if (edgeCounts && edgeBudgetRemaining > 0) {
        edgeBudgetRemaining -= 1;
        const k0 = `${Math.round(x0 * 1e4)}_${Math.round(y0 * 1e4)}_${Math.round(z0 * 1e4)}`;
        const k1 = `${Math.round(x1 * 1e4)}_${Math.round(y1 * 1e4)}_${Math.round(z1 * 1e4)}`;
        const k2 = `${Math.round(x2 * 1e4)}_${Math.round(y2 * 1e4)}_${Math.round(z2 * 1e4)}`;
        const pairs = [
          [k0, k1],
          [k1, k2],
          [k2, k0],
        ];
        for (let p = 0; p < 3; p += 1) {
          const a = pairs[p][0];
          const b = pairs[p][1];
          if (a === b) continue;
          const ek = a < b ? `${a}|${b}` : `${b}|${a}`;
          edgeCounts.set(ek, (edgeCounts.get(ek) || 0) + 1);
        }
      }
    }

    let isClosedManifold = meshInspectEdgesComplete && edgeCounts && edgeCounts.size > 0;
    if (edgeCounts) {
      for (const cnt of edgeCounts.values()) {
        if (cnt > 2) {
          nonManifoldEdges += 1;
          isClosedManifold = false;
        } else if (cnt !== 2) {
          isClosedManifold = false;
        }
      }
    }

    totalValidAreaTris += meshValidAreaTris;
    if (meshNormalDisagreeTris > 0) {
      invertedNormalTris += meshNormalDisagreeTris;
    } else if (isClosedManifold && meshValidAreaTris >= 4 && meshSignedVolume6 < -1e-6) {
      // Closed watertight mesh whose winding faces strictly inward
      invertedNormalTris += meshValidAreaTris;
    }

    if (usedVerts) {
      for (let v = 0; v < vCount; v += 1) {
        if (usedVerts[v] === 0) looseVerticesCount += 1;
      }
    }
  }

  // Geometry facts
  facts.nan_or_inf_vertices = nanOrInfVertices + (scene.extraNanOrInfVertices || 0);
  facts.non_manifold_edges = nonManifoldEdges;
  facts.zero_area_faces = zeroAreaFaces;
  facts.degenerate_triangles = degenerateTriangles;
  facts.inverted_normals_ratio =
    totalValidAreaTris > 0 ? Number((invertedNormalTris / totalValidAreaTris).toFixed(4)) : 0;
  facts.duplicate_vertices_ratio =
    duplicateVertDenominator > 0
      ? Number((duplicateVertNumerator / duplicateVertDenominator).toFixed(4))
      : 0;
  facts.loose_vertices_count = looseVerticesCount + (scene.extraLooseVerticesCount || 0);
  facts.missing_vertex_normals = missingVertexNormals;

  // Scale & Transform facts
  const hasValidBox = Number.isFinite(minX) && Number.isFinite(maxX);
  const sizeX = hasValidBox ? maxX - minX : 0;
  const sizeY = hasValidBox ? maxY - minY : 0;
  const sizeZ = hasValidBox ? maxZ - minZ : 0;
  const maxExtent = Math.max(sizeX, sizeY, sizeZ, 0);
  const centerX = hasValidBox ? (minX + maxX) * 0.5 : 0;
  const centerZ = hasValidBox ? (minZ + maxZ) * 0.5 : 0;
  const bottomY = hasValidBox ? minY : 0;
  const pivotOffset = hasValidBox ? Math.hypot(centerX, bottomY, centerZ) : 0;

  facts.max_bbox_extent = Number(maxExtent.toFixed(4));
  facts.pivot_offset_from_origin = Number(pivotOffset.toFixed(4));
  facts.has_negative_scale = Boolean(scene.hasNegativeScale);
  facts.has_zero_scale_axis = Boolean(scene.hasZeroScaleAxis);
  facts.unit_scale_factor =
    typeof scene.unitScaleFactor === "number" && Number.isFinite(scene.unitScaleFactor)
      ? Number(scene.unitScaleFactor.toFixed(4))
      : 1.0;
  facts.source_unit_cm = Boolean(
    scene.sourceUnitCm !== undefined
      ? scene.sourceUnitCm
      : profileCode === "UE5_TO_BLENDER" && maxExtent > 50
  );
  facts.up_axis = scene.upAxis || facts.up_axis;
  facts.root_rotation_x_deg =
    typeof scene.rootRotationXDeg === "number" && Number.isFinite(scene.rootRotationXDeg)
      ? Math.abs(scene.rootRotationXDeg) < 0.05
        ? 0
        : Number(scene.rootRotationXDeg.toFixed(2))
      : 0;
  facts.root_rotation_x_applied =
    scene.rootRotationXApplied !== undefined
      ? Boolean(scene.rootRotationXApplied)
      : Math.abs(facts.root_rotation_x_deg) < 0.5;
  facts.unapplied_scale_nodes = scene.unappliedScaleNodes || 0;
  facts.unapplied_rotation_nodes = scene.unappliedRotationNodes || 0;
  facts.handedness_flipped_warning = Boolean(
    scene.handednessFlippedWarning || scene.hasNegativeScale
  );

  // UV facts
  facts.uv_channel_count = maxUvChannels;
  const uv0Eval = computeUvMetrics(uv0Tris, fastMode);
  const uv2Eval = computeUvMetrics(uv2Tris, fastMode);
  facts.uv0_has_nan_or_inf = uv0Eval.hasNanOrInf;
  facts.uv0_out_of_bounds_ratio = uv0Eval.oobRatio;
  facts.uv0_overlap_ratio = uv0Eval.overlapRatio;
  facts.uv2_out_of_bounds_ratio = uv2Eval.oobRatio;
  facts.uv2_overlap_ratio = uv2Eval.overlapRatio;

  // Material & Texture facts
  facts.material_count = scene.materialCount || 0;
  facts.unused_material_slots = scene.unusedMaterialSlots || 0;
  facts.non_power_of_two_textures = scene.nonPowerOfTwoTextures || 0;
  facts.max_texture_resolution = scene.maxTextureResolution || 0;
  facts.has_normal_map = Boolean(scene.hasNormalMap);
  facts.detected_normal_convention = detectNormalConventionFromNames(
    scene.textureAndMaterialNames || [],
    profileCode,
    facts.has_normal_map
  );
  facts.external_missing_textures = scene.externalMissingTextures || 0;
  facts.has_mtl_reference = Boolean(scene.hasMtlReference);

  // Rigging & Skinning facts
  const isRigged = Boolean(scene.isRigged);
  facts.is_rigged = isRigged;
  facts.is_static_mesh = !isRigged;
  facts.unnormalized_skin_weights = isRigged ? scene.unnormalizedSkinWeights || 0 : 0;
  facts.unweighted_vertices = isRigged ? scene.unweightedVertices || 0 : 0;
  facts.max_bone_influences_per_vertex = isRigged ? scene.maxBoneInfluencesPerVertex || 0 : 0;
  facts.has_armature_root_bone = isRigged ? Boolean(scene.hasArmatureRootBone) : false;
  facts.leaf_end_bones_count = isRigged ? scene.leafEndBonesCount || 0 : 0;
  facts.duplicate_bone_names = isRigged ? scene.duplicateBoneNames || 0 : 0;
  facts.has_non_uniform_bone_scale = isRigged ? Boolean(scene.hasNonUniformBoneScale) : false;
  facts.disconnected_ue5_mannequin_bones = isRigged
    ? Boolean(scene.disconnectedUe5MannequinBones)
    : false;

  return facts;
}

/* -------------------------------------------------------------------------- */
/*  1. GLB / GLTF 2.0 Pure Binary & JSON Parser                               */
/* -------------------------------------------------------------------------- */

const GLTF_TYPE_COMPONENTS = {
  SCALAR: 1,
  VEC2: 2,
  VEC3: 3,
  VEC4: 4,
  MAT2: 4,
  MAT3: 9,
  MAT4: 16,
};

const GLTF_COMPONENT_BYTES = {
  5120: 1, // BYTE
  5121: 1, // UNSIGNED_BYTE
  5122: 2, // SHORT
  5123: 2, // UNSIGNED_SHORT
  5125: 4, // UNSIGNED_INT
  5126: 4, // FLOAT
};

function readGltfAccessor(gltf, buffers, accessorIndex) {
  if (accessorIndex === undefined || accessorIndex === null) return null;
  const acc = gltf.accessors?.[accessorIndex];
  if (!acc) return null;
  const numComp = GLTF_TYPE_COMPONENTS[acc.type];
  const compBytes = GLTF_COMPONENT_BYTES[acc.componentType];
  if (!numComp || !compBytes) return null;

  const count = acc.count || 0;
  const out = new Float32Array(count * numComp);
  if (acc.bufferView === undefined || acc.bufferView === null) {
    // glTF spec: accessor without bufferView is zero-initialized
    return out;
  }

  const bv = gltf.bufferViews?.[acc.bufferView];
  if (!bv) return null;
  const bin = buffers[bv.buffer || 0];
  if (!bin) return null;

  const baseOffset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const stride = bv.byteStride || numComp * compBytes;
  const view = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  const normalized = Boolean(acc.normalized);

  for (let i = 0; i < count; i += 1) {
    const elemOff = baseOffset + i * stride;
    if (elemOff + numComp * compBytes > bin.byteLength) break;
    for (let c = 0; c < numComp; c += 1) {
      const off = elemOff + c * compBytes;
      let val = 0;
      switch (acc.componentType) {
        case 5126:
          val = view.getFloat32(off, true);
          break;
        case 5125:
          val = view.getUint32(off, true);
          break;
        case 5123:
          val = view.getUint16(off, true);
          if (normalized) val /= 65535;
          break;
        case 5122:
          val = view.getInt16(off, true);
          if (normalized) val = Math.max(val / 32767, -1);
          break;
        case 5121:
          val = view.getUint8(off);
          if (normalized) val /= 255;
          break;
        case 5120:
          val = view.getInt8(off);
          if (normalized) val = Math.max(val / 127, -1);
          break;
        default:
          val = 0;
      }
      out[i * numComp + c] = val;
    }
  }

  return out;
}

function parseGltfOrGlb(uint8, fileFormat, fileSizeMb, profileCode) {
  let gltf = null;
  let glbBinChunk = null;

  const view = new DataView(uint8.buffer, uint8.byteOffset, uint8.byteLength);
  const isGlbMagic = uint8.length >= 12 && view.getUint32(0, true) === 0x46546c67;

  if (isGlbMagic) {
    const version = view.getUint32(4, true);
    if (version !== 2) {
      throw new Error(`Versi GLB tidak didukung (v${version}). Harap gunakan glTF 2.0 (.glb).`);
    }
    let offset = 12;
    while (offset + 8 <= uint8.length) {
      const chunkLen = view.getUint32(offset, true);
      const chunkType = view.getUint32(offset + 4, true);
      offset += 8;
      if (offset + chunkLen > uint8.length) break;
      if (chunkType === 0x4e4f534a) {
        const jsonText = new TextDecoder("utf-8").decode(uint8.subarray(offset, offset + chunkLen));
        gltf = JSON.parse(jsonText);
      } else if (chunkType === 0x004e4942) {
        glbBinChunk = uint8.subarray(offset, offset + chunkLen);
      }
      offset += chunkLen;
    }
  } else {
    if (fileFormat === "GLB") {
      throw new Error(
        "Header biner GLB tidak valid (magic 'glTF' tidak ditemukan). Pastikan berkas bukan file teks/korup."
      );
    }
    const text = new TextDecoder("utf-8").decode(uint8).trim();
    if (!text.startsWith("{")) {
      throw new Error("Berkas bukan struktur JSON glTF 2.0 yang valid.");
    }
    gltf = JSON.parse(text);
  }

  if (!gltf || typeof gltf !== "object" || !gltf.asset) {
    throw new Error("Struktur glTF tidak memuat objek 'asset' yang valid.");
  }

  // Resolve buffers
  const buffers = [];
  let missingExternalBuffers = 0;
  const gltfBuffers = gltf.buffers || [];
  for (let i = 0; i < gltfBuffers.length; i += 1) {
    const bDef = gltfBuffers[i];
    if (!bDef.uri && i === 0 && glbBinChunk) {
      buffers.push(glbBinChunk);
    } else if (typeof bDef.uri === "string" && bDef.uri.startsWith("data:")) {
      buffers.push(decodeDataUri(bDef.uri));
    } else if (typeof bDef.uri === "string") {
      buffers.push(null);
      missingExternalBuffers += 1;
    } else {
      buffers.push(null);
    }
  }

  if (missingExternalBuffers > 0 && gltfBuffers.length === missingExternalBuffers && (gltf.meshes?.length || 0) > 0) {
    throw new Error(
      "Berkas .gltf merujuk berkas biner .bin eksternal yang tidak ikut terunggah. Kemas aset ke .glb atau embedded .gltf."
    );
  }

  // Build parent map & bone set from skins
  const nodes = gltf.nodes || [];
  const skins = gltf.skins || [];
  const parentOf = new Int32Array(nodes.length).fill(-1);
  for (let i = 0; i < nodes.length; i += 1) {
    const children = nodes[i].children || [];
    for (const c of children) {
      if (c >= 0 && c < nodes.length) parentOf[c] = i;
    }
  }

  const jointSet = new Set();
  for (const sk of skins) {
    for (const j of sk.joints || []) jointSet.add(j);
    if (sk.skeleton !== undefined && sk.skeleton !== null) jointSet.add(sk.skeleton);
  }

  const scene = {
    meshes: [],
    ngonCount: 0,
    looseEdgesCount: 0,
    hasLodChain: false,
    hasNegativeScale: false,
    hasZeroScaleAxis: false,
    unitScaleFactor: 1.0,
    sourceUnitCm: undefined,
    upAxis: "+Y", // ISO/IEC 12113:2022 glTF 2.0 standard
    rootRotationXDeg: 0,
    rootRotationXApplied: true,
    unappliedScaleNodes: 0,
    unappliedRotationNodes: 0,
    handednessFlippedWarning: false,
    materialCount: (gltf.materials || []).length,
    unusedMaterialSlots: 0,
    nonPowerOfTwoTextures: 0,
    maxTextureResolution: 0,
    hasNormalMap: false,
    textureAndMaterialNames: [],
    externalMissingTextures: 0,
    hasMtlReference: false,
    isRigged: skins.length > 0,
    unnormalizedSkinWeights: 0,
    unweightedVertices: 0,
    maxBoneInfluencesPerVertex: 0,
    hasArmatureRootBone: false,
    leafEndBonesCount: 0,
    duplicateBoneNames: 0,
    hasNonUniformBoneScale: false,
    disconnectedUe5MannequinBones: false,
  };

  // Traverse nodes for transforms, LOD names, bones, and mesh instances
  const worldMatrices = new Array(nodes.length);
  const visited = new Uint8Array(nodes.length);

  const getLocalMatrix = (node) => {
    if (Array.isArray(node.matrix) && node.matrix.length === 16) {
      return node.matrix.slice();
    }
    const t = node.translation || [0, 0, 0];
    const r = node.rotation || [0, 0, 0, 1];
    const s = node.scale || [1, 1, 1];
    return mat4FromTRS(t, r, s);
  };

  const inspectNodeTransform = (nodeIdx, isRoot) => {
    const node = nodes[nodeIdx];
    if (!node) return;
    if (hasLodPattern(node.name)) scene.hasLodChain = true;

    const isJoint = jointSet.has(nodeIdx);
    let sx = 1;
    let sy = 1;
    let sz = 1;
    let rotXDeg = 0;
    let hasNonIdentityRot = false;

    if (Array.isArray(node.matrix) && node.matrix.length === 16) {
      const sc = extractMat4Scale(node.matrix);
      sx = sc[0];
      sy = sc[1];
      sz = sc[2];
      const det = mat3Determinant(node.matrix);
      if (det < 0) scene.hasNegativeScale = true;
      // Check off-diagonal rotation terms
      if (
        Math.abs(node.matrix[1]) > 1e-3 ||
        Math.abs(node.matrix[2]) > 1e-3 ||
        Math.abs(node.matrix[4]) > 1e-3 ||
        Math.abs(node.matrix[6]) > 1e-3 ||
        Math.abs(node.matrix[8]) > 1e-3 ||
        Math.abs(node.matrix[9]) > 1e-3
      ) {
        hasNonIdentityRot = true;
        rotXDeg = (Math.atan2(node.matrix[6], node.matrix[10]) * 180) / Math.PI;
      }
    } else {
      const s = node.scale || [1, 1, 1];
      sx = s[0];
      sy = s[1];
      sz = s[2];
      if (sx < 0 || sy < 0 || sz < 0) scene.hasNegativeScale = true;
      if (node.rotation && node.rotation.length === 4) {
        const [qx, qy, qz, qw] = node.rotation;
        const angle = 2 * Math.acos(Math.min(1, Math.max(-1, Math.abs(qw))));
        if (angle > 0.002 || Math.hypot(qx, qy, qz) > 0.001) {
          hasNonIdentityRot = true;
          rotXDeg = eulerXDegFromQuat(node.rotation);
        }
      }
    }

    if (Math.abs(sx) < 1e-6 || Math.abs(sy) < 1e-6 || Math.abs(sz) < 1e-6) {
      scene.hasZeroScaleAxis = true;
    }

    if (isJoint) {
      if (
        Math.abs(Math.abs(sx) - Math.abs(sy)) > 0.005 ||
        Math.abs(Math.abs(sy) - Math.abs(sz)) > 0.005 ||
        Math.abs(Math.abs(sx) - Math.abs(sz)) > 0.005
      ) {
        scene.hasNonUniformBoneScale = true;
      }
    } else {
      if (
        Math.abs(sx - 1) > 1e-3 ||
        Math.abs(sy - 1) > 1e-3 ||
        Math.abs(sz - 1) > 1e-3
      ) {
        scene.unappliedScaleNodes += 1;
      }
      if (hasNonIdentityRot) {
        scene.unappliedRotationNodes += 1;
      }
      if (isRoot && Math.abs(rotXDeg) >= 0.5 && Math.abs(scene.rootRotationXDeg) < 0.5) {
        scene.rootRotationXDeg = rotXDeg;
        scene.rootRotationXApplied = false;
      }
    }
  };

  const traverseNode = (nodeIdx, parentMat, isRoot) => {
    if (nodeIdx < 0 || nodeIdx >= nodes.length || visited[nodeIdx]) return;
    visited[nodeIdx] = 1;
    const node = nodes[nodeIdx];
    const localMat = getLocalMatrix(node);
    const worldMat = mat4Multiply(parentMat, localMat);
    worldMatrices[nodeIdx] = worldMat;
    inspectNodeTransform(nodeIdx, isRoot);
    for (const c of node.children || []) {
      traverseNode(c, worldMat, false);
    }
  };

  const defaultSceneIdx = gltf.scene ?? 0;
  const rootNodes = gltf.scenes?.[defaultSceneIdx]?.nodes || [];
  if (rootNodes.length > 0) {
    for (const rIdx of rootNodes) traverseNode(rIdx, mat4Identity(), true);
  }
  for (let i = 0; i < nodes.length; i += 1) {
    if (!visited[i] && parentOf[i] === -1) {
      traverseNode(i, mat4Identity(), true);
    }
  }

  // Bone hierarchy diagnostics
  if (scene.isRigged) {
    const boneNameCounts = new Map();
    const boneList = [];
    for (const jIdx of jointSet) {
      const jNode = nodes[jIdx];
      if (!jNode) continue;
      const bName = jNode.name || `joint_${jIdx}`;
      const pIdx = parentOf[jIdx];
      const pName = pIdx >= 0 && jointSet.has(pIdx) ? nodes[pIdx]?.name || `joint_${pIdx}` : null;
      boneList.push({ name: bName, parentName: pName });
      if (/^Armature(\.\d+)?$/.test(bName)) scene.hasArmatureRootBone = true;
      if (/_end$/i.test(bName)) scene.leafEndBonesCount += 1;
      boneNameCounts.set(bName, (boneNameCounts.get(bName) || 0) + 1);
    }
    // Also check root container named 'Armature' holding skeleton
    for (let i = 0; i < nodes.length; i += 1) {
      const nName = nodes[i]?.name || "";
      if (/^Armature(\.\d+)?$/.test(nName)) {
        const hasJointChild = (nodes[i].children || []).some((c) => jointSet.has(c));
        if (hasJointChild || jointSet.has(i)) scene.hasArmatureRootBone = true;
      }
    }
    let dupBones = 0;
    for (const cnt of boneNameCounts.values()) {
      if (cnt > 1) dupBones += cnt - 1;
    }
    scene.duplicateBoneNames = dupBones;
    scene.disconnectedUe5MannequinBones = detectUe5MannequinDisconnected(boneList);
  }

  // Material & Texture diagnostics
  const usedMaterialIndices = new Set();
  const materials = gltf.materials || [];
  const textures = gltf.textures || [];
  const images = gltf.images || [];

  for (const mat of materials) {
    if (mat.name) scene.textureAndMaterialNames.push(mat.name);
    if (mat.normalTexture !== undefined && mat.normalTexture !== null) {
      scene.hasNormalMap = true;
      const tex = textures[mat.normalTexture.index];
      if (tex?.name) scene.textureAndMaterialNames.push(tex.name);
      const img = tex && tex.source !== undefined ? images[tex.source] : null;
      if (img?.name) scene.textureAndMaterialNames.push(img.name);
      if (img?.uri && !img.uri.startsWith("data:")) scene.textureAndMaterialNames.push(img.uri);
    }
  }

  for (const img of images) {
    if (img.name) scene.textureAndMaterialNames.push(img.name);
    let imgBytes = null;
    if (img.bufferView !== undefined && img.bufferView !== null) {
      const bv = gltf.bufferViews?.[img.bufferView];
      const bin = bv ? buffers[bv.buffer || 0] : null;
      if (bin) {
        const off = bv.byteOffset || 0;
        const len = bv.byteLength || 0;
        if (off + len <= bin.byteLength) {
          imgBytes = bin.subarray(off, off + len);
        }
      }
    } else if (typeof img.uri === "string") {
      if (img.uri.startsWith("data:")) {
        imgBytes = decodeDataUri(img.uri);
      } else {
        scene.externalMissingTextures += 1;
        scene.textureAndMaterialNames.push(img.uri);
        if (isNormalMapName(img.uri)) scene.hasNormalMap = true;
      }
    }

    if (imgBytes) {
      const dims = readImageDimensionsFromBytes(imgBytes);
      if (dims) {
        const maxSide = Math.max(dims.width, dims.height);
        if (maxSide > scene.maxTextureResolution) scene.maxTextureResolution = maxSide;
        if (!isPowerOfTwo(dims.width) || !isPowerOfTwo(dims.height)) {
          scene.nonPowerOfTwoTextures += 1;
        }
      }
    }
  }

  // Extract meshes & primitives (instantiated via nodes, or standalone if scene has no nodes)
  const gltfMeshes = gltf.meshes || [];
  const meshNodes = [];
  for (let i = 0; i < nodes.length; i += 1) {
    if (nodes[i].mesh !== undefined && nodes[i].mesh !== null) {
      meshNodes.push({
        meshIdx: nodes[i].mesh,
        worldMatrix: worldMatrices[i] || mat4Identity(),
        isSkinned: nodes[i].skin !== undefined && nodes[i].skin !== null,
      });
    }
  }
  if (meshNodes.length === 0 && gltfMeshes.length > 0) {
    for (let i = 0; i < gltfMeshes.length; i += 1) {
      meshNodes.push({ meshIdx: i, worldMatrix: mat4Identity(), isSkinned: false });
    }
  }

  for (const inst of meshNodes) {
    const gMesh = gltfMeshes[inst.meshIdx];
    if (!gMesh) continue;
    if (hasLodPattern(gMesh.name)) scene.hasLodChain = true;

    for (const prim of gMesh.primitives || []) {
      if (prim.material !== undefined && prim.material !== null) {
        usedMaterialIndices.add(prim.material);
      }

      const mode = prim.mode === undefined ? 4 : prim.mode;
      if (mode === 1 || mode === 2 || mode === 3) {
        // LINES / LINE_LOOP / LINE_STRIP
        const idxArr = prim.indices !== undefined ? readGltfAccessor(gltf, buffers, prim.indices) : null;
        const posArr = readGltfAccessor(gltf, buffers, prim.attributes?.POSITION);
        const count = idxArr ? idxArr.length : posArr ? Math.floor(posArr.length / 3) : 0;
        scene.looseEdgesCount += mode === 1 ? Math.floor(count / 2) : Math.max(0, count - 1);
        continue;
      }
      if (mode === 0) {
        // POINTS
        const posArr = readGltfAccessor(gltf, buffers, prim.attributes?.POSITION);
        scene.extraLooseVerticesCount =
          (scene.extraLooseVerticesCount || 0) + (posArr ? Math.floor(posArr.length / 3) : 0);
        continue;
      }

      const positions = readGltfAccessor(gltf, buffers, prim.attributes?.POSITION);
      if (!positions || positions.length === 0) continue;

      const normals = readGltfAccessor(gltf, buffers, prim.attributes?.NORMAL);
      const uv0 = readGltfAccessor(gltf, buffers, prim.attributes?.TEXCOORD_0);
      const uv1 = readGltfAccessor(gltf, buffers, prim.attributes?.TEXCOORD_1);
      let extraUv = 0;
      for (let k = 2; k <= 7; k += 1) {
        if (prim.attributes?.[`TEXCOORD_${k}`] !== undefined) extraUv += 1;
      }

      let indices = null;
      const rawIdx = prim.indices !== undefined ? readGltfAccessor(gltf, buffers, prim.indices) : null;
      if (mode === 4) {
        indices = rawIdx ? Uint32Array.from(rawIdx) : null;
      } else if (mode === 5 || mode === 6) {
        // TRIANGLE_STRIP (5) or TRIANGLE_FAN (6) -> convert to triangle list
        const vTotal = rawIdx ? rawIdx.length : Math.floor(positions.length / 3);
        const triIdx = [];
        for (let i = 2; i < vTotal; i += 1) {
          const getV = (idx) => (rawIdx ? rawIdx[idx] : idx);
          if (mode === 6) {
            triIdx.push(getV(0), getV(i - 1), getV(i));
          } else if (i % 2 === 0) {
            triIdx.push(getV(i - 2), getV(i - 1), getV(i));
          } else {
            triIdx.push(getV(i - 1), getV(i - 2), getV(i));
          }
        }
        indices = Uint32Array.from(triIdx);
      }

      // Skinning weight diagnostics for this primitive
      const w0 = readGltfAccessor(gltf, buffers, prim.attributes?.WEIGHTS_0);
      const w1 = readGltfAccessor(gltf, buffers, prim.attributes?.WEIGHTS_1);
      const w2 = readGltfAccessor(gltf, buffers, prim.attributes?.WEIGHTS_2);
      if (inst.isSkinned || w0) {
        scene.isRigged = true;
        const vCount = Math.floor(positions.length / 3);
        if (!w0) {
          scene.unweightedVertices += vCount;
        } else {
          for (let v = 0; v < vCount; v += 1) {
            let sum = 0;
            let influences = 0;
            const sets = [w0, w1, w2];
            for (const ws of sets) {
              if (!ws || v * 4 + 3 >= ws.length) continue;
              for (let c = 0; c < 4; c += 1) {
                const wVal = ws[v * 4 + c];
                if (Number.isFinite(wVal) && wVal > 1e-5) {
                  sum += wVal;
                  influences += 1;
                }
              }
            }
            if (influences > scene.maxBoneInfluencesPerVertex) {
              scene.maxBoneInfluencesPerVertex = influences;
            }
            if (sum <= 1e-6) {
              scene.unweightedVertices += 1;
            } else if (Math.abs(sum - 1.0) > 0.01) {
              scene.unnormalizedSkinWeights += 1;
            }
          }
        }
      }

      scene.meshes.push({
        positions,
        normals,
        indices,
        uv0,
        uv1,
        extraUvChannels: extraUv,
        worldMatrix: inst.worldMatrix,
        checkLooseVertices: Boolean(indices),
      });
    }
  }

  scene.unusedMaterialSlots = Math.max(0, materials.length - usedMaterialIndices.size);
  return finalizeSceneFacts(scene, fileFormat, fileSizeMb, profileCode);
}

/* -------------------------------------------------------------------------- */
/*  2. FBX Pure Binary (v7100-7700) & ASCII Parser (DOM-Free)                 */
/* -------------------------------------------------------------------------- */

function parseFbxBinary(uint8) {
  const view = new DataView(uint8.buffer, uint8.byteOffset, uint8.byteLength);
  const version = view.getUint32(23, true);
  const is64 = version >= 7500;
  const headerSize = is64 ? 25 : 13;
  const decoder = new TextDecoder("utf-8");

  let offset = 27;

  const readUint = () => {
    if (is64) {
      const lo = view.getUint32(offset, true);
      const hi = view.getUint32(offset + 4, true);
      offset += 8;
      return hi * 4294967296 + lo;
    }
    const v = view.getUint32(offset, true);
    offset += 4;
    return v;
  };

  const readArrayProp = (typeCode) => {
    const arrLen = view.getUint32(offset, true);
    const encoding = view.getUint32(offset + 4, true);
    const compLen = view.getUint32(offset + 8, true);
    offset += 12;

    if (offset + compLen > uint8.length) {
      throw new Error("Array properti FBX binary terpotong.");
    }
    const rawSlice = uint8.subarray(offset, offset + compLen);
    offset += compLen;

    const elemBytes =
      typeCode === "d" || typeCode === "l"
        ? 8
        : typeCode === "f" || typeCode === "i"
          ? 4
          : 1;
    const decodedBytes =
      encoding === 1 ? inflateZlib(rawSlice, arrLen * elemBytes) : rawSlice;
    const dv = new DataView(
      decodedBytes.buffer,
      decodedBytes.byteOffset,
      decodedBytes.byteLength
    );

    if (typeCode === "d") {
      const out = new Float64Array(arrLen);
      for (let i = 0; i < arrLen && i * 8 + 8 <= decodedBytes.byteLength; i += 1) {
        out[i] = dv.getFloat64(i * 8, true);
      }
      return out;
    }
    if (typeCode === "f") {
      const out = new Float32Array(arrLen);
      for (let i = 0; i < arrLen && i * 4 + 4 <= decodedBytes.byteLength; i += 1) {
        out[i] = dv.getFloat32(i * 4, true);
      }
      return out;
    }
    if (typeCode === "i") {
      const out = new Int32Array(arrLen);
      for (let i = 0; i < arrLen && i * 4 + 4 <= decodedBytes.byteLength; i += 1) {
        out[i] = dv.getInt32(i * 4, true);
      }
      return out;
    }
    if (typeCode === "l") {
      const out = new Array(arrLen);
      for (let i = 0; i < arrLen && i * 8 + 8 <= decodedBytes.byteLength; i += 1) {
        const lo = dv.getUint32(i * 8, true);
        const hi = dv.getInt32(i * 8 + 4, true);
        out[i] = hi * 4294967296 + lo;
      }
      return out;
    }
    return decodedBytes;
  };

  const readProperty = () => {
    const code = String.fromCharCode(uint8[offset]);
    offset += 1;
    switch (code) {
      case "Y": {
        const v = view.getInt16(offset, true);
        offset += 2;
        return v;
      }
      case "C": {
        const v = uint8[offset] !== 0;
        offset += 1;
        return v;
      }
      case "I": {
        const v = view.getInt32(offset, true);
        offset += 4;
        return v;
      }
      case "F": {
        const v = view.getFloat32(offset, true);
        offset += 4;
        return v;
      }
      case "D": {
        const v = view.getFloat64(offset, true);
        offset += 8;
        return v;
      }
      case "L": {
        const lo = view.getUint32(offset, true);
        const hi = view.getInt32(offset + 4, true);
        offset += 8;
        return hi * 4294967296 + lo;
      }
      case "S": {
        const len = view.getUint32(offset, true);
        offset += 4;
        const s = decoder.decode(uint8.subarray(offset, offset + len));
        offset += len;
        return s;
      }
      case "R": {
        const len = view.getUint32(offset, true);
        offset += 4;
        const bytes = uint8.subarray(offset, offset + len);
        offset += len;
        return bytes;
      }
      case "f":
      case "d":
      case "l":
      case "i":
      case "b":
        return readArrayProp(code);
      default:
        throw new Error(`Tipe properti FBX tidak dikenal: '${code}'`);
    }
  };

  const readNode = () => {
    if (offset + headerSize > uint8.length) return null;
    const endOffset = readUint();
    const numProps = readUint();
    readUint(); // propListLen
    const nameLen = uint8[offset];
    offset += 1;

    if (endOffset === 0 && numProps === 0 && nameLen === 0) {
      return null; // Null sentinel record
    }

    const name = decoder.decode(uint8.subarray(offset, offset + nameLen));
    offset += nameLen;

    const props = [];
    for (let i = 0; i < numProps; i += 1) {
      props.push(readProperty());
    }

    const children = [];
    if (endOffset > offset) {
      while (offset + headerSize <= endOffset) {
        const child = readNode();
        if (!child) break;
        children.push(child);
      }
      offset = Math.min(endOffset, uint8.length);
    }

    return { name, props, children };
  };

  const rootNodes = [];
  while (offset + headerSize <= uint8.length) {
    const node = readNode();
    if (!node) break;
    rootNodes.push(node);
  }
  return rootNodes;
}

function parseFbxAscii(text) {
  const lines = text.split(/\r?\n/);
  const root = { name: "ROOT", props: [], children: [] };
  const stack = [root];
  let i = 0;

  const parseValueList = (raw) => {
    const res = [];
    let cur = "";
    let inStr = false;
    for (let c = 0; c < raw.length; c += 1) {
      const ch = raw[c];
      if (ch === '"') {
        inStr = !inStr;
        cur += ch;
      } else if (ch === "," && !inStr) {
        res.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    if (cur.trim().length > 0) res.push(cur.trim());
    return res.map((tok) => {
      if (tok.startsWith('"') && tok.endsWith('"')) return tok.slice(1, -1);
      if (tok === "T") return true;
      if (tok === "F") return false;
      const num = Number(tok);
      return Number.isFinite(num) && tok !== "" ? num : tok;
    });
  };

  while (i < lines.length) {
    const line = lines[i].trim();
    i += 1;
    if (!line || line.startsWith(";")) continue;

    if (line === "}") {
      if (stack.length > 1) stack.pop();
      continue;
    }

    const colonIdx = line.indexOf(":");
    if (colonIdx < 0) continue;

    const nodeName = line.slice(0, colonIdx).trim();
    let rest = line.slice(colonIdx + 1).trim();

    // Handle multi-line numeric array blocks like `a: 1,2,3,...`
    if (nodeName === "a") {
      let acc = rest;
      while (acc.endsWith(",") && i < lines.length) {
        acc += lines[i].trim();
        i += 1;
      }
      const nums = acc
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => !Number.isNaN(n));
      stack[stack.length - 1].children.push({ name: "a", props: [nums], children: [] });
      continue;
    }

    const opensBlock = rest.endsWith("{");
    if (opensBlock) rest = rest.slice(0, -1).trim();
    const closesSameLine = !opensBlock && rest.endsWith("}");
    if (closesSameLine) rest = rest.slice(0, -1).trim();

    // Handle array header `Vertices: *24 {`
    let props = [];
    if (rest.startsWith("*")) {
      props = [rest];
    } else if (rest.length > 0) {
      props = parseValueList(rest);
    }

    const node = { name: nodeName, props, children: [] };
    stack[stack.length - 1].children.push(node);
    if (opensBlock) {
      stack.push(node);
    }
  }

  return root.children;
}

function getFbxArrayValues(node) {
  if (!node) return null;
  if (node.props.length > 0 && (ArrayBuffer.isView(node.props[0]) || Array.isArray(node.props[0]))) {
    return node.props[0];
  }
  const aChild = node.children.find((c) => c.name === "a");
  if (aChild && aChild.props.length > 0) return aChild.props[0];
  return null;
}

function cleanFbxObjectName(raw) {
  if (typeof raw !== "string") return "";
  // FBX binary separates name and class with \x00\x01; ASCII uses "::"
  const nulIdx = raw.indexOf("\u0000");
  if (nulIdx >= 0) return raw.slice(0, nulIdx);
  const sepIdx = raw.indexOf("::");
  if (sepIdx >= 0) return raw.slice(sepIdx + 2);
  return raw;
}

function parseFbx(uint8, fileFormat, fileSizeMb, profileCode) {
  const headerCheck = new TextDecoder("ascii").decode(uint8.subarray(0, Math.min(21, uint8.length)));
  const isBinary = headerCheck.startsWith("Kaydara FBX Binary");

  let topNodes;
  if (isBinary) {
    topNodes = parseFbxBinary(uint8);
  } else {
    const text = new TextDecoder("utf-8").decode(uint8);
    if (!text.includes("FBXHeaderExtension") && !text.includes("Objects:")) {
      throw new Error("Berkas tidak memuat header FBX Binary maupun struktur FBX ASCII yang valid.");
    }
    topNodes = parseFbxAscii(text);
  }

  const scene = {
    meshes: [],
    ngonCount: 0,
    looseEdgesCount: 0,
    hasLodChain: false,
    hasNegativeScale: false,
    hasZeroScaleAxis: false,
    unitScaleFactor: 1.0,
    sourceUnitCm: undefined,
    upAxis: profileCode === "UNITY_TO_BLENDER" ? "+Y" : "+Z",
    rootRotationXDeg: 0,
    rootRotationXApplied: true,
    unappliedScaleNodes: 0,
    unappliedRotationNodes: 0,
    handednessFlippedWarning: false,
    materialCount: 0,
    unusedMaterialSlots: 0,
    nonPowerOfTwoTextures: 0,
    maxTextureResolution: 0,
    hasNormalMap: false,
    textureAndMaterialNames: [],
    externalMissingTextures: 0,
    hasMtlReference: false,
    isRigged: false,
    unnormalizedSkinWeights: 0,
    unweightedVertices: 0,
    maxBoneInfluencesPerVertex: 0,
    hasArmatureRootBone: false,
    leafEndBonesCount: 0,
    duplicateBoneNames: 0,
    hasNonUniformBoneScale: false,
    disconnectedUe5MannequinBones: false,
  };

  // 1. Parse GlobalSettings
  const globalSettings = topNodes.find((n) => n.name === "GlobalSettings");
  let coordAxis = null;
  let coordAxisSign = 1;
  let upAxisIdx = null;
  let hasExplicitUnitScale = false;

  if (globalSettings) {
    const props70 = globalSettings.children.find(
      (c) => c.name === "Properties70" || c.name === "Properties60"
    );
    for (const p of props70?.children || []) {
      if (p.name !== "P" && p.name !== "Property") continue;
      const key = p.props[0];
      const val = p.props[4];
      if (key === "UnitScaleFactor" && typeof val === "number") {
        scene.unitScaleFactor = val;
        hasExplicitUnitScale = true;
      } else if (key === "UpAxis" && typeof val === "number") {
        upAxisIdx = val;
        scene.upAxis = val === 2 ? "+Z" : "+Y";
      } else if (key === "CoordAxis" && typeof val === "number") {
        coordAxis = val;
      } else if (key === "CoordAxisSign" && typeof val === "number") {
        coordAxisSign = val;
      }
    }
  }

  if (hasExplicitUnitScale && scene.unitScaleFactor === 1.0 && profileCode === "UE5_TO_BLENDER") {
    scene.sourceUnitCm = true;
  }
  if (coordAxisSign < 0 || (profileCode === "UNITY_TO_BLENDER" && upAxisIdx === 1 && coordAxis === 0)) {
    scene.handednessFlippedWarning = true;
  }

  // 2. Parse Objects & Connections
  const objectsNode = topNodes.find((n) => n.name === "Objects");
  const connectionsNode = topNodes.find((n) => n.name === "Connections");

  const geometries = new Map();
  const models = new Map();
  const materials = new Map();
  const textures = new Map();
  const videos = new Map();
  const skins = new Map();
  const clusters = new Map();

  for (const obj of objectsNode?.children || []) {
    const id = obj.props[0];
    const objName = cleanFbxObjectName(obj.props[1] || "");
    const objSubType = String(obj.props[2] || "");

    if (hasLodPattern(objName)) scene.hasLodChain = true;

    if (obj.name === "Geometry") {
      geometries.set(id, { id, name: objName, node: obj });
    } else if (obj.name === "Model") {
      const props70 = obj.children.find(
        (c) => c.name === "Properties70" || c.name === "Properties60"
      );
      let lclT = [0, 0, 0];
      let lclR = [0, 0, 0];
      let lclS = [1, 1, 1];
      for (const p of props70?.children || []) {
        if (p.name !== "P" && p.name !== "Property") continue;
        const pName = p.props[0];
        if (pName === "Lcl Translation" && p.props.length >= 7) {
          lclT = [Number(p.props[4]) || 0, Number(p.props[5]) || 0, Number(p.props[6]) || 0];
        } else if (pName === "Lcl Rotation" && p.props.length >= 7) {
          lclR = [Number(p.props[4]) || 0, Number(p.props[5]) || 0, Number(p.props[6]) || 0];
        } else if (pName === "Lcl Scaling" && p.props.length >= 7) {
          lclS = [Number(p.props[4]) || 0, Number(p.props[5]) || 0, Number(p.props[6]) || 0];
        }
      }
      models.set(id, {
        id,
        name: objName,
        subType: objSubType,
        t: lclT,
        r: lclR,
        s: lclS,
        parentId: null,
      });
    } else if (obj.name === "Material") {
      materials.set(id, { id, name: objName, node: obj });
      scene.textureAndMaterialNames.push(objName);
    } else if (obj.name === "Texture") {
      const fileNameNode = obj.children.find((c) => c.name === "FileName");
      const relFileNode = obj.children.find((c) => c.name === "RelativeFilename");
      const texFile = String(relFileNode?.props[0] || fileNameNode?.props[0] || objName || "");
      textures.set(id, { id, name: objName, fileName: texFile, hasEmbeddedVideo: false });
      scene.textureAndMaterialNames.push(objName, texFile);
      if (isNormalMapName(objName) || isNormalMapName(texFile)) scene.hasNormalMap = true;
    } else if (obj.name === "Video") {
      const contentNode = obj.children.find((c) => c.name === "Content");
      const rawContent = contentNode?.props[0];
      const hasBytes = rawContent instanceof Uint8Array && rawContent.length > 0;
      videos.set(id, { id, name: objName, bytes: hasBytes ? rawContent : null });
      if (hasBytes) {
        const dims = readImageDimensionsFromBytes(rawContent);
        if (dims) {
          const maxSide = Math.max(dims.width, dims.height);
          if (maxSide > scene.maxTextureResolution) scene.maxTextureResolution = maxSide;
          if (!isPowerOfTwo(dims.width) || !isPowerOfTwo(dims.height)) {
            scene.nonPowerOfTwoTextures += 1;
          }
        }
      }
    } else if (obj.name === "Deformer") {
      if (objSubType === "Skin") {
        skins.set(id, { id, name: objName, clusterIds: [] });
        scene.isRigged = true;
      } else if (objSubType === "Cluster") {
        const idxArr = getFbxArrayValues(obj.children.find((c) => c.name === "Indexes"));
        const wArr = getFbxArrayValues(obj.children.find((c) => c.name === "Weights"));
        clusters.set(id, {
          id,
          name: objName,
          indexes: idxArr || [],
          weights: wArr || [],
        });
        scene.isRigged = true;
      }
    }
  }

  // Parse Connections (OO and OP)
  const geoToModel = new Map();
  const skinToGeo = new Map();
  const usedMaterials = new Set();

  for (const c of connectionsNode?.children || []) {
    if (c.name !== "C" && c.name !== "Connect") continue;
    const connType = c.props[0];
    const childId = c.props[1];
    const parentId = c.props[2];
    const propName = String(c.props[3] || "");

    if (models.has(childId) && models.has(parentId)) {
      models.get(childId).parentId = parentId;
    }
    if (geometries.has(childId) && models.has(parentId)) {
      geoToModel.set(childId, parentId);
    }
    if (materials.has(childId) && models.has(parentId)) {
      usedMaterials.add(childId);
    }
    if (videos.has(childId) && textures.has(parentId)) {
      if (videos.get(childId).bytes) {
        textures.get(parentId).hasEmbeddedVideo = true;
      }
    }
    if (textures.has(childId) && materials.has(parentId)) {
      if (connType === "OP" && /(NormalMap|Bump)/i.test(propName)) {
        scene.hasNormalMap = true;
      }
    }
    if (skins.has(childId) && geometries.has(parentId)) {
      skinToGeo.set(parentId, childId);
    }
    if (clusters.has(childId) && skins.has(parentId)) {
      skins.get(parentId).clusterIds.push(childId);
    }
  }

  // Check missing external textures (texture referencing filename without embedded video bytes)
  for (const tex of textures.values()) {
    if (!tex.hasEmbeddedVideo && tex.fileName) {
      scene.externalMissingTextures += 1;
    }
  }

  scene.materialCount = materials.size;
  scene.unusedMaterialSlots = Math.max(0, materials.size - usedMaterials.size);

  // Evaluate Model transforms & Rigging bone metrics
  const boneModels = [];
  const boneNameCounts = new Map();

  const computeWorldMatrix = (modelId, depth = 0) => {
    const m = models.get(modelId);
    if (!m || depth > 64) return mat4Identity();
    const local = mat4FromTRS(m.t, quatFromEulerXYZDeg(m.r[0], m.r[1], m.r[2]), m.s);
    if (m.parentId !== null && models.has(m.parentId)) {
      return mat4Multiply(computeWorldMatrix(m.parentId, depth + 1), local);
    }
    return local;
  };

  for (const m of models.values()) {
    const isBone = /LimbNode|Limb|Root/i.test(m.subType);
    const isArmatureNull = /^Armature(\.\d+)?$/.test(m.name);
    const [sx, sy, sz] = m.s;
    const [rx, ry, rz] = m.r;

    if (sx < 0 || sy < 0 || sz < 0) scene.hasNegativeScale = true;
    if (Math.abs(sx) < 1e-6 || Math.abs(sy) < 1e-6 || Math.abs(sz) < 1e-6) {
      scene.hasZeroScaleAxis = true;
    }

    if (isBone) {
      scene.isRigged = true;
      const pModel = m.parentId !== null ? models.get(m.parentId) : null;
      const pIsBone = pModel && /LimbNode|Limb|Root/i.test(pModel.subType);
      boneModels.push({ name: m.name, parentName: pIsBone ? pModel.name : null });
      if (/^Armature(\.\d+)?$/.test(m.name)) scene.hasArmatureRootBone = true;
      if (/_end$/i.test(m.name)) scene.leafEndBonesCount += 1;
      boneNameCounts.set(m.name, (boneNameCounts.get(m.name) || 0) + 1);

      if (
        Math.abs(Math.abs(sx) - Math.abs(sy)) > 0.005 ||
        Math.abs(Math.abs(sy) - Math.abs(sz)) > 0.005 ||
        Math.abs(Math.abs(sx) - Math.abs(sz)) > 0.005
      ) {
        scene.hasNonUniformBoneScale = true;
      }
    } else {
      if (isArmatureNull) scene.hasArmatureRootBone = true;
      if (
        Math.abs(sx - 1) > 1e-3 ||
        Math.abs(sy - 1) > 1e-3 ||
        Math.abs(sz - 1) > 1e-3
      ) {
        scene.unappliedScaleNodes += 1;
      }
      if (Math.abs(rx) > 0.1 || Math.abs(ry) > 0.1 || Math.abs(rz) > 0.1) {
        scene.unappliedRotationNodes += 1;
      }
      if (m.parentId === null && Math.abs(rx) >= 0.5 && Math.abs(scene.rootRotationXDeg) < 0.5) {
        scene.rootRotationXDeg = rx;
        scene.rootRotationXApplied = false;
      }
    }
  }

  if (scene.isRigged) {
    let dupBones = 0;
    for (const cnt of boneNameCounts.values()) {
      if (cnt > 1) dupBones += cnt - 1;
    }
    scene.duplicateBoneNames = dupBones;
    scene.disconnectedUe5MannequinBones = detectUe5MannequinDisconnected(boneModels);
  }

  // Extract Geometry meshes (with true pre-triangulation N-gon detection + multi-layer UV + skinning)
  for (const geo of geometries.values()) {
    const gNode = geo.node;
    const vertsRaw = getFbxArrayValues(gNode.children.find((c) => c.name === "Vertices"));
    const polyIdxRaw = getFbxArrayValues(
      gNode.children.find((c) => c.name === "PolygonVertexIndex")
    );
    if (!vertsRaw || vertsRaw.length < 3 || !polyIdxRaw || polyIdxRaw.length < 3) continue;

    const positions = Float32Array.from(vertsRaw);
    const vCount = Math.floor(positions.length / 3);

    // Triangulate polygons and record polygon-vertex mapping for ByPolygonVertex/ByPolygon UV/Normals
    const triIndices = [];
    const triPolyVertIndices = [];
    const triPolyIndices = [];
    let polyVerts = [];
    let polyCounter = 0;

    for (let k = 0; k < polyIdxRaw.length; k += 1) {
      const rawIdx = polyIdxRaw[k];
      const isEnd = rawIdx < 0;
      const actualIdx = isEnd ? ~rawIdx : rawIdx;
      polyVerts.push({ vIdx: actualIdx, pvIdx: k });

      if (isEnd) {
        if (polyVerts.length > 4) {
          scene.ngonCount += 1;
        }
        if (polyVerts.length >= 3) {
          for (let f = 1; f < polyVerts.length - 1; f += 1) {
            triIndices.push(polyVerts[0].vIdx, polyVerts[f].vIdx, polyVerts[f + 1].vIdx);
            triPolyVertIndices.push(
              polyVerts[0].pvIdx,
              polyVerts[f].pvIdx,
              polyVerts[f + 1].pvIdx
            );
            triPolyIndices.push(polyCounter, polyCounter, polyCounter);
          }
        }
        polyVerts = [];
        polyCounter += 1;
      }
    }

    // Parse Normals (LayerElementNormal)
    let normals = null;
    let normalIndices = null;
    const normLayer = gNode.children.find((c) => c.name === "LayerElementNormal");
    if (normLayer) {
      const normArr = getFbxArrayValues(normLayer.children.find((c) => c.name === "Normals"));
      const normIdxArr = getFbxArrayValues(
        normLayer.children.find((c) => c.name === "NormalsIndex")
      );
      const mapType = String(
        normLayer.children.find((c) => c.name === "MappingInformationType")?.props[0] || ""
      );
      if (normArr && normArr.length >= 3) {
        normals = Float32Array.from(normArr);
        if (mapType === "ByPolygonVertex") {
          normalIndices = normIdxArr
            ? triPolyVertIndices.map((pv) => (pv < normIdxArr.length ? normIdxArr[pv] : -1))
            : triPolyVertIndices;
        } else if (mapType === "ByPolygon") {
          normalIndices = normIdxArr
            ? triPolyIndices.map((pi) => (pi < normIdxArr.length ? normIdxArr[pi] : -1))
            : triPolyIndices;
        } else if (mapType === "ByVertice" || mapType === "ByControlPoint") {
          normalIndices = normIdxArr
            ? triIndices.map((vi) => (vi < normIdxArr.length ? normIdxArr[vi] : -1))
            : triIndices;
        }
      }
    }

    // Parse UV Layers (LayerElementUV: UV0, UV1, ...)
    const uvLayers = gNode.children.filter((c) => c.name === "LayerElementUV");
    const parseUvLayer = (layer) => {
      if (!layer) return { uv: null, indices: null };
      const uvArr = getFbxArrayValues(layer.children.find((c) => c.name === "UV"));
      if (!uvArr || uvArr.length < 2) return { uv: null, indices: null };
      const uvIdxArr = getFbxArrayValues(layer.children.find((c) => c.name === "UVIndex"));
      const mapType = String(
        layer.children.find((c) => c.name === "MappingInformationType")?.props[0] || ""
      );
      const uv = Float32Array.from(uvArr);
      let indices = triIndices;
      if (mapType === "ByPolygonVertex") {
        indices = uvIdxArr
          ? triPolyVertIndices.map((pv) => (pv < uvIdxArr.length ? uvIdxArr[pv] : -1))
          : triPolyVertIndices;
      } else if (uvIdxArr) {
        indices = triIndices.map((vi) => (vi < uvIdxArr.length ? uvIdxArr[vi] : -1));
      }
      return { uv, indices };
    };

    const uv0Layer = parseUvLayer(uvLayers[0]);
    const uv1Layer = parseUvLayer(uvLayers[1]);

    // Skinning weights per geometry if connected to a Skin deformer
    const skinId = skinToGeo.get(geo.id);
    if (skinId !== undefined && skins.has(skinId)) {
      const sk = skins.get(skinId);
      const weightSum = new Float32Array(vCount);
      const influenceCnt = new Uint16Array(vCount);

      for (const clId of sk.clusterIds) {
        const cl = clusters.get(clId);
        if (!cl) continue;
        const len = Math.min(cl.indexes.length, cl.weights.length);
        for (let k = 0; k < len; k += 1) {
          const vIdx = cl.indexes[k];
          const wVal = cl.weights[k];
          if (vIdx >= 0 && vIdx < vCount && Number.isFinite(wVal) && wVal > 1e-5) {
            weightSum[vIdx] += wVal;
            influenceCnt[vIdx] += 1;
          }
        }
      }

      for (let v = 0; v < vCount; v += 1) {
        if (influenceCnt[v] > scene.maxBoneInfluencesPerVertex) {
          scene.maxBoneInfluencesPerVertex = influenceCnt[v];
        }
        if (weightSum[v] <= 1e-6) {
          scene.unweightedVertices += 1;
        } else if (Math.abs(weightSum[v] - 1.0) > 0.01) {
          scene.unnormalizedSkinWeights += 1;
        }
      }
    }

    const modelId = geoToModel.get(geo.id);
    const worldMatrix = modelId !== undefined ? computeWorldMatrix(modelId) : mat4Identity();

    scene.meshes.push({
      positions,
      normals,
      normalIndices,
      indices: Uint32Array.from(triIndices),
      uv0: uv0Layer.uv,
      uv0Indices: uv0Layer.indices,
      uv1: uv1Layer.uv,
      uv1Indices: uv1Layer.indices,
      extraUvChannels: Math.max(0, uvLayers.length - 2),
      worldMatrix,
      checkLooseVertices: true,
    });
  }

  return finalizeSceneFacts(scene, fileFormat, fileSizeMb, profileCode);
}

/* -------------------------------------------------------------------------- */
/*  3. Wavefront OBJ Pure Text Streaming-Safe Parser                          */
/* -------------------------------------------------------------------------- */

function resolveObjIndex(rawStr, totalLen) {
  if (!rawStr) return -1;
  const idx = parseInt(rawStr, 10);
  if (Number.isNaN(idx) || idx === 0) return -1;
  return idx > 0 ? idx - 1 : totalLen + idx;
}

function parseObj(uint8, fileFormat, fileSizeMb, profileCode) {
  const text = new TextDecoder("utf-8").decode(uint8);

  const positions = [];
  const uvs = [];
  const normals = [];

  const submeshes = [];
  let currentSubmesh = {
    name: "default",
    indices: [],
    uvIndices: [],
    normalIndices: [],
    usedVerts: new Set(),
  };

  let ngonCount = 0;
  let looseEdgesCount = 0;
  let hasMtlReference = false;
  let hasLodChain = false;
  let isBlenderExport = false;

  const declaredMaterials = new Set();
  const usedMaterials = new Set();
  const materialNames = [];
  let activeMaterial = null;

  const flushSubmesh = () => {
    if (currentSubmesh.indices.length > 0) {
      submeshes.push(currentSubmesh);
    }
  };

  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) continue;
    if (line.startsWith("#")) {
      if (line.toLowerCase().includes("blender")) isBlenderExport = true;
      continue;
    }

    const parts = line.split(/\s+/);
    const cmd = parts[0];

    if (cmd === "v" && parts.length >= 4) {
      positions.push(Number(parts[1]), Number(parts[2]), Number(parts[3]));
    } else if (cmd === "vt" && parts.length >= 3) {
      uvs.push(Number(parts[1]), Number(parts[2]));
    } else if (cmd === "vn" && parts.length >= 4) {
      normals.push(Number(parts[1]), Number(parts[2]), Number(parts[3]));
    } else if ((cmd === "o" || cmd === "g") && parts.length >= 2) {
      const objName = parts.slice(1).join(" ");
      if (hasLodPattern(objName)) hasLodChain = true;
      if (currentSubmesh.indices.length > 0) {
        flushSubmesh();
        currentSubmesh = {
          name: objName,
          indices: [],
          uvIndices: [],
          normalIndices: [],
          usedVerts: new Set(),
        };
      } else {
        currentSubmesh.name = objName;
      }
    } else if (cmd === "mtllib" && parts.length >= 2) {
      hasMtlReference = true;
    } else if (cmd === "usemtl" && parts.length >= 2) {
      const mName = parts.slice(1).join(" ");
      activeMaterial = mName;
      declaredMaterials.add(mName);
      materialNames.push(mName);
    } else if (cmd === "l" && parts.length >= 3) {
      looseEdgesCount += parts.length - 2;
    } else if (cmd === "f" && parts.length >= 4) {
      const vTotal = Math.floor(positions.length / 3);
      const vtTotal = Math.floor(uvs.length / 2);
      const vnTotal = Math.floor(normals.length / 3);

      const faceVerts = [];
      for (let k = 1; k < parts.length; k += 1) {
        const comps = parts[k].split("/");
        const vi = resolveObjIndex(comps[0], vTotal);
        const vti = comps.length > 1 ? resolveObjIndex(comps[1], vtTotal) : -1;
        const vni = comps.length > 2 ? resolveObjIndex(comps[2], vnTotal) : -1;
        faceVerts.push({ vi, vti, vni });
      }

      if (faceVerts.length > 4) {
        ngonCount += 1;
      }

      if (activeMaterial) {
        usedMaterials.add(activeMaterial);
      }

      // Fan triangulation for polygon -> triangles
      for (let f = 1; f < faceVerts.length - 1; f += 1) {
        const a = faceVerts[0];
        const b = faceVerts[f];
        const c = faceVerts[f + 1];
        currentSubmesh.indices.push(a.vi, b.vi, c.vi);
        currentSubmesh.uvIndices.push(a.vti, b.vti, c.vti);
        currentSubmesh.normalIndices.push(a.vni, b.vni, c.vni);
        if (a.vi >= 0) currentSubmesh.usedVerts.add(a.vi);
        if (b.vi >= 0) currentSubmesh.usedVerts.add(b.vi);
        if (c.vi >= 0) currentSubmesh.usedVerts.add(c.vi);
      }
    }
  }
  flushSubmesh();

  const totalVerts = Math.floor(positions.length / 3);
  if (totalVerts === 0 || submeshes.length === 0) {
    return createDefaultFacts(fileFormat, fileSizeMb, profileCode);
  }

  // Track global loose vertices across all submeshes (so submesh 2 doesn't flag submesh 1's vertices)
  const globalUsedVerts = new Uint8Array(totalVerts);
  for (const sm of submeshes) {
    for (const vi of sm.usedVerts) {
      if (vi >= 0 && vi < totalVerts) globalUsedVerts[vi] = 1;
    }
  }
  let globalLooseVerts = 0;
  let extraNanVerts = 0;
  for (let v = 0; v < totalVerts; v += 1) {
    if (globalUsedVerts[v] === 0) {
      globalLooseVerts += 1;
      if (
        !Number.isFinite(positions[v * 3]) ||
        !Number.isFinite(positions[v * 3 + 1]) ||
        !Number.isFinite(positions[v * 3 + 2])
      ) {
        extraNanVerts += 1;
      }
    }
  }

  // Build per-submesh compact buffers so max_submesh_vertices & per-mesh diagnostics are exact
  const posTyped = Float32Array.from(positions);
  const uvTyped = uvs.length >= 2 ? Float32Array.from(uvs) : null;
  const normTyped = normals.length >= 3 ? Float32Array.from(normals) : null;

  const meshes = submeshes.map((sm) => {
    // Remap only the vertices belonging to this submesh so vertex_count & max_submesh_vertices don't multiply across objects
    const sortedVerts = Array.from(sm.usedVerts).sort((a, b) => a - b);
    const remap = new Map();
    const localPos = new Float32Array(sortedVerts.length * 3);
    for (let idx = 0; idx < sortedVerts.length; idx += 1) {
      const gIdx = sortedVerts[idx];
      remap.set(gIdx, idx);
      localPos[idx * 3] = posTyped[gIdx * 3];
      localPos[idx * 3 + 1] = posTyped[gIdx * 3 + 1];
      localPos[idx * 3 + 2] = posTyped[gIdx * 3 + 2];
    }

    const localIdx = new Int32Array(sm.indices.length);
    for (let k = 0; k < sm.indices.length; k += 1) {
      const mapped = remap.get(sm.indices[k]);
      localIdx[k] = mapped === undefined ? -1 : mapped;
    }

    const hasSubmeshNormals = Boolean(normTyped && sm.normalIndices.some((n) => n >= 0));
    const hasSubmeshUv = Boolean(uvTyped && sm.uvIndices.some((u) => u >= 0));

    return {
      positions: localPos,
      normals: hasSubmeshNormals ? normTyped : null,
      normalIndices: hasSubmeshNormals ? sm.normalIndices : null,
      indices: localIdx,
      uv0: hasSubmeshUv ? uvTyped : null,
      uv0Indices: hasSubmeshUv ? sm.uvIndices : null,
      uv1: null,
      extraUvChannels: 0,
      worldMatrix: mat4Identity(),
      checkLooseVertices: false, // counted globally above
    };
  });

  const hasNormalMap = materialNames.some((n) => isNormalMapName(n));

  const scene = {
    meshes,
    ngonCount,
    looseEdgesCount,
    extraLooseVerticesCount: globalLooseVerts,
    extraNanOrInfVertices: extraNanVerts,
    hasLodChain,
    hasNegativeScale: false,
    hasZeroScaleAxis: false,
    unitScaleFactor: 1.0,
    sourceUnitCm: undefined,
    upAxis: isBlenderExport ? "+Z" : profileCode === "UNITY_TO_BLENDER" ? "+Y" : "+Y",
    rootRotationXDeg: 0,
    rootRotationXApplied: true,
    unappliedScaleNodes: 0,
    unappliedRotationNodes: 0,
    handednessFlippedWarning: false,
    materialCount: declaredMaterials.size,
    unusedMaterialSlots: Math.max(0, declaredMaterials.size - usedMaterials.size),
    nonPowerOfTwoTextures: 0,
    maxTextureResolution: 0,
    hasNormalMap,
    textureAndMaterialNames: materialNames,
    externalMissingTextures: 0,
    hasMtlReference,
    isRigged: false,
  };

  const facts = finalizeSceneFacts(scene, fileFormat, fileSizeMb, profileCode);
  // Preserve exact total vertex count including loose vertices from OBJ file
  facts.vertex_count = totalVerts;
  return facts;
}

/* -------------------------------------------------------------------------- */
/*  Public Entry Point                                                        */
/* -------------------------------------------------------------------------- */

/**
 * Extract real 5-domain metrics from raw binary/text 3D asset buffer.
 * Never throws uncaught exceptions — returns structured safe payload on corruption
 * so the Forward Chaining engine triggers R-SYS-04 cleanly.
 *
 * @param {Object} params
 * @param {ArrayBuffer|Uint8Array} params.buffer
 * @param {string} params.fileName
 * @param {string} params.fileFormat - "GLB" | "GLTF" | "FBX" | "OBJ"
 * @param {number} params.fileSizeMb
 * @param {string} params.profileCode
 */
export function extractAssetMetrics({
  buffer,
  fileName = "asset.glb",
  fileFormat = "GLB",
  fileSizeMb = 0,
  profileCode = "BLENDER_TO_UE5",
}) {
  const fmt = String(fileFormat || "").toUpperCase();
  const safeSizeMb = Number(Number(fileSizeMb || 0).toFixed(2));

  if (!buffer || buffer.byteLength === 0) {
    return {
      ok: false,
      parseError: `Berkas ${fileName} kosong (0 byte) atau tidak dapat dibaca.`,
      facts: createDefaultFacts(fmt, safeSizeMb, profileCode),
    };
  }

  const uint8 =
    buffer instanceof Uint8Array
      ? buffer
      : ArrayBuffer.isView(buffer)
        ? new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength)
        : new Uint8Array(buffer);

  try {
    let facts;
    if (fmt === "GLB" || fmt === "GLTF") {
      facts = parseGltfOrGlb(uint8, fmt, safeSizeMb, profileCode);
    } else if (fmt === "FBX") {
      facts = parseFbx(uint8, fmt, safeSizeMb, profileCode);
    } else if (fmt === "OBJ") {
      facts = parseObj(uint8, fmt, safeSizeMb, profileCode);
    } else {
      return {
        ok: false,
        parseError: `Format berkas ${fmt || "tidak dikenal"} tidak didukung oleh ekstraktor VALMEDLS.`,
        facts: createDefaultFacts(fmt, safeSizeMb, profileCode),
      };
    }

    return {
      ok: true,
      parseError: null,
      facts,
    };
  } catch (err) {
    return {
      ok: false,
      parseError:
        err instanceof Error
          ? err.message
          : "Gagal mem-parse berkas 3D. Pastikan berkas tidak korup dan sesuai format.",
      facts: createDefaultFacts(fmt, safeSizeMb, profileCode),
    };
  }
}
