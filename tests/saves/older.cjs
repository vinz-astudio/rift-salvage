// A diner from before the first levels were paced (v14.32): it has every system from the start. For tests that look at one of those systems.
module.exports = (state, D) => { delete state.paced; state.open.feats = [...new Set([...state.open.feats, ...D.PACED_FEATURES])]; return state; };
