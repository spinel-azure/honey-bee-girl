// STAGE 05 調整用。seconds は縦穴に飛び込むまでの秒数、scroll は px/秒。
// waves は回廊ごとの開始から秒数順に指定。空なら移動のみ。
// 例（既存の小型機で仮配置） waves: [{ at: 1, kind: 0, lanes: [100,270,440] }]
// kind は 0 または 1。縦穴突入時には残った敵と弾を消去する。
const HIVE_ROUTE = {
  startPower: 4,
  // V字編隊。at は登場秒、spacing は左右の間隔、rise は1列ごとの高低差。
  // cages は回廊に入ってからの出現秒と鎖の中心X。1つの鳥かごに1匹。
  cageHp: 8,
  opening: { seconds: 12, scroll: 175, cages: [{at:3.8,x:99},{at:5.25,x:441}], waves: [
    { at: 1.2, formation: 'hornetV', spacing: 60, rise: 89 }
  ] },
  guard: { hp: 30, size: 96, radius: 28, points: 600 },
  underground: { seconds: 9.85, scroll: 175, cages: [{at:0,x:441},{at:1.45,x:99},{at:2.9,x:441,recovery:true}], waves: [] },

  // 再戦順。各方向に最低1人。上昇区間の最後にブルーメと再戦。
  descent: ['claris', 'ace'],
  ascent: ['weaver', 'blume'],
  diveSeconds: 3,
  // 真クイーン撃破後。ジェム回収、六角形の出口を通過、空の玉座を見せる時間（秒）
  homecoming: { collect: 1.35, fly: 2.65, linger: 1.65 },
  battleSpeed: 0.6, // 通常降下速度に対する倍率

  // 各補給時にショットも最大まで回復
  betweenBosses: { enabled: false, hp: 2, bombs: 1 },
  afterShaft: { enabled: false, hp: 4, bombs: 2 },
  // Panel impacts [seconds, x, y] relative to the awakening and the title strip.
  panel: { hits: [[4.03,104,57],[4.21,440,72],[4.37,270,38]], shatter:4.61 },
  awakening: { enabled: false, hp: 3, bombs: 2 }
};
if (typeof module !== 'undefined') module.exports = HIVE_ROUTE;
