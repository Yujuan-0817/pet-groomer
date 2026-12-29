// Progress is kept in this browser (or in the installed app).
const KEY = 'janes-playground-v1';
export const S = { v: 1, t: 0, coins: 0, stars: 0, groomed: 0, tools: {}, decor: [], acc: ['bow', 'bandana', 'collar'], album: [], opts: { fx: true, music: true }, queue: [], seen: {} };
const adopt = o => { if (o && o.v === 1) for (const k in S) if (o[k] !== undefined) S[k] = o[k]; };
try { adopt(JSON.parse(localStorage.getItem(KEY))); } catch { }
export function save() { S.t = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { } }
