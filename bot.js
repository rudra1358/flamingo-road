/*
  bot.js: a robot that plays. It looks at the way through (see world.js) and presses the keys at the right moment.
  With it a computer can ride thousands of kilometres and find out whether the road is always fair.
*/
{
  const { JUMP, G } = Run;

  function bot(r) {
    const rows = r.world.rows;
    let i = 0;
    while (i < rows.length - 1 && rows[i].end + 0.75 < r.x) i++;
    const q = rows[i];
    if (!q || r.over) return;
    if (r.lane !== q.lane && r.t - (r.turned || -1) > 0.05) {
      r.turned = r.t;
      r.press(q.lane < r.lane ? 'left' : 'right');
    }
    if (r.flying) return;

    // the next thing to jump over or slide under
    const air = r.h > r.floor + 0.05;
    const rise = (0.95 * JUMP) / G; // jump this many seconds before
    let a = null;
    for (let j = i; j < Math.min(rows.length, i + 3); j++)
      if (rows[j].act === 'jump' || rows[j].act === 'duck') {
        a = rows[j];
        break;
      }
    if (!a) return;
    const mid =
      a.act === 'jump'
        ? a.x +
          Math.min(1, a.end - a.x) / 2 +
          (a.end - a.x > 1.6 && r.on !== 'road' ? (a.end - a.x) / 2 - 0.5 : 0)
        : a.x;
    if (a.act === 'jump') {
      if (!air && r.vy <= 0 && r.x < mid && r.x > mid - r.v * rise - 0.12) {
        r.press('up');
        r.aimed = a.x;
      } else if (air && r.aimed !== a.x && r.h > 0.6 && r.x > mid - r.v * (rise + 0.12)) r.press('down');
    }
    if (a.act === 'duck' && r.duck < 0.2 && r.x > a.x - r.v * 0.3 - 1 && r.x < a.x + 1) r.press('down');
  }
  Run.bot = bot;
}
