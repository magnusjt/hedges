// What happens in the garden, told to whoever wants to know (sound).
const ears = new Map();
export function on(name, f) { if (!ears.has(name)) ears.set(name, new Set()); ears.get(name).add(f); return () => ears.get(name).delete(f); }
export function emit(name, detail = {}) { for (const f of ears.get(name) ?? []) try { f(detail); } catch (e) { console.warn(e); } }
