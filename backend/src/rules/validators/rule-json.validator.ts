import { BadRequestException } from '@nestjs/common';

const ALLOWED_OPERATORS = new Set(['==', '!=', '>', '>=', '<', '<=', 'IN', 'NOT_IN']);
const ALLOWED_VERDICTS = new Set(['PASS', 'WARNING', 'FAIL']);

export function validateConditionsJson(conditionsJson: unknown): void {
  if (!conditionsJson || typeof conditionsJson !== 'object' || Array.isArray(conditionsJson)) {
    throw new BadRequestException(
      'conditionsJson harus berupa objek JSON dengan field logic dan clauses.',
    );
  }

  const obj = conditionsJson as Record<string, unknown>;
  const logic = typeof obj.logic === 'string' ? obj.logic.toUpperCase() : '';
  if (logic !== 'AND' && logic !== 'OR') {
    throw new BadRequestException('conditionsJson.logic wajib bernilai "AND" atau "OR".');
  }

  if (!Array.isArray(obj.clauses) || obj.clauses.length === 0) {
    throw new BadRequestException(
      'conditionsJson.clauses wajib berupa array non-kosong berisi minimal 1 klausa kondisi.',
    );
  }

  for (let i = 0; i < obj.clauses.length; i += 1) {
    const clause = obj.clauses[i];
    if (!clause || typeof clause !== 'object' || Array.isArray(clause)) {
      throw new BadRequestException(`Klausa kondisi ke-${i + 1} harus berupa objek JSON.`);
    }
    const c = clause as Record<string, unknown>;
    if (typeof c.fact !== 'string' || c.fact.trim().length === 0) {
      throw new BadRequestException(
        `Klausa kondisi ke-${i + 1} wajib memiliki 'fact' berupa string non-kosong.`,
      );
    }
    if (typeof c.operator !== 'string' || !ALLOWED_OPERATORS.has(c.operator)) {
      throw new BadRequestException(
        `Operator '${String(c.operator)}' pada klausa ke-${i + 1} tidak valid. Operator didukung: ==, !=, >, >=, <, <=, IN, NOT_IN.`,
      );
    }
    if (c.value === undefined) {
      throw new BadRequestException(`Klausa kondisi ke-${i + 1} wajib memiliki 'value'.`);
    }
    if ((c.operator === 'IN' || c.operator === 'NOT_IN') && !Array.isArray(c.value)) {
      throw new BadRequestException(
        `Operator '${c.operator}' pada klausa ke-${i + 1} membutuhkan 'value' berupa array.`,
      );
    }
  }
}

export function validateActionsJson(actionsJson: unknown): void {
  if (!actionsJson || typeof actionsJson !== 'object' || Array.isArray(actionsJson)) {
    throw new BadRequestException('actionsJson harus berupa objek JSON valid.');
  }

  const obj = actionsJson as Record<string, unknown>;

  if (obj.setFact !== undefined && obj.setFact !== null) {
    if (typeof obj.setFact !== 'object' || Array.isArray(obj.setFact)) {
      throw new BadRequestException('actionsJson.setFact harus berupa objek { key, value }.');
    }
    const sf = obj.setFact as Record<string, unknown>;
    if (typeof sf.key !== 'string' || sf.key.trim().length === 0) {
      throw new BadRequestException('actionsJson.setFact.key wajib berupa string non-kosong.');
    }
    if (sf.value === undefined) {
      throw new BadRequestException('actionsJson.setFact.value wajib diisi.');
    }
  }

  if (obj.emitDefect !== undefined && typeof obj.emitDefect !== 'boolean') {
    throw new BadRequestException('actionsJson.emitDefect harus berupa boolean.');
  }

  if (obj.message !== undefined && typeof obj.message !== 'string') {
    throw new BadRequestException('actionsJson.message harus berupa string.');
  }

  if (obj.setVerdict !== undefined && obj.setVerdict !== null) {
    if (typeof obj.setVerdict !== 'string' || !ALLOWED_VERDICTS.has(obj.setVerdict)) {
      throw new BadRequestException(
        'actionsJson.setVerdict hanya boleh bernilai "PASS", "WARNING", atau "FAIL".',
      );
    }
  }

  if (!obj.setFact && obj.emitDefect !== true && !obj.setVerdict) {
    throw new BadRequestException(
      'actionsJson wajib memuat minimal salah satu aksi: setFact, emitDefect: true, atau setVerdict.',
    );
  }
}
