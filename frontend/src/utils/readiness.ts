export interface ReadinessInput {
  openTensionsCount: number;
  openP0Count: number;
  missingFieldsCount: number;
  openVagueTermsCount: number;
}

export interface ReadinessDeduction {
  label: string;
  points: number;
}

export interface ReadinessResult {
  score: number;
  deductions: ReadinessDeduction[];
  statusLabel: 'Ready to lock' | 'Almost ready' | 'Needs review';
}

export function computeReadinessScore({
  openTensionsCount,
  openP0Count,
  missingFieldsCount,
  openVagueTermsCount,
}: ReadinessInput): ReadinessResult {
  const deductions: ReadinessDeduction[] = [];

  if (openTensionsCount > 0) {
    deductions.push({
      label: `${openTensionsCount} open tension${openTensionsCount === 1 ? '' : 's'}`,
      points: openTensionsCount * 12,
    });
  }
  if (openP0Count > 0) {
    deductions.push({
      label: `${openP0Count} unresolved P0 question${openP0Count === 1 ? '' : 's'}`,
      points: openP0Count * 10,
    });
  }
  if (missingFieldsCount > 0) {
    deductions.push({
      label: `${missingFieldsCount} TBC field${missingFieldsCount === 1 ? '' : 's'}`,
      points: missingFieldsCount * 8,
    });
  }
  if (openVagueTermsCount > 0) {
    deductions.push({
      label: `${openVagueTermsCount} vague term${openVagueTermsCount === 1 ? '' : 's'}`,
      points: openVagueTermsCount * 4,
    });
  }

  const totalDeduction = deductions.reduce((acc, d) => acc + d.points, 0);
  const score = Math.max(0, Math.min(100, 100 - totalDeduction));
  const statusLabel =
    score >= 80 ? 'Ready to lock' : score >= 50 ? 'Almost ready' : 'Needs review';

  return { score, deductions, statusLabel };
}
