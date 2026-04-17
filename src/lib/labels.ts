const ACTION_VERBS: Record<string, string> = {
  'ごはん': 'あげたよ',
  'おやつ': 'あげたよ',
  '薬': 'あげたよ',
  'おくすり': 'あげたよ',
  '水': 'あげたよ',
  'お水': 'あげたよ',
};

export function getActionLabel(catName: string): string {
  const verb = ACTION_VERBS[catName];
  if (verb) return `${catName}${verb}`;
  return `${catName}やったよ`;
}
