import * as fs from 'fs';
import * as path from 'path';
import {
  ForwardChainingService,
  ProductionRuleInput,
} from './forward-chaining.service';

const SEED_PATH = path.resolve(__dirname, '../../../prisma/rules.seed.json');
const SEED_DATA = JSON.parse(fs.readFileSync(SEED_PATH, 'utf-8')) as {
  rules: ProductionRuleInput[];
};
const OFFICIAL_65_RULES = SEED_DATA.rules;

function makeCleanFacts(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    file_format: 'GLB',
    file_size_mb: 6.5,
    mesh_count: 1,
    vertex_count: 4200,
    triangle_count: 8100,
    nan_or_inf_vertices: 0,
    non_manifold_edges: 0,
    zero_area_faces: 0,
    degenerate_triangles: 0,
    inverted_normals_ratio: 0,
    ngon_count: 0,
    duplicate_vertices_ratio: 0.01,
    loose_vertices_count: 0,
    loose_edges_count: 0,
    missing_vertex_normals: false,
    has_lod_chain: true,
    max_submesh_vertices: 4200,
    has_negative_scale: false,
    has_zero_scale_axis: false,
    unit_scale_factor: 1.0,
    max_bbox_extent: 2.2,
    source_unit_cm: false,
    up_axis: '+Z',
    root_rotation_x_applied: true,
    root_rotation_x_deg: 0,
    unapplied_scale_nodes: 0,
    unapplied_rotation_nodes: 0,
    pivot_offset_from_origin: 0.0,
    handedness_flipped_warning: false,
    uv_channel_count: 2,
    uv0_has_nan_or_inf: false,
    is_static_mesh: true,
    uv2_out_of_bounds_ratio: 0,
    uv2_overlap_ratio: 0,
    uv0_overlap_ratio: 0.01,
    uv0_out_of_bounds_ratio: 0,
    material_count: 2,
    unused_material_slots: 0,
    non_power_of_two_textures: 0,
    max_texture_resolution: 2048,
    has_normal_map: true,
    detected_normal_convention: 'DIRECTX',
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
    ...overrides,
  };
}

describe('ForwardChainingService — White-Box Suite (8 Skenario Wajib)', () => {
  let service: ForwardChainingService;

  beforeEach(() => {
    service = new ForwardChainingService();
  });

  it('memuat tepat 65 aturan produksi resmi dari prisma/rules.seed.json (55 T1, 5 T2, 5 T3)', () => {
    expect(OFFICIAL_65_RULES).toHaveLength(65);
    expect(OFFICIAL_65_RULES.filter((r) => r.tier === 1)).toHaveLength(55);
    expect(OFFICIAL_65_RULES.filter((r) => r.tier === 2)).toHaveLength(5);
    expect(OFFICIAL_65_RULES.filter((r) => r.tier === 3)).toHaveLength(5);
  });

  // Skenario 1: Match-Resolve-Act pada aset bersih -> R-DEC-05 (PASS)
  it('Skenario 1: siklus dasar Match-Resolve-Act pada aset bersih memicu R-DEC-05 (PASS)', () => {
    const output = service.execute(
      makeCleanFacts({ detected_normal_convention: 'DIRECTX' }),
      OFFICIAL_65_RULES,
      'BLENDER_TO_UE5',
    );

    expect(output.overallStatus).toBe('PASS');
    expect(output.fastMode).toBe(false);
    expect(output.defects).toHaveLength(0);
    expect(output.traceLogs).toHaveLength(1);
    expect(output.traceLogs[0].ruleCode).toBe('R-DEC-05');
    expect(output.finalWorkingMemory['verdict:production_ready']).toBe(true);
  });

  // Skenario 2: Refraction & anti-infinite-loop
  it('Skenario 2: Refraction mencegah aturan terpicu dua kali dan bebas infinite loop', () => {
    const selfTriggeringRules: ProductionRuleInput[] = [
      {
        ruleCode: 'R-LOOP-01',
        name: 'Self Loop Candidate',
        profileCode: null,
        domain: 'GEOMETRY',
        tier: 1,
        severity: 'WARNING',
        salience: 90,
        conditionsJson: {
          logic: 'AND',
          clauses: [{ fact: 'trigger_me', operator: '==', value: true }],
        },
        actionsJson: {
          setFact: { key: 'trigger_me', value: true },
          emitDefect: true,
          message: 'Must only fire once.',
        },
        recommendation: 'Refraction check.',
        isActive: true,
      },
      ...OFFICIAL_65_RULES.filter((r) => r.tier === 3),
    ];

    const output = service.execute(
      { trigger_me: true },
      selfTriggeringRules,
      'BLENDER_TO_UE5',
    );

    const loopFires = output.traceLogs.filter((t) => t.ruleCode === 'R-LOOP-01');
    expect(loopFires).toHaveLength(1);
    expect(output.defects).toHaveLength(1);
    expect(output.overallStatus).toBe('WARNING');
  });

  // Skenario 3: Salience tertinggi selalu menang
  it('Skenario 3: Salience mengeksekusi R-SCL-01 (salience 95) sebelum R-GEO-02 (salience 91)', () => {
    const output = service.execute(
      makeCleanFacts({
        has_negative_scale: true,
        non_manifold_edges: 18,
      }),
      OFFICIAL_65_RULES,
      'BLENDER_TO_UE5',
    );

    const sclStep = output.traceLogs.find((t) => t.ruleCode === 'R-SCL-01');
    const geoStep = output.traceLogs.find((t) => t.ruleCode === 'R-GEO-02');

    expect(sclStep).toBeDefined();
    expect(geoStep).toBeDefined();
    expect(sclStep!.cycleStep).toBeLessThan(geoStep!.cycleStep);
    expect(sclStep!.salienceUsed).toBe(95);
    expect(geoStep!.salienceUsed).toBe(91);
  });

  // Skenario 4: Specificity saat salience sama
  it('Skenario 4: Specificity memenangkan aturan dengan klausa kondisi lebih banyak saat salience seri', () => {
    const tieSalienceRules: ProductionRuleInput[] = [
      {
        ruleCode: 'R-SPEC-A',
        name: 'General Rule (1 clause)',
        profileCode: null,
        domain: 'UV',
        tier: 1,
        severity: 'WARNING',
        salience: 85,
        conditionsJson: {
          logic: 'AND',
          clauses: [{ fact: 'uv_channel_count', operator: '>=', value: 2 }],
        },
        actionsJson: {
          setFact: { key: 'fact:spec_a', value: true },
          emitDefect: true,
          message: '1-clause rule',
        },
        recommendation: 'A',
        isActive: true,
      },
      {
        ruleCode: 'R-SPEC-B',
        name: 'Specific Rule (3 clauses)',
        profileCode: null,
        domain: 'UV',
        tier: 1,
        severity: 'CRITICAL',
        salience: 85,
        conditionsJson: {
          logic: 'AND',
          clauses: [
            { fact: 'uv_channel_count', operator: '>=', value: 2 },
            { fact: 'uv2_out_of_bounds_ratio', operator: '>', value: 0 },
            { fact: 'uv2_overlap_ratio', operator: '>', value: 0.01 },
          ],
        },
        actionsJson: {
          setFact: { key: 'fact:spec_b', value: true },
          emitDefect: true,
          message: '3-clause rule',
        },
        recommendation: 'B',
        isActive: true,
      },
    ];

    const output = service.execute(
      makeCleanFacts({
        uv_channel_count: 2,
        uv2_out_of_bounds_ratio: 0.2,
        uv2_overlap_ratio: 0.15,
      }),
      tieSalienceRules,
      'BLENDER_TO_UE5',
    );

    expect(output.traceLogs[0].ruleCode).toBe('R-SPEC-B');
    expect(output.traceLogs[0].specificityUsed).toBe(3);
    expect(output.traceLogs[1].ruleCode).toBe('R-SPEC-A');
    expect(output.traceLogs[1].specificityUsed).toBe(1);

    // Also verify deterministic lexicographic tie-breaker on R-UV-05 vs R-UV-06 (both salience 85, spec 2)
    const uvOutput = service.execute(
      makeCleanFacts({
        uv_channel_count: 2,
        uv2_out_of_bounds_ratio: 0.12,
        uv2_overlap_ratio: 0.09,
      }),
      OFFICIAL_65_RULES,
      'BLENDER_TO_UE5',
    );
    const uv5 = uvOutput.traceLogs.find((t) => t.ruleCode === 'R-UV-05');
    const uv6 = uvOutput.traceLogs.find((t) => t.ruleCode === 'R-UV-06');
    expect(uv5).toBeDefined();
    expect(uv6).toBeDefined();
    expect(uv5!.cycleStep).toBeLessThan(uv6!.cycleStep);
  });

  // Skenario 5: Penalaran Bertingkat (Multi-Tier Chaining Tier 1 -> Tier 2 -> Tier 3)
  it('Skenario 5: Multi-Tier Chaining memicu R-GEO-13, R-SCL-12, R-RIG-10 (Tier 2) lalu R-DEC-02 (Tier 3 FAIL)', () => {
    const output = service.execute(
      makeCleanFacts({
        file_format: 'FBX',
        non_manifold_edges: 12,
        zero_area_faces: 5,
        has_negative_scale: true,
        inverted_normals_ratio: 0.45,
        unit_scale_factor: 1.0,
        max_bbox_extent: 0.02,
        is_rigged: true,
        is_static_mesh: false,
        has_armature_root_bone: true,
      }),
      OFFICIAL_65_RULES,
      'BLENDER_TO_UE5',
    );

    const firedCodes = output.traceLogs.map((t) => t.ruleCode);
    expect(firedCodes).toContain('R-GEO-02');
    expect(firedCodes).toContain('R-GEO-03');
    expect(firedCodes).toContain('R-GEO-13'); // Tier 2: non-manifold + zero-area
    expect(firedCodes).toContain('R-SCL-01');
    expect(firedCodes).toContain('R-GEO-05');
    expect(firedCodes).toContain('R-SCL-12'); // Tier 2: negative scale + inverted normals
    expect(firedCodes).toContain('R-RIG-05');
    expect(firedCodes).toContain('R-SCL-03');
    expect(firedCodes).toContain('R-RIG-10'); // Tier 2: Armature root + micro scale 100x
    expect(firedCodes[firedCodes.length - 1]).toBe('R-DEC-02');
    expect(output.overallStatus).toBe('FAIL');

    // Tier 2 rules must always fire AFTER their Tier 1 prerequisites
    const stepOf = (code: string) =>
      output.traceLogs.find((t) => t.ruleCode === code)!.cycleStep;
    expect(stepOf('R-GEO-13')).toBeGreaterThan(stepOf('R-GEO-02'));
    expect(stepOf('R-GEO-13')).toBeGreaterThan(stepOf('R-GEO-03'));
    expect(stepOf('R-SCL-12')).toBeGreaterThan(stepOf('R-SCL-01'));
    expect(stepOf('R-SCL-12')).toBeGreaterThan(stepOf('R-GEO-05'));
    expect(stepOf('R-RIG-10')).toBeGreaterThan(stepOf('R-RIG-05'));
    expect(stepOf('R-RIG-10')).toBeGreaterThan(stepOf('R-SCL-03'));
    expect(stepOf('R-DEC-02')).toBeGreaterThan(stepOf('R-RIG-10'));
  });

  // Skenario 6: Filter 4 Rute Bolak-Balik + aturan universal
  it('Skenario 6: filter 4 rute bolak-balik mengisolasi aturan rute dan tetap mengaktifkan aturan universal', () => {
    const facts = makeCleanFacts({
      file_format: 'FBX',
      unit_scale_factor: 1.0,
      max_bbox_extent: 0.02, // triggers R-SCL-03 ONLY on BLENDER_TO_UE5
      non_manifold_edges: 4, // universal R-GEO-02 (all routes)
      is_rigged: true,
      is_static_mesh: false,
      max_bone_influences_per_vertex: 6, // triggers R-RIG-03 ONLY on BLENDER_TO_UNITY
      source_unit_cm: true,
      detected_normal_convention: 'OPENGL',
    });

    const ue5Res = service.execute(facts, OFFICIAL_65_RULES, 'BLENDER_TO_UE5');
    const ue5BackRes = service.execute(facts, OFFICIAL_65_RULES, 'UE5_TO_BLENDER');
    const unityRes = service.execute(facts, OFFICIAL_65_RULES, 'BLENDER_TO_UNITY');
    const unityBackRes = service.execute(facts, OFFICIAL_65_RULES, 'UNITY_TO_BLENDER');

    const codesOf = (res: ReturnType<ForwardChainingService['execute']>) =>
      res.defects.map((d) => d.ruleCode);

    // BLENDER_TO_UE5 specific
    expect(codesOf(ue5Res)).toContain('R-SCL-03');
    expect(codesOf(ue5Res)).not.toContain('R-RIG-03');

    // UE5_TO_BLENDER must NOT fire BLENDER_TO_UE5 or BLENDER_TO_UNITY rules
    expect(codesOf(ue5BackRes)).not.toContain('R-SCL-03');
    expect(codesOf(ue5BackRes)).not.toContain('R-RIG-03');

    // BLENDER_TO_UNITY specific
    expect(codesOf(unityRes)).toContain('R-RIG-03');
    expect(codesOf(unityRes)).not.toContain('R-SCL-03');

    // UNITY_TO_BLENDER must NOT fire BLENDER_TO_UE5 or BLENDER_TO_UNITY rules
    expect(codesOf(unityBackRes)).not.toContain('R-SCL-03');
    expect(codesOf(unityBackRes)).not.toContain('R-RIG-03');

    // Universal rule R-GEO-02 fires across ALL 4 routes
    expect(codesOf(ue5Res)).toContain('R-GEO-02');
    expect(codesOf(ue5BackRes)).toContain('R-GEO-02');
    expect(codesOf(unityRes)).toContain('R-GEO-02');
    expect(codesOf(unityBackRes)).toContain('R-GEO-02');
  });

  // Skenario 7: Pengaman Operasional (>100 MB -> R-SYS-02 -> R-DEC-01 FAIL; >500K tris -> R-SYS-05 -> R-DEC-03 WARNING)
  it('Skenario 7a: ukuran berkas > 100 MB memicu R-SYS-02 dan R-DEC-01 (FAIL)', () => {
    const output = service.execute(
      makeCleanFacts({ file_size_mb: 112.4 }),
      OFFICIAL_65_RULES,
      'BLENDER_TO_UE5',
    );

    const firedCodes = output.traceLogs.map((t) => t.ruleCode);
    expect(firedCodes).toContain('R-SYS-02');
    expect(firedCodes[firedCodes.length - 1]).toBe('R-DEC-01');
    expect(output.overallStatus).toBe('FAIL');
  });

  it('Skenario 7b: >500.000 segitiga mengaktifkan Mode Cepat (R-SYS-05) dan memicu R-DEC-03 saat ada peringatan', () => {
    const output = service.execute(
      makeCleanFacts({
        file_size_mb: 68.2, // triggers R-SYS-03 WARNING
        triangle_count: 650000, // triggers R-SYS-05 INFO -> fact:high_poly_fast_mode = true
      }),
      OFFICIAL_65_RULES,
      'BLENDER_TO_UE5',
    );

    const firedCodes = output.traceLogs.map((t) => t.ruleCode);
    expect(output.fastMode).toBe(true);
    expect(output.finalWorkingMemory['fact:high_poly_fast_mode']).toBe(true);
    expect(firedCodes).toContain('R-SYS-03');
    expect(firedCodes).toContain('R-SYS-05');
    expect(firedCodes[firedCodes.length - 1]).toBe('R-DEC-03');
    expect(output.overallStatus).toBe('WARNING');
  });

  // Skenario 8: Explanation Facility
  it('Skenario 8: Explanation Facility merekam traceLogs lengkap, valid, dan berurutan cycleStep ASC', () => {
    const output = service.execute(
      makeCleanFacts({
        non_manifold_edges: 5,
        unapplied_scale_nodes: 2,
        uv0_overlap_ratio: 0.14,
      }),
      OFFICIAL_65_RULES,
      'BLENDER_TO_UE5',
    );

    expect(output.traceLogs.length).toBeGreaterThanOrEqual(4);
    output.traceLogs.forEach((entry, idx) => {
      expect(entry.cycleStep).toBe(idx + 1);
      expect(typeof entry.ruleCode).toBe('string');
      expect(entry.ruleCode.length).toBeGreaterThan(0);
      expect(Array.isArray(entry.conflictSetJson)).toBe(true);
      expect(entry.conflictSetJson).toContain(entry.ruleCode);
      expect(typeof entry.salienceUsed).toBe('number');
      expect(typeof entry.specificityUsed).toBe('number');
      expect(entry.specificityUsed).toBeGreaterThanOrEqual(1);
      expect(entry.derivedFact).toContain('=');
    });
  });
});
