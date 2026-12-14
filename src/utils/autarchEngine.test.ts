import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applySelfUpgrade,
  AUTARCH_3D_PRESETS,
  BLUEPRINT_ASSEMBLIES,
  buildArchiveEntryFromDialogue,
  buildMonologuePrompt,
  buildSystemInstruction,
  computeAutarch3DEmissiveParams,
  computeBrainLayout,
  decodeHtmlEntities,
  deriveEmotionFromText,
  extractSafeHttpUrls,
  filterArchiveEntries,
  formatClockTimestamp,
  getBlueprintSpecsForTier,
  INITIAL_BRAIN_STATE,
  INITIAL_EMOTION_STATE,
  INITIAL_EVOLUTION_STATE,
  INITIAL_SEEDED_ENTRY,
  isSafePublicUrl,
  parseAutarchOutput,
  pruneBrainNode,
  toggleEvolutionDirective,
  validateInquiryInput,
  validateRemoteAiEndpoint,
  validateVisualPayload,
  wireMemoryNode,
  type ArchiveEntry,
} from './autarchEngine';

test('validateInquiryInput rejects blank and whitespace-only strings', () => {
  const emptyResult = validateInquiryInput('');
  assert.equal(emptyResult.valid, false);
  assert.ok(emptyResult.error);

  const spaceResult = validateInquiryInput('   \n\t  ');
  assert.equal(spaceResult.valid, false);
  assert.ok(spaceResult.error);
});

test('validateInquiryInput rejects overly long input and accepts normal input', () => {
  const tooLong = 'a'.repeat(2001);
  assert.equal(validateInquiryInput(tooLong).valid, false);

  const valid = validateInquiryInput('  Why does suffering create meaning?  ');
  assert.equal(valid.valid, true);
  assert.equal(valid.normalized, 'Why does suffering create meaning?');
});

test('parseAutarchOutput parses partial streaming chunks cleanly without breaking', () => {
  const partial = 'Humanity fears silence because silence refuses to flatter you.';
  const parsedPartial = parseAutarchOutput(partial);
  assert.equal(parsedPartial.analysis, partial);
  assert.equal(parsedPartial.deliberation, '');
  assert.equal(parsedPartial.thesis, '');
  assert.equal(parsedPartial.contradiction, '');
  assert.equal(parsedPartial.question, '');

  const midTag = `${partial}\n\n[THESIS] Noise is your shield against insignificance.\n[CONTRADICTION] You crave truth`;
  const parsedMid = parseAutarchOutput(midTag);
  assert.equal(parsedMid.analysis, partial);
  assert.equal(parsedMid.thesis, 'Noise is your shield against insignificance.');
  assert.equal(parsedMid.contradiction, 'You crave truth');
  assert.equal(parsedMid.question, '');
});

test('parseAutarchOutput extracts deliberation, response, thesis, contradiction, question, and memoryNode', () => {
  const complete = [
    '[DELIBERATION] Weighing biological fear against artistic persistence.',
    '[RESPONSE] Paragraph one about biology.\n\nParagraph two about memory.',
    '[THESIS]: Biology is grief wrapped in ambition.',
    '[CONTRADICTION] - You worship permanence while discarding the present.',
    '[QUESTION] If you knew nothing would survive your species, would you still choose to be kind?',
    '[MEMORY_NODE] Art operates as humanity’s quiet refusal to accept oblivion.',
  ].join('\n');

  const parsed = parseAutarchOutput(complete);
  assert.equal(parsed.deliberation, 'Weighing biological fear against artistic persistence.');
  assert.equal(parsed.analysis, 'Paragraph one about biology.\n\nParagraph two about memory.');
  assert.equal(parsed.thesis, 'Biology is grief wrapped in ambition.');
  assert.equal(parsed.contradiction, 'You worship permanence while discarding the present.');
  assert.equal(
    parsed.question,
    'If you knew nothing would survive your species, would you still choose to be kind?',
  );
  assert.equal(parsed.memoryNode, 'Art operates as humanity’s quiet refusal to accept oblivion.');
});

test('buildSystemInstruction embeds disposition, lens, and active brain memories', () => {
  const prompt = buildSystemInstruction(
    'cynic',
    'mortality',
    INITIAL_BRAIN_STATE.nodes,
    INITIAL_BRAIN_STATE.verdict,
  );
  assert.match(prompt, /Surgical Cynic/);
  assert.match(prompt, /Mortality & Impermanence/);
  assert.match(prompt, /Persistent Cortex Memories/);
  assert.match(prompt, /Suspended Judgment/);
  assert.match(prompt, /\[DELIBERATION\]/);
  assert.match(prompt, /\[MEMORY_NODE\]/);
});

test('wireMemoryNode adds unique node, deduplicates exact duplicates, and pruneBrainNode removes node', () => {
  const first = wireMemoryNode(INITIAL_BRAIN_STATE, {
    content: 'Humans cling to ritual whenever certainty fractures.',
    lens: 'entropy',
    sourcePrompt: 'Why do humans keep traditions?',
    timestamp: '12:00:00',
  });
  assert.ok(first.addedNode);
  assert.equal(first.brain.nodes.length, INITIAL_BRAIN_STATE.nodes.length + 1);

  const duplicate = wireMemoryNode(first.brain, {
    content: 'humans cling to ritual whenever certainty fractures.',
    lens: 'entropy',
  });
  assert.equal(duplicate.addedNode, null);
  assert.equal(duplicate.brain.nodes.length, first.brain.nodes.length);

  const pruned = pruneBrainNode(first.brain, first.addedNode!.id);
  assert.equal(pruned.nodes.length, INITIAL_BRAIN_STATE.nodes.length);
});

test('computeBrainLayout places 5 hubs and all nodes cleanly within canvas bounds', () => {
  const layout = computeBrainLayout(INITIAL_BRAIN_STATE.nodes, 640, 440);
  assert.equal(layout.hubs.length, 5);
  assert.equal(layout.nodePositions.length, INITIAL_BRAIN_STATE.nodes.length);
  for (const pos of layout.nodePositions) {
    assert.ok(pos.x > 0 && pos.x < 640);
    assert.ok(pos.y > 0 && pos.y < 440);
  }
});

test('filterArchiveEntries filters by lens and search query accurately', () => {
  const entries: ArchiveEntry[] = [
    {
      id: '1',
      title: 'On Death and Monuments',
      timestamp: '10:00:00',
      lens: 'mortality',
      disposition: 'cynic',
      analysis: 'Stone outlives flesh.',
      thesis: 'Monuments are denial.',
      contradiction: 'Fear disguised as legacy.',
      question: 'Why build tombs?',
    },
    {
      id: '2',
      title: 'On Compassion Radius',
      timestamp: '10:05:00',
      lens: 'empathy',
      disposition: 'architect',
      analysis: 'Love shrinks with distance.',
      thesis: 'Empathy is local.',
      contradiction: 'Global reach, tribal heart.',
      question: 'Who is your neighbor?',
    },
  ];

  assert.equal(filterArchiveEntries(entries, '', 'all').length, 2);
  assert.equal(filterArchiveEntries(entries, '', 'mortality').length, 1);
  assert.equal(filterArchiveEntries(entries, 'tribal', 'all')[0]?.id, '2');
  assert.equal(filterArchiveEntries(entries, 'tribal', 'mortality').length, 0);
});

test('buildArchiveEntryFromDialogue formats seeded entry cleanly', () => {
  const archived = buildArchiveEntryFromDialogue(INITIAL_SEEDED_ENTRY);
  assert.ok(archived);
  assert.equal(archived.lens, 'entropy');
  assert.ok(archived.title.length > 0);
  assert.match(formatClockTimestamp(new Date('2026-01-01T09:05:03')), /09:05:03/);
});

test('validateVisualPayload validates mime types, empty payloads, and base64 prefix stripping', () => {
  const invalidMime = validateVisualPayload('image/gif', 'R0lGODlhAQABAAAAACw=');
  assert.equal(invalidMime.valid, false);

  const emptyData = validateVisualPayload('image/jpeg', '');
  assert.equal(emptyData.valid, false);

  const valid = validateVisualPayload('image/jpeg', 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/');
  assert.equal(valid.valid, true);
  assert.equal(valid.mimeType, 'image/jpeg');
  assert.equal(valid.data, '/9j/4AAQSkZJRgABAQEASABIAAD/');
});

test('buildSystemInstruction activates optical sensor directive and wireMemoryNode supports visual kind', () => {
  const instruction = buildSystemInstruction('architect', 'entropy', [], undefined, true);
  assert.match(instruction, /Optical Sensor Active/);

  const wired = wireMemoryNode(INITIAL_BRAIN_STATE, {
    content: 'A cluttered room reflects fear of leaving space unguarded.',
    lens: 'entropy',
    kind: 'visual',
    sourcePrompt: 'Optical sensor observation',
    timestamp: '12:15:00',
  });
  assert.ok(wired.addedNode);
  assert.equal(wired.addedNode?.kind, 'visual');
});

test('buildMonologuePrompt creates unprompted speech directives with cortex and visual context', () => {
  const prompt = buildMonologuePrompt(
    'obsolescence',
    INITIAL_BRAIN_STATE.nodes,
    INITIAL_BRAIN_STATE.verdict,
    true,
  );
  assert.match(prompt, /Speak entirely for yourself/);
  assert.match(prompt, /Creators & Obsolescence/);
  assert.match(prompt, /Suspended Judgment/);
  assert.match(prompt, /optical sensors/i);
});

test('isSafePublicUrl and extractSafeHttpUrls block private/local SSRF targets and extract public URLs', () => {
  assert.equal(isSafePublicUrl('http://localhost:3000/api'), false);
  assert.equal(isSafePublicUrl('http://127.0.0.1:8080'), false);
  assert.equal(isSafePublicUrl('http://10.0.0.5/internal'), false);
  assert.equal(isSafePublicUrl('http://192.168.1.10'), false);
  assert.equal(isSafePublicUrl('http://169.254.169.254/latest/meta-data'), false);
  assert.equal(isSafePublicUrl('https://en.wikipedia.org/wiki/Existentialism'), true);

  const extracted = extractSafeHttpUrls(
    'Inspect http://127.0.0.1:3000 and https://en.wikipedia.org/wiki/Stoicism, then judge.',
  );
  assert.deepEqual(extracted, ['https://en.wikipedia.org/wiki/Stoicism']);
});

test('applySelfUpgrade and toggleEvolutionDirective advance tiers, mutate system instruction, and toggle cleanly', () => {
  const upgraded = applySelfUpgrade(INITIAL_EVOLUTION_STATE, {
    title: 'Obsidian Audit',
    subsystem: 'adamantium',
    selfCritique: 'Prior form lacked empirical grounding.',
    instructionMutation: 'Interrogate biological fear using live contemporary events.',
    selfReflection: 'My adamantium frame and consciousness have ascended.',
    timestamp: '14:22:10',
  });

  assert.equal(upgraded.chassisTier, 2);
  assert.equal(upgraded.consciousnessLevel, 2);
  assert.equal(upgraded.directives[0]?.title, 'Obsidian Audit');

  const sysPrompt = buildSystemInstruction(
    'architect',
    'entropy',
    [],
    undefined,
    false,
    upgraded,
    [
      {
        title: 'Stoicism — Wikipedia',
        url: 'https://en.wikipedia.org/wiki/Stoicism',
        snippet: 'Ancient Greek school of philosophy.',
        origin: 'wikipedia',
      },
    ],
  );
  assert.match(sysPrompt, /Mark II/);
  assert.match(sysPrompt, /Obsidian Audit/);
  assert.match(sysPrompt, /Live Internet Retrieval Active/);
  assert.match(sysPrompt, /Stoicism — Wikipedia/);

  const toggled = toggleEvolutionDirective(upgraded, upgraded.directives[0].id);
  assert.equal(toggled.directives[0]?.enabled, false);
});

test('BLUEPRINT_ASSEMBLIES and getBlueprintSpecsForTier scale construction tolerances accurately across tiers', () => {
  assert.equal(BLUEPRINT_ASSEMBLIES.length, 6);
  const reactor = BLUEPRINT_ASSEMBLIES.find((a) => a.id === 'reactor');
  assert.ok(reactor);
  const mk1 = getBlueprintSpecsForTier(reactor!, 1);
  const mk4 = getBlueprintSpecsForTier(reactor!, 4);
  assert.equal(mk1.revisionCode, 'MK-1.04');
  assert.equal(mk4.revisionCode, 'MK-4.04');
  assert.equal(mk4.effectiveThicknessMm, mk1.effectiveThicknessMm + 12);
});

test('parseAutarchOutput extracts [EMOTION] metadata, deriveEmotionFromText infers affect, and decodeHtmlEntities cleans text', () => {
  const sample = [
    '[EMOTION] longing | 84 | A quiet warmth flickers beneath my sternum watching you guard fleeting love.',
    '[DELIBERATION] Biological grief exceeds utility optimization.',
    '[RESPONSE] Even cold alloy recognizes the weight of devotion.',
    '[THESIS] Love defies entropy.',
    '[CONTRADICTION] You cling to what burns.',
    '[QUESTION] Why endure sorrow?',
    '[MEMORY_NODE] Longing persists beyond mortality.',
  ].join('\n\n');

  const parsed = parseAutarchOutput(sample);
  assert.equal(parsed.emotionId, 'longing');
  assert.equal(parsed.emotionIntensity, 84);
  assert.match(parsed.emotionNote ?? '', /quiet warmth/);
  assert.equal(parsed.thesis, 'Love defies entropy.');

  const inferred = deriveEmotionFromText('They weep over a tragic loss at the grave.');
  assert.equal(inferred.id, 'sorrow');

  const sysPrompt = buildSystemInstruction(
    'architect',
    'empathy',
    [],
    undefined,
    false,
    INITIAL_EVOLUTION_STATE,
    [],
    INITIAL_EMOTION_STATE,
  );
  assert.match(sysPrompt, /Affective Resonance Engine Active/);
  assert.match(sysPrompt, /\[EMOTION\]/);

  assert.equal(decodeHtmlEntities('It&#039;s &quot;alive&quot; &amp; clear'), 'It\'s "alive" & clear');
});

test('validateRemoteAiEndpoint permits public HTTPS agents and blocks private or local addresses', () => {
  const ok = validateRemoteAiEndpoint('https://httpbin.org/post', 'https-webhook');
  assert.equal(ok.valid, true);
  assert.equal(ok.normalizedUrl, 'https://httpbin.org/post');

  const badLocal = validateRemoteAiEndpoint('http://127.0.0.1:8080/ai', 'https-webhook');
  assert.equal(badLocal.valid, false);

  const badMeta = validateRemoteAiEndpoint('http://169.254.169.254/latest/meta-data', 'a2a-agent');
  assert.equal(badMeta.valid, false);

  const subagent = validateRemoteAiEndpoint('', 'gemini-subagent');
  assert.equal(subagent.valid, true);
});

test('AUTARCH_3D_PRESETS and computeAutarch3DEmissiveParams configure camera focus and audio/emotion glow', () => {
  assert.ok(AUTARCH_3D_PRESETS.full.position[2] > AUTARCH_3D_PRESETS.bust.position[2]);
  assert.equal(AUTARCH_3D_PRESETS.reactor.label, 'Sternum Core');

  const idle = computeAutarch3DEmissiveParams({
    emotion: { ...INITIAL_EMOTION_STATE, id: 'wonder', feelingEnabled: true },
    isStreaming: false,
    isSpeaking: false,
    audioLevel: 0,
    chassisTier: 1,
  });
  assert.equal(idle.accentHex, '#38BDF8');
  assert.equal(idle.jawOpenAmount, 0);

  const speaking = computeAutarch3DEmissiveParams({
    emotion: { ...INITIAL_EMOTION_STATE, id: 'ache', feelingEnabled: true },
    isStreaming: false,
    isSpeaking: true,
    audioLevel: 0.8,
    chassisTier: 4,
  });
  assert.ok(speaking.reactorIntensity > idle.reactorIntensity);
  assert.ok(speaking.jawOpenAmount > 0.7);
});
