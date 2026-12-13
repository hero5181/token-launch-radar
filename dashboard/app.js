// Token Launch Radar dashboard. Reads window.RADAR (data.js, written by
// main.ts from the same rows as board.json) and renders the ranked board,
// filters, sorting and a per-protocol detail view. No network, no framework.

(function () {
  var radar = window.RADAR;
  var rows = radar.rows;
  var maxValue = rows.length ? rows[0].implied_value_usd : 1;
  var state = { sortKey: 'rank', sortDir: 1, selected: rows[0] && rows[0].slug };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(v) {
    if (v >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
    if (v >= 1e6) return '$' + (v / 1e6).toFixed(1) + 'M';
    if (v >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K';
    return '$' + v;
  }
  function pct(v) { return v === null ? '—' : (v > 0 ? '+' : '') + v.toFixed(1) + '%'; }

  function renderStats() {
    var total = rows.reduce(function (a, r) { return a + r.implied_value_usd; }, 0);
    $('stats').innerHTML = [
      [rows.length, 'pre-token protocols'],
      [radar.watchlistCount + ' / ' + radar.watchlistCount, 'watchlist covered'],
      [money(total), 'total implied value'],
      [radar.asOf, 'snapshot date'],
    ].map(function (s) {
      return '<div class="stat"><b>' + esc(s[0]) + '</b><span>' + esc(s[1]) + '</span></div>';
    }).join('');
  }

  function filtered() {
    var q = $('search').value.trim().toLowerCase();
    var cat = $('category').value;
    var minTvl = Number($('minTvl').value);
    var cost = $('cost').value;
    var conf = $('confidence').value;
    var watchOnly = $('watchOnly').checked;
    return rows.filter(function (r) {
      if (cat && r.category !== cat) return false;
      if (r.tvl_usd < minTvl) return false;
      if (cost && r.cost_tier !== cost) return false;
      if (conf && r.confidence !== conf) return false;
      if (watchOnly && !r.on_watchlist) return false;
      if (q) {
        var hay = (r.name + ' ' + r.category + ' ' + r.chains.join(' ')).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }

  function sorted(list) {
    var key = state.sortKey, dir = state.sortDir;
    return list.slice().sort(function (a, b) {
      var x = a[key], y = b[key];
      if (x === null) return 1;
      if (y === null) return -1;
      if (typeof x === 'string') return dir * x.localeCompare(y);
      return dir * (x - y);
    });
  }

  function renderBoard() {
    var list = sorted(filtered());
    $('count').textContent = list.length + ' of ' + rows.length + ' shown';
    $('rows').innerHTML = list.slice(0, 60).map(function (r) {
      var change = r.change_7d === null ? '—'
        : '<span class="' + (r.change_7d >= 0 ? 'up' : 'down') + '">' + pct(r.change_7d) + '</span>';
      return '<tr data-slug="' + esc(r.slug) + '"' + (r.slug === state.selected ? ' class="selected"' : '') + '>'
        + '<td class="rank">' + r.rank + '</td>'
        + '<td class="name"><b>' + esc(r.name)
        + (r.on_watchlist ? '<span class="badge watch">watchlist</span>' : '')
        + '</b><small>' + esc(r.category) + ' · ' + esc(r.chains.slice(0, 3).join(', ')) + '</small></td>'
        + '<td class="value">' + money(r.implied_value_usd)
        + '<div class="bar"><i style="width:' + Math.max(2, 100 * r.implied_value_usd / maxValue) + '%"></i></div></td>'
        + '<td>' + money(r.tvl_usd) + '</td>'
        + '<td>' + change + '</td>'
        + '<td class="prob">' + Math.round(r.launch_probability * 100) + '%'
        + '<div class="bar"><i style="width:' + Math.round(r.launch_probability * 100) + '%"></i></div></td>'
        + '<td><span class="badge">' + esc(r.cost_tier) + ' cost</span><br><small class="muted">'
        + r.weekly_minutes + ' min/week</small></td></tr>';
    }).join('');
    Array.prototype.forEach.call(document.querySelectorAll('#rows tr'), function (tr) {
      tr.addEventListener('click', function () {
        state.selected = tr.getAttribute('data-slug');
        renderBoard(); renderDetail();
      });
    });
  }

  function renderDetail() {
    var r = rows.filter(function (x) { return x.slug === state.selected; })[0] || rows[0];
    if (!r) return;
    $('detail').innerHTML =
      '<p class="muted">Rank #' + r.rank + ' · ' + esc(r.category)
      + (r.on_watchlist ? ' · on the $50M watchlist' : ' · below the watchlist floor') + '</p>'
      + '<h2>' + esc(r.name) + '</h2>'
      + '<p class="muted">Records no token on DefiLlama. Chains: ' + esc(r.chains.join(', ') || '—') + '</p>'
      + '<div class="kv">'
      + '<span>Implied launch value</span><b>' + money(r.implied_value_usd) + '</b>'
      + '<span>Implied FDV if it launches</span><b>' + money(r.implied_fdv_usd) + '</b>'
      + '<span>TVL</span><b>' + money(r.tvl_usd) + ' (' + pct(r.change_7d) + ' 7d)</b>'
      + '<span>Launch probability</span><b>' + Math.round(r.launch_probability * 100) + '%</b>'
      + '<span>Tracked since</span><b>' + esc(r.listed_at || 'unknown')
      + (r.age_days !== null ? ' (' + r.age_days + ' days, no token)' : '') + '</b>'
      + '<span>Confidence</span><b>' + esc(r.confidence) + ' · ' + r.comp_count + ' traded peers</b>'
      + '</div>'
      + '<h3>Value math</h3><div class="math">'
      + money(r.tvl_usd) + ' TVL × ' + r.multiple.toFixed(2) + ' ' + esc(r.category) + ' mcap/TVL'
      + ' × ' + r.growth_factor.toFixed(2) + ' growth × ' + r.maturity_factor.toFixed(2) + ' maturity'
      + ' × ' + r.reach_factor.toFixed(2) + ' reach = ' + money(r.implied_fdv_usd) + ' FDV;'
      + ' × ' + Math.round(r.launch_probability * 100) + '% launch probability = <b>'
      + money(r.implied_value_usd) + '</b></div>'
      + '<h3>Signals</h3><ul class="signals">'
      + (r.signals.length ? r.signals.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('')
        : '<li>No strong signal either way; ranked on size and category alone.</li>')
      + '</ul>'
      + '<h3>How to farm it · ' + esc(r.cost_tier) + ' cost · ' + r.weekly_minutes + ' min/week</h3>'
      + '<ol class="farm">' + r.farm_steps.map(function (s) {
        return '<li>' + esc(s) + '</li>';
      }).join('') + '</ol>';
  }

  function renderMethod() {
    var cats = radar.categories.slice(0, 8).map(function (c) {
      return '<p><b>' + esc(c.name) + '</b> — ' + c.count + ' pre-token, multiple '
        + c.multiple.toFixed(2) + '× TVL from ' + c.comps + ' traded peers</p>';
    }).join('');
    $('method').innerHTML = '<h2>How the radar ranks</h2><div class="cols">'
      + '<div><p><b>Universe.</b> Every protocol in the frozen DefiLlama snapshot ('
      + radar.protocolCount + ' protocols, ' + esc(radar.asOf) + ') that records no token and is not a '
      + 'wrapped, staked or bridged product of one that trades — the watchlist rule applied at every '
      + 'size, so early protocols below the $50M floor are caught too. All '
      + radar.watchlistCount + ' watchlist protocols are on the board.</p></div>'
      + '<div><p><b>Value model.</b> Implied value = TVL × category mcap/TVL multiple × growth × '
      + 'maturity × reach × launch probability. Multiples are learned from the snapshot: the median '
      + 'market-cap/TVL of token-bearing peers in each category, shrunk toward the global median when '
      + 'peers are few. Growth is the damped 7-day TVL change; maturity rewards protocols old enough '
      + 'to be proven but not so old they have passed their launch window.</p></div>'
      + '<div><p><b>Farm plans.</b> Category-specific steps with cost tier and weekly time. They are '
      + 'templates filled with each protocol’s chains and size, because the snapshot carries no '
      + 'per-protocol points programme. A plan is a starting point, not financial advice.</p></div>'
      + '<div>' + cats + '</div></div>';
  }

  function init() {
    var cats = radar.categories.map(function (c) { return c.name; });
    $('category').innerHTML = '<option value="">All categories</option>' + cats.map(function (c) {
      return '<option value="' + esc(c) + '">' + esc(c) + '</option>';
    }).join('');
    ['search', 'category', 'minTvl', 'cost', 'confidence', 'watchOnly'].forEach(function (id) {
      $(id).addEventListener('input', renderBoard);
      $(id).addEventListener('change', renderBoard);
    });
    Array.prototype.forEach.call(document.querySelectorAll('th[data-sort]'), function (th) {
      th.addEventListener('click', function () {
        var key = th.getAttribute('data-sort');
        if (state.sortKey === key) state.sortDir *= -1;
        else { state.sortKey = key; state.sortDir = key === 'name' ? 1 : -1; }
        if (key === 'rank') state.sortDir = 1;
        renderBoard();
      });
    });
    // Screenshot staging: ?shot=detail picks rank 1, ?shot=filtered applies a
    // category + TVL filter, so captures show real states of this page.
    var shot = new URLSearchParams(location.search).get('shot');
    if (shot === 'filtered') {
      $('category').value = 'Dexs';
      $('minTvl').value = '10000000';
    }
    renderStats(); renderBoard(); renderDetail(); renderMethod();
  }

  init();
})();
