// Preserve the course score. Only a pickup taken at capacity converts to points.
// Use a snapshot so previews and aborted runs never modify the main Game.
function settleSkyRewards(source, maxHp, result) {
  let {hp, bombs} = source;
  let supplyBonus = 0;
  for (let i=0; i<result.supplies.HP; i++) {
    if (hp >= maxHp) supplyBonus += 50000;
    else hp = Math.min(maxHp, hp + 5);
  }
  for (let i=0; i<result.supplies.BOMB; i++) {
    if (bombs >= 3) supplyBonus += 10000;
    else bombs++;
  }
  return Object.freeze({hp, bombs, supplyBonus, score:result.score + supplyBonus});
}
if (typeof module !== 'undefined') module.exports = settleSkyRewards;
