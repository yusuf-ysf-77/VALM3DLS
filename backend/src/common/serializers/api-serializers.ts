import {
  InferenceTraceLog,
  SoftwareProfile,
  ValidationDefect,
  ValidationRule,
  ValidationSession,
} from '@prisma/client';

export type RuleWithProfile = ValidationRule & {
  profile?: SoftwareProfile | null;
};

export type DefectWithRule = ValidationDefect & {
  rule?: Pick<ValidationRule, 'id' | 'ruleCode' | 'name' | 'tier' | 'domain' | 'visualMarker'> | null;
};

export type TraceLogWithRule = InferenceTraceLog & {
  rule?: Pick<ValidationRule, 'id' | 'ruleCode' | 'name' | 'tier' | 'domain'> | null;
};

export type SessionWithRelations = ValidationSession & {
  profile: SoftwareProfile;
  defects?: DefectWithRule[];
  traceLogs?: TraceLogWithRule[];
};

export function serializeProfile(profile: SoftwareProfile) {
  return {
    id: profile.id,
    code: profile.code,
    name: profile.name,
    sourceSoftware: profile.sourceSoftware,
    targetSoftware: profile.targetSoftware,
    unitScale: profile.unitScale,
    upAxis: profile.upAxis,
    handedness: profile.handedness,
    normalConvention: profile.normalConvention,
    isActive: profile.isActive,
  };
}

export function serializeRule(rule: RuleWithProfile) {
  return {
    id: rule.id,
    profileId: rule.profileId ?? null,
    profileCode: rule.profile?.code ?? null,
    ruleCode: rule.ruleCode,
    name: rule.name,
    domain: rule.domain,
    tier: rule.tier,
    severity: rule.severity,
    salience: rule.salience,
    conditionsJson: rule.conditionsJson,
    actionsJson: rule.actionsJson,
    recommendation: rule.recommendation,
    visualMarker: rule.visualMarker ?? null,
    isActive: rule.isActive,
    createdAt: rule.createdAt,
    updatedAt: rule.updatedAt,
  };
}

export function serializeDefect(defect: DefectWithRule) {
  const markerObj =
    defect.visualMarkerJson && typeof defect.visualMarkerJson === 'object'
      ? (defect.visualMarkerJson as Record<string, unknown>)
      : null;
  const fallbackMarker =
    typeof markerObj?.type === 'string' ? (markerObj.type as string) : null;

  return {
    id: defect.id,
    sessionId: defect.sessionId,
    ruleId: defect.ruleId,
    ruleCode: defect.rule?.ruleCode ?? '',
    ruleName: defect.rule?.name ?? '',
    tier: defect.rule?.tier ?? 1,
    domain: defect.domain,
    severity: defect.severity,
    message: defect.message,
    fixSteps: defect.fixSteps,
    visualMarker: defect.rule?.visualMarker ?? fallbackMarker ?? null,
    visualMarkerJson: defect.visualMarkerJson ?? null,
  };
}

export function serializeTraceLog(log: TraceLogWithRule) {
  return {
    id: log.id,
    sessionId: log.sessionId,
    ruleId: log.ruleId,
    ruleCode: log.rule?.ruleCode ?? '',
    ruleName: log.rule?.name ?? '',
    tier: log.rule?.tier ?? 1,
    domain: log.rule?.domain ?? 'SYSTEM',
    cycleStep: log.cycleStep,
    conflictSetJson: Array.isArray(log.conflictSetJson) ? log.conflictSetJson : [],
    salienceUsed: log.salienceUsed,
    specificityUsed: log.specificityUsed,
    derivedFact: log.derivedFact,
    executedAt: log.executedAt,
  };
}

export function serializeSession(session: SessionWithRelations) {
  const orderedTraces = [...(session.traceLogs || [])].sort(
    (a, b) => a.cycleStep - b.cycleStep,
  );

  return {
    id: session.id,
    userId: session.userId ?? null,
    profileId: session.profileId,
    profileCode: session.profile.code,
    profile: serializeProfile(session.profile),
    fileName: session.fileName,
    fileFormat: session.fileFormat,
    fileSizeMb: session.fileSizeMb,
    triangleCount: session.triangleCount,
    fastMode: session.fastMode,
    overallStatus: session.overallStatus,
    processingMs: session.processingMs,
    metricsJson: session.metricsJson ?? {},
    createdAt: session.createdAt,
    defects: (session.defects || []).map(serializeDefect),
    traceLogs: orderedTraces.map(serializeTraceLog),
  };
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}
