export const REFINE_ACTIONS = [
  { id: 'shorten', label: 'Shorten', instruction: 'Shorten it to the essential visual details. Keep every character name, location and key action.' },
  { id: 'camera', label: 'Add camera & lens', instruction: 'Add precise camera, lens, framing and movement details without changing the story beats.' },
  { id: 'cinematic', label: 'More cinematic', instruction: 'Make it more cinematic: richer lighting, atmosphere, color and composition, while keeping the same action and characters.' },
  { id: 'cast', label: 'Match cast', needsCast: true, instruction: 'Rewrite it so every character and location uses exactly the descriptions in the cast notes, consistent in every detail.' },
  { id: 'clarity', label: 'Fix clarity', instruction: 'Fix grammar and ambiguity. Make each sentence concrete and visual so an AI generator cannot misread it.' },
  { id: 'custom', label: 'Custom…', custom: true, instruction: '' }
];

export function getRefineAction(id) {
  return REFINE_ACTIONS.find((action) => action.id === id) || null;
}

export function buildRefineRequest(actionId, promptText, { castBlock = '', custom = '' } = {}) {
  const action = getRefineAction(actionId);
  const prompt = String(promptText || '').trim();
  if (!action || !prompt) return null;
  const instruction = action.custom ? String(custom || '').trim() : action.instruction;
  if (!instruction) return null;
  if (action.needsCast && !String(castBlock || '').trim()) return null;
  const lines = [
    'You are helping me refine a prompt for an AI video or image generator.',
    '',
    'PROMPT:',
    '"""',
    prompt,
    '"""'
  ];
  if (String(castBlock || '').trim()) lines.push('', String(castBlock).trim());
  lines.push('', `TASK: ${instruction}`, '', 'Return ONLY the revised prompt as plain text, with no preface, no quotes and no explanation.');
  return lines.join('\n');
}

const LEAD_IN = /^(sure|certainly|of course|absolutely|here(?:'|’)?s|here is|here are|revised prompt|updated prompt|refined prompt)[^\n]*:\s*\n+/i;
const TRAIL_OUT = /\n+\s*(let me know|feel free|i can also|would you like|hope this|want me to)[^\n]*$/i;

export function cleanReply(text) {
  let out = String(text || '').replace(/\r\n/g, '\n').trim();
  if (!out) return '';
  const fence = out.match(/^```[a-z]*\n([\s\S]*?)\n```$/i);
  if (fence) out = fence[1].trim();
  out = out.replace(LEAD_IN, '').replace(TRAIL_OUT, '').trim();
  const quoted = out.match(/^["“]([\s\S]*)["”]$/);
  if (quoted && !/["“”]/.test(quoted[1])) out = quoted[1].trim();
  return out;
}
