import { Injectable } from '@nestjs/common';

export interface RuleClause {
  fact: string;
  operator: '==' | '!=' | '>' | '>=' | '<' | '<=' | 'IN' | 'NOT_IN';
  value: unknown;
}

export interface RuleConditions {
  logic: 'AND' | 'OR';
  clauses: RuleClause[];
}

export interface RuleActions {
  setFact?: {
    key: string;
    value: unknown;
  };
  emitDefect?: boolean;
  message?: string;
  setVerdict?: 'PASS' | 'WARNING' | 'FAIL';
}

export interface ProductionRuleInput {
  id?: string;
  ruleCode: string;
  name: string;
  profileCode: string | null;
  domain: string;
  tier: number;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  salience: number;
  conditionsJson: RuleConditions;
  actionsJson: RuleActions;
  recommendation: string;
  visualMarker?: string | null;
  isActive: boolean;
}

export interface InferenceDefect {
  ruleId: string;
  ruleCode: string;
  ruleName: string;
  tier: number;
  domain: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  message: string;
  fixSteps: string;
  visualMarker: string | null;
  visualMarkerJson: Record<string, unknown> | null;
}

export interface InferenceTraceEntry {
  ruleId: string;
  ruleCode: string;
  ruleName: string;
  tier: number;
  domain: string;
  cycleStep: number;
  conflictSetJson: string[];
  salienceUsed: number;
  specificityUsed: number;
  derivedFact: string;
  executedAt: string;
}

export interface ForwardChainingOutput {
  overallStatus: 'PASS' | 'WARNING' | 'FAIL';
  fastMode: boolean;
  defects: InferenceDefect[];
  traceLogs: InferenceTraceEntry[];
  finalWorkingMemory: Record<string, unknown>;
  processingMs: number;
}

const MAX_CYCLES = 200;

@Injectable()
export class ForwardChainingService {
  private evaluateClause(wm: Record<string, unknown>, clause: RuleClause): boolean {
    const actual = wm[clause.fact];
    const expected = clause.value;

    switch (clause.operator) {
      case '==':
        return actual === expected;
      case '!=':
        return actual !== undefined && actual !== expected;
      case '>':
        return typeof actual === 'number' && typeof expected === 'number' && actual > expected;
      case '>=':
        return typeof actual === 'number' && typeof expected === 'number' && actual >= expected;
      case '<':
        return typeof actual === 'number' && typeof expected === 'number' && actual < expected;
      case '<=':
        return typeof actual === 'number' && typeof expected === 'number' && actual <= expected;
      case 'IN':
        return Array.isArray(expected) && expected.includes(actual);
      case 'NOT_IN':
        return Array.isArray(expected) && actual !== undefined && !expected.includes(actual);
      default:
        return false;
    }
  }

  private evaluateConditions(
    wm: Record<string, unknown>,
    conditionsJson: RuleConditions | undefined,
  ): boolean {
    if (!conditionsJson || !Array.isArray(conditionsJson.clauses) || conditionsJson.clauses.length === 0) {
      return false;
    }
    const logic = String(conditionsJson.logic || 'AND').toUpperCase();
    if (logic === 'OR') {
      return conditionsJson.clauses.some((clause) => this.evaluateClause(wm, clause));
    }
    return conditionsJson.clauses.every((clause) => this.evaluateClause(wm, clause));
  }

  private getSpecificity(rule: ProductionRuleInput): number {
    return Array.isArray(rule.conditionsJson?.clauses) ? rule.conditionsJson.clauses.length : 0;
  }

  execute(
    initialFacts: Record<string, unknown>,
    rules: ProductionRuleInput[],
    profileCode: string,
    options?: { timestamp?: string },
  ): ForwardChainingOutput {
    const startTime = performance.now();
    const timestamp = options?.timestamp || new Date().toISOString();

    const wm: Record<string, unknown> = {
      'fact:high_poly_fast_mode': false,
      ...initialFacts,
      profileCode,
      critical_defect_count: 0,
      warning_defect_count: 0,
      info_defect_count: 0,
    };

    const firedRules = new Set<string>();
    const defects: InferenceDefect[] = [];
    const traceLogs: InferenceTraceEntry[] = [];
    let cycleStep = 0;
    let overallStatus: 'PASS' | 'WARNING' | 'FAIL' | null = null;

    const eligibleRules = rules.filter(
      (rule) =>
        rule.isActive === true &&
        (rule.profileCode === null ||
          rule.profileCode === undefined ||
          rule.profileCode === profileCode),
    );

    for (let iter = 0; iter < MAX_CYCLES; iter += 1) {
      // Phase 1: MATCH (with Refraction)
      const conflictSet: ProductionRuleInput[] = [];
      for (const rule of eligibleRules) {
        if (firedRules.has(rule.ruleCode)) continue;
        if (this.evaluateConditions(wm, rule.conditionsJson)) {
          conflictSet.push(rule);
        }
      }

      if (conflictSet.length === 0) {
        break;
      }

      // Phase 2: RESOLVE (Salience DESC -> Specificity DESC -> ruleCode ASC)
      conflictSet.sort((a, b) => {
        if (b.salience !== a.salience) {
          return b.salience - a.salience;
        }
        const specDiff = this.getSpecificity(b) - this.getSpecificity(a);
        if (specDiff !== 0) {
          return specDiff;
        }
        return a.ruleCode.localeCompare(b.ruleCode);
      });

      const winner = conflictSet[0];
      const conflictSetCodes = conflictSet.map((r) => r.ruleCode);
      const specificityUsed = this.getSpecificity(winner);

      // Phase 3: ACT
      cycleStep += 1;
      firedRules.add(winner.ruleCode);

      const actions = winner.actionsJson || {};
      let derivedFact = '-';
      if (actions.setFact && actions.setFact.key) {
        wm[actions.setFact.key] = actions.setFact.value;
        derivedFact = `${actions.setFact.key} = ${String(actions.setFact.value)}`;
      }

      if (actions.emitDefect === true) {
        defects.push({
          ruleId: winner.id || winner.ruleCode,
          ruleCode: winner.ruleCode,
          ruleName: winner.name,
          tier: winner.tier,
          domain: winner.domain,
          severity: winner.severity,
          message: actions.message || winner.name,
          fixSteps: winner.recommendation,
          visualMarker: winner.visualMarker ?? null,
          visualMarkerJson: winner.visualMarker
            ? {
                type: winner.visualMarker,
                ruleCode: winner.ruleCode,
                severity: winner.severity,
              }
            : null,
        });

        if (winner.severity === 'CRITICAL') {
          wm.critical_defect_count = Number(wm.critical_defect_count || 0) + 1;
        } else if (winner.severity === 'WARNING') {
          wm.warning_defect_count = Number(wm.warning_defect_count || 0) + 1;
        } else {
          wm.info_defect_count = Number(wm.info_defect_count || 0) + 1;
        }
      }

      // Explanation Facility
      traceLogs.push({
        ruleId: winner.id || winner.ruleCode,
        ruleCode: winner.ruleCode,
        ruleName: winner.name,
        tier: winner.tier,
        domain: winner.domain,
        cycleStep,
        conflictSetJson: conflictSetCodes,
        salienceUsed: winner.salience,
        specificityUsed,
        derivedFact,
        executedAt: timestamp,
      });

      if (actions.setVerdict) {
        overallStatus = actions.setVerdict;
        break;
      }
    }

    if (!overallStatus) {
      if (Number(wm.critical_defect_count || 0) > 0) overallStatus = 'FAIL';
      else if (Number(wm.warning_defect_count || 0) > 0) overallStatus = 'WARNING';
      else overallStatus = 'PASS';
    }

    const processingMs = Math.max(1, Math.round(performance.now() - startTime));
    const triCount = typeof initialFacts.triangle_count === 'number' ? initialFacts.triangle_count : 0;

    return {
      overallStatus,
      fastMode: Boolean(wm['fact:high_poly_fast_mode'] === true || triCount > 500000),
      defects,
      traceLogs,
      finalWorkingMemory: wm,
      processingMs,
    };
  }
}
