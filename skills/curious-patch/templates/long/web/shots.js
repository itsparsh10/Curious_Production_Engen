// Write this AFTER the voice is aligned (STAGE=align make.sh <episode> kokoro): one BLOCK per scene of plan.json.
// See engine2/test/story_short/shots.js (9:16) and engine2/test/story_long/shots.js (16:9) for complete examples.
const A = (id, o) => ACT.make(id, Object.assign({ gesture: false, speaks: 'auto' }, o));
const CD = CAMDIR, BR = SPOTS('bedroom');
BLOCK('S1', 'FIRST SCENE', 3, a => {
  const pip = A('pip', { x: BR.center[0], y: BR.center[1], face: 'happy', looks: [[0, 'cam']], do: [[0, 'idle']] });
  return { lines: [[0, .2]], shots: [[0, 3, () => ({ set: 'bedroom', actors: [pip], cam: CD.shot('dialogue', { actors: [pip], t0: 0, t1: 3 }) }), { sub: 'first beat' }]] };
});
const SHOTS = STORY.shots, CUES = STORY.cues, MUSIC = [[0, 'happy']];
if (typeof window !== 'undefined') { window.SUITE = STORY.suite; window.VOICE_AT = STORY.voiceAt; }
