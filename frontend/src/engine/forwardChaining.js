/**
 * VALMEDLS — Deterministic Forward Chaining Inference Engine
 * Pure, declarative Match-Resolve-Act engine (Giarratano & Riley, 2005)
 * Implements Refraction, Salience, Specificity, Multi-Tier Chaining,
 * and Explanation Facility (Inference Trace Log).
 */

const MAX_CYCLES = 200;

function evaluateClause(wm, clause) {
  const actual = wm[clause.fact];
  const expected = clause.value;

  switch (clause.operator) {
    case "==":
      return actual === expected;
    case "!=":
      return actual !== undefined && actual !== expected;
    case ">":
      return typeof actual === "number" && actual > expected;
    case ">=":
      return typeof actual === "number" && actual >= expected;
    case "<":
      return typeof actual === "number" && actual < expected;
    case "<=":
      return typeof actual === "number" && actual <= expected;
    case "IN":
      return Array.isArray(expected) && expected.includes(actual);
    case "NOT_IN":
      return Array.isArray(expected) && actual !== undefined && !expected.includes(actual);
    default:
      return false;
  }
}

function evaluateConditions(wm, conditionsJson) {
  if (!conditionsJson || !Array.isArray(conditionsJson.clauses) || conditionsJson.clauses.length === 0) {
    return false;
  }
  const logic = (conditionsJson.logic || "AND").toUpperCase();
  if (logic === "OR") {
    return conditionsJson.clauses.some((clause) => evaluateClause(wm, clause));
  }
  return conditionsJson.clauses.every((clause) => evaluateClause(wm, clause));
}

function getSpecificity(rule) {
  return Array.isArray(rule?.conditionsJson?.clauses)
    ? rule.conditionsJson.clauses.length
    : 0;
}

/**
 * Execute deterministic Forward Chaining inference.
 * @param {Object} initialFacts - Metrics extracted from 3D asset (or mock preset)
 * @param {Array} rules - Production rules matching prisma/rules.seed.json schema
 * @param {string} profileCode - Selected route code (e.g., BLENDER_TO_UE5)
 */
export function runForwardChaining(initialFacts, rules, profileCode, options = {}) {
  const startTime = typeof performance !== "undefined" ? performance.now() : 0;
  const timestamp = options.timestamp || "2026-12-06T06:00:00.000Z";

  // Initialize Working Memory (WM)
  const wm = {
    "fact:high_poly_fast_mode": false,
    ...initialFacts,
    profileCode,
    critical_defect_count: 0,
    warning_defect_count: 0,
    info_defect_count: 0,
  };

  const firedRules = new Set();
  const defects = [];
  const traceLogs = [];
  let cycleStep = 0;
  let overallStatus = null;

  // Filter rules applicable to active route + universal rules (profileCode === null)
  const eligibleRules = rules.filter(
    (rule) =>
      rule.isActive === true &&
      (rule.profileCode === null || rule.profileCode === undefined || rule.profileCode === profileCode)
  );

  for (let iter = 0; iter < MAX_CYCLES; iter += 1) {
    // STEP 1: MATCH (with Refraction — skip rules already in firedRules)
    const conflictSet = [];
    for (const rule of eligibleRules) {
      if (firedRules.has(rule.ruleCode)) continue;
      if (evaluateConditions(wm, rule.conditionsJson)) {
        conflictSet.push(rule);
      }
    }

    if (conflictSet.length === 0) {
      break;
    }

    // STEP 2: RESOLVE (Salience DESC -> Specificity DESC -> ruleCode ASC)
    conflictSet.sort((a, b) => {
      if (b.salience !== a.salience) {
        return b.salience - a.salience;
      }
      const specDiff = getSpecificity(b) - getSpecificity(a);
      if (specDiff !== 0) {
        return specDiff;
      }
      return a.ruleCode.localeCompare(b.ruleCode);
    });

    const winner = conflictSet[0];
    const conflictSetCodes = conflictSet.map((r) => r.ruleCode);
    const specificityUsed = getSpecificity(winner);

    // STEP 3: ACT
    cycleStep += 1;
    firedRules.add(winner.ruleCode);

    const actions = winner.actionsJson || {};
    let derivedFactLabel = "-";

    if (actions.setFact && actions.setFact.key) {
      wm[actions.setFact.key] = actions.setFact.value;
      derivedFactLabel = `${actions.setFact.key} = ${String(actions.setFact.value)}`;
    }

    if (actions.emitDefect === true) {
      defects.push({
        id: `def-${cycleStep}-${winner.ruleCode.toLowerCase()}`,
        ruleId: winner.id || winner.ruleCode,
        ruleCode: winner.ruleCode,
        ruleName: winner.name,
        tier: winner.tier,
        domain: winner.domain,
        severity: winner.severity,
        message: actions.message || winner.name,
        fixSteps: winner.recommendation,
        visualMarker: winner.visualMarker || null,
        visualMarkerJson: winner.visualMarker
          ? {
              type: winner.visualMarker,
              ruleCode: winner.ruleCode,
              severity: winner.severity,
            }
          : null,
      });

      if (winner.severity === "CRITICAL") {
        wm.critical_defect_count += 1;
      } else if (winner.severity === "WARNING") {
        wm.warning_defect_count += 1;
      } else if (winner.severity === "INFO") {
        wm.info_defect_count += 1;
      }
    }

    // Explanation Facility — record full cycle trace
    traceLogs.push({
      id: `trace-${cycleStep}-${winner.ruleCode.toLowerCase()}`,
      ruleId: winner.id || winner.ruleCode,
      ruleCode: winner.ruleCode,
      ruleName: winner.name,
      tier: winner.tier,
      domain: winner.domain,
      cycleStep,
      conflictSetJson: conflictSetCodes,
      salienceUsed: winner.salience,
      specificityUsed,
      derivedFact: derivedFactLabel,
      executedAt: timestamp,
    });

    // Tier 3 final verdict aggregation — halt once highest-salience verdict fires
    if (actions.setVerdict) {
      overallStatus = actions.setVerdict;
      break;
    }
  }

  if (!overallStatus) {
    if (wm.critical_defect_count > 0) overallStatus = "FAIL";
    else if (wm.warning_defect_count > 0) overallStatus = "WARNING";
    else overallStatus = "PASS";
  }

  const endTime = typeof performance !== "undefined" ? performance.now() : 0;
  const processingMs = Math.max(4, Math.round(endTime - startTime));

  return {
    overallStatus,
    fastMode: Boolean(wm["fact:high_poly_fast_mode"] || (initialFacts.triangle_count || 0) > 500000),
    defects,
    traceLogs,
    finalWorkingMemory: wm,
    processingMs,
  };
}
