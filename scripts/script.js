
//  APP STATE  the data we collect from the user
var state = {
  income: 0,
  userName: '',
  itemName: '',
  itemCost: 0,
  category: 'tech',
  usesPerYear: 24,
  selectedHorizons: [5, 10],
};

var history    = [];    // last 5 purchases the user analyzed
var absurdMode = false; 
var lastHypeIdx = -1;   // remember the last hype script so we don't repeat it

//  LOCAL STORAGE  save and restore income between sessions
var STORAGE_KEY = 'spendsmart_user';

function saveToStorage() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      income:   state.income,
      userName: state.userName,
    }));
  } catch (e) { /* storage unavailable — fail silently */ }
}

function loadFromStorage() {
  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    var saved = JSON.parse(raw);
    if (saved.income && saved.income > 0) {
      document.getElementById('income').value = saved.income;

      // trigger the wage hint so it appears right away
      var hint = document.getElementById('wageHint');
      hint.textContent = '≈ $' + (saved.income / 160).toFixed(2) + ' per hour  ·  $' + (saved.income / 8 / 20).toFixed(2) + ' per minute';
      
      // show a small "welcome back" note under the field
      hint.textContent = '👋 Welcome back! We remembered your income — ≈ $' + (saved.income / 160).toFixed(2) + '/hr';
    }
    if (saved.userName) {
      document.getElementById('userName').value = saved.userName;
    }
  } catch (e) { /* storage unavailable — fail silently */ }
}

// Run on page load
loadFromStorage();

//  INCOME HINT  show hourly rate as the user types
document.getElementById('income').addEventListener('input', function () {
  var v = parseFloat(this.value);
  if (v > 0) {
    document.getElementById('wageHint').textContent =
      '≈ $' + (v / 160).toFixed(2) + ' per hour  ·  $' + (v / 8 / 20).toFixed(2) + ' per minute';
  } else {
    document.getElementById('wageHint').textContent = '';
  }
});



//  USES SLIDER keep the big number in sync
document.getElementById('usesSlider').addEventListener('input', function () {
  state.usesPerYear = parseInt(this.value);
  document.getElementById('usesDisplay').textContent = state.usesPerYear;

  // also update the results-panel slider if it exists
  var cpuSlider = document.getElementById('cpuSlider');
  if (cpuSlider) cpuSlider.value = state.usesPerYear;
});

// shortcut tick labels below the slider
function setUses(n) {
  document.getElementById('usesSlider').value = n;
  state.usesPerYear = n;
  document.getElementById('usesDisplay').textContent = n;
  var cpuSlider = document.getElementById('cpuSlider');
  if (cpuSlider) cpuSlider.value = n;
}

//  HORIZON BUTTONS pick one or more but at least one
document.querySelectorAll('.horizon-btn').forEach(function (btn) {
  btn.addEventListener('click', function () {
    btn.classList.toggle('sel');
    var selected = [];
    document.querySelectorAll('.horizon-btn.sel').forEach(function (b) {
      selected.push(parseInt(b.dataset.years));
    });
    if (selected.length === 0) {
      btn.classList.add('sel');
      selected.push(parseInt(btn.dataset.years));
    }
    state.selectedHorizons = selected;
  });
});

//  CATEGORY BUTTONS only one active at a time
document.querySelectorAll('.cat').forEach(function (btn) {
  btn.addEventListener('click', function () {
    document.querySelectorAll('.cat').forEach(function (b) { b.classList.remove('active'); });
    btn.classList.add('active');
    state.category = btn.dataset.cat;
  });
});

//  ENTER KEY SHORTCUTS
document.getElementById('income').addEventListener('keydown',   function (e) { if (e.key === 'Enter') goStep(2); });
document.getElementById('userName').addEventListener('keydown', function (e) { if (e.key === 'Enter') goStep(2); });
document.getElementById('itemName').addEventListener('keydown', function (e) { if (e.key === 'Enter') document.getElementById('itemCost').focus(); });
document.getElementById('itemCost').addEventListener('keydown', function (e) { if (e.key === 'Enter') goStep(3); });

//  STEP NAVIGATION
function goStep(n) {
  // validate step 1
  if (n === 2) {
    var inc = parseFloat(document.getElementById('income').value);
    if (!inc || inc <= 0) { shake('income'); toast('Enter a valid monthly income'); return; }
    state.income   = inc;
    state.userName = document.getElementById('userName').value.trim();
    saveToStorage();
  }
  // validate step 2
  if (n === 3) {
    var name = document.getElementById('itemName').value.trim();
    var cost = parseFloat(document.getElementById('itemCost').value);
    if (!name)          { shake('itemName'); toast('What are you buying?');  return; }
    if (!cost || cost <= 0) { shake('itemCost'); toast('Enter the item cost'); return; }
    state.itemName = name;
    state.itemCost = cost;
  }

  // hide all steps show the right one
  document.querySelectorAll('.step').forEach(function (s) { s.classList.add('hidden'); });
  document.getElementById('step' + n).classList.remove('hidden');

  // update progress bar width
  var widths = ['', '33.33%', '66.66%', '100%'];
  document.getElementById('progressFill').style.width = widths[n];

  // update step dots
  for (var i = 1; i <= 3; i++) {
    var dot = document.getElementById('ps' + i);
    dot.classList.remove('active', 'done');
    if (i < n)   dot.classList.add('done');
    if (i === n) dot.classList.add('active');
  }
}



//  SHAKE jiggle a field red when validation fails
function shake(id) {
  var el = document.getElementById(id);
  el.style.borderColor = '#ff6b6b';
  if (!document.getElementById('shakeCSS')) {
    var style = document.createElement('style');
    style.id = 'shakeCSS';
    style.textContent = '@keyframes shake { 0%,100%{transform:translateX(0)} 20%{transform:translateX(-6px)} 60%{transform:translateX(6px)} }';
    document.head.appendChild(style);
  }
  el.style.animation = 'shake 0.4s ease';
  setTimeout(function () { el.style.borderColor = ''; el.style.animation = ''; }, 700);
}

// small popup message at the bottom
function toast(msg) {
  var t = document.getElementById('toast');
  t.classList.remove('hidden');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(function () {
    t.classList.remove('show');
    setTimeout(function () { t.classList.add('hidden'); }, 300);
  }, 2400);
}

//  CURRENCY API fetch live exchange rates
async function fetchCurrencies(costInUSD) {
  var strip = document.getElementById('currencyStrip');
  strip.classList.remove('hidden');
  strip.innerHTML = '<div class="currency-item">🌍 Fetching live exchange rates...</div>';
  try {
    var response = await fetch('https://open.er-api.com/v6/latest/USD');
    if (!response.ok) throw new Error('API failed');
    var data = await response.json();
    var eur = (costInUSD * data.rates.EUR).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    var gbp = (costInUSD * data.rates.GBP).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    var jpy = (costInUSD * data.rates.JPY).toLocaleString(undefined, { maximumFractionDigits: 0 });
    strip.innerHTML =
      '<div class="currency-item">🇪🇺 EUR: <span>€' + eur + '</span></div>' +
      '<div class="currency-item">🇬🇧 GBP: <span>£' + gbp + '</span></div>' +
      '<div class="currency-item">🇯🇵 JPY: <span>¥' + jpy + '</span></div>';
  } catch (err) {
    strip.innerHTML = '<div class="currency-item">⚠️ Live rates unavailable right now.</div>';
  }
}


//  RUN ANALYSIS fake loading bar, then show results
function runAnalysis() {
  state.usesPerYear = parseInt(document.getElementById('usesSlider').value);

  var screen = document.getElementById('loadingScreen');
  var bar    = document.getElementById('loadingBar');
  var msg    = document.getElementById('loadingMsg');
  var msgs   = ['Calculating compound growth…', 'Building cost-per-use model…', 'Compiling trade-off data…', 'Finalizing your report…'];

  screen.classList.remove('hidden');
  var pct = 0;
  var mi  = 0;
  msg.textContent = msgs[0];

  var iv = setInterval(function () {
    pct = Math.min(100, pct + Math.random() * 22 + 6);
    bar.style.width = pct + '%';
    if (pct > 28 && mi === 0) { mi++; msg.textContent = msgs[mi]; }
    if (pct > 55 && mi === 1) { mi++; msg.textContent = msgs[mi]; }
    if (pct > 80 && mi === 2) { mi++; msg.textContent = msgs[mi]; }
    if (pct >= 100) {
      clearInterval(iv);
      setTimeout(function () {
        screen.classList.add('hidden');
        bar.style.width = '0%';
        renderResults();
      }, 500);
    }
  }, 200);
}

//  RENDER RESULTS fills every panel after loading
function renderResults() {
  var hourly = state.income / 160;
  var hours  = state.itemCost / hourly;
  var pct    = (state.itemCost / state.income) * 100;

  document.getElementById('sumItem').textContent    = state.itemName;
  document.getElementById('sumCost').textContent    = '$' + fmt(state.itemCost);
  document.getElementById('sumHours').textContent   = fmtHours(hours);
  document.getElementById('sumPercent').textContent = pct.toFixed(1) + '%';

  fetchCurrencies(state.itemCost);
  renderSpiritAnimal(hours, pct, state.usesPerYear, state.itemCost);
  renderTimeMachine();
  renderCostPerUse();
  renderTradeOff();

  var results = document.getElementById('results');
  results.classList.remove('hidden');
  results.scrollIntoView({ behavior: 'smooth', block: 'start' });

  history.unshift({ item: state.itemName, cost: state.itemCost, hours: hours, pct: pct, uses: state.usesPerYear });
  if (history.length > 5) history.pop();
  renderHistory();
}

//  FEATURE 1 TIME MACHINE
function renderTimeMachine() {
  var cost     = state.itemCost;
  var rate     = 0.07;
  var years    = [5, 10, 20, 30];
  var maxGrown = cost * Math.pow(1.07, 30);

  var cardsHTML = '';
  for (var i = 0; i < years.length; i++) {
    var y     = years[i];
    var grown = cost * Math.pow(1 + rate, y);
    var barW  = (grown / maxGrown) * 100;
    cardsHTML +=
      '<div class="tc">' +
        '<div class="tc-year">IN ' + y + ' YEARS</div>' +
        '<div class="tc-amount">$' + fmt(grown) + '</div>' +
        '<div class="tc-growth">↑ ' + (grown / cost).toFixed(1) + '× your money</div>' +
        '<div class="tc-bar-bg"><div class="tc-bar" style="width:' + barW + '%"></div></div>' +
      '</div>';
  }
  document.getElementById('timeCards').innerHTML = cardsHTML;

  drawGrowthChart(cost, rate);

  // realworld comparison cards
  var realWorld = [
    { icon: '✈️', label: 'Luxury vacation',         cost: 4000  },
    { icon: '🎓', label: 'College semester',         cost: 12000 },
    { icon: '🚗', label: 'Used car down payment',    cost: 3000  },
    { icon: '🏠', label: 'Home down payment top-up', cost: 25000 },
    { icon: '💎', label: 'Emergency fund milestone', cost: 5000  },
    { icon: '🛳️', label: 'Dream cruise',             cost: 8000  },
    { icon: '🌍', label: 'Round-the-world trip',     cost: 15000 },
  ];

  var horizons    = state.selectedHorizons.slice().sort(function (a, b) { return a - b; });
  var comparisons = [];

  for (var j = 0; j < horizons.length; j++) {
    var y2    = horizons[j];
    var grown2 = cost * Math.pow(1 + rate, y2);
    var sorted = realWorld.slice().sort(function (a, b) { return Math.abs(a.cost - grown2) - Math.abs(b.cost - grown2); });
    var match  = sorted[0];
    comparisons.push({
      icon:  match.icon,
      title: 'In ' + y2 + ' years: $' + fmt(grown2),
      desc:  'could cover a <strong>' + match.label + '</strong> (avg $' + fmt(match.cost) + ').',
    });
  }

  var maxY    = Math.max.apply(null, horizons);
  var grown3  = cost * Math.pow(1 + rate, maxY);
  var lostVal = ((grown3 - cost) / cost).toFixed(1);
  comparisons.push({ icon: '📈', title: maxY + '-year opportunity cost', desc: 'Every $1 not invested at 7% loses $' + lostVal + ' in future value.' });

  var compsHTML = '';
  for (var k = 0; k < Math.min(comparisons.length, 4); k++) {
    var c = comparisons[k];
    compsHTML += '<div class="tcmp"><div class="tcmp-icon">' + c.icon + '</div><div><strong>' + c.title + '</strong> ' + c.desc + '</div></div>';
  }
  document.getElementById('timeComparisons').innerHTML = compsHTML;
}

// draws the investment growth chart on the canvas
function drawGrowthChart(principal, rate) {
  var canvas = document.getElementById('growthChart');
  var ctx    = canvas.getContext('2d');
  var W      = canvas.width = canvas.offsetWidth || 760;
  canvas.height = 180;

  var pts = [];
  for (var y = 0; y <= 30; y++) { pts.push(principal * Math.pow(1 + rate, y)); }
  var maxVal = pts[30];

  var pL = 60, pR = 16, pT = 16, pB = 32;
  var cW = W - pL - pR;
  var cH = canvas.height - pT - pB;

  function toX(i) { return pL + (i / 30) * cW; }
  function toY(v) { return pT + cH - (v / maxVal) * cH; }

  // grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (var i = 0; i <= 4; i++) {
    var lineY = pT + (cH / 4) * i;
    ctx.beginPath(); ctx.moveTo(pL, lineY); ctx.lineTo(W - pR, lineY); ctx.stroke();
    ctx.fillStyle = 'rgba(238,238,248,0.3)';
    ctx.font = '9px monospace';
    ctx.textAlign = 'right';
    ctx.fillText('$' + fmtK(maxVal - (maxVal / 4) * i), pL - 6, lineY + 3);
  }

  // year labels
  [0, 5, 10, 15, 20, 25, 30].forEach(function (yr) {
    ctx.fillStyle = 'rgba(238,238,248,0.25)';
    ctx.textAlign = 'center';
    ctx.fillText(yr + 'y', toX(yr), canvas.height - 6);
  });

  // shaded area under the curve
  var grad = ctx.createLinearGradient(0, pT, 0, pT + cH);
  grad.addColorStop(0, 'rgba(124,107,255,0.25)');
  grad.addColorStop(1, 'rgba(124,107,255,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(toX(0), pT + cH);
  for (var k = 0; k < pts.length; k++) { ctx.lineTo(toX(k), toY(pts[k])); }
  ctx.lineTo(toX(30), pT + cH);
  ctx.closePath();
  ctx.fill();

  // curve line
  ctx.strokeStyle = 'rgba(124,107,255,0.9)';
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (var m = 0; m < pts.length; m++) {
    if (m === 0) ctx.moveTo(toX(m), toY(pts[m]));
    else         ctx.lineTo(toX(m), toY(pts[m]));
  }
  ctx.stroke();

  // dashed "if you spend it" line
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 6]);
  var baseY = toY(principal);
  ctx.beginPath(); ctx.moveTo(pL, baseY); ctx.lineTo(W - pR, baseY); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(238,238,248,0.3)';
  ctx.font = '9px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('If you spend it now', pL + 4, baseY - 5);

  // dot at 10-year mark
  ctx.beginPath();
  ctx.arc(toX(10), toY(pts[10]), 5, 0, Math.PI * 2);
  ctx.fillStyle = '#7c6bff';
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}


//  FEATURE 2 COST PER USE
function renderCostPerUse() {
  updateCPU(state.itemCost, state.usesPerYear);

  var slider = document.getElementById('cpuSlider');
  slider.value = state.usesPerYear;
  slider.addEventListener('input', function () { updateCPU(state.itemCost, parseInt(this.value)); });

  var benchmarks = [
    { label: 'Once a month',     uses: 12  },
    { label: 'Every other week', uses: 26  },
    { label: 'Once a week',      uses: 52  },
    { label: '3× a week',        uses: 156 },
    { label: 'Daily',            uses: 365 },
  ];

  var tableHTML = '<div class="bm-row header"><span>Scenario</span><span>Frequency</span><span>Cost Per Use</span></div>';
  for (var i = 0; i < benchmarks.length; i++) {
    var b       = benchmarks[i];
    var cpu     = state.itemCost / b.uses;
    var verdict = getVerdict(cpu);
    var cls     = cpu < 5 ? 'bm-good' : cpu > 25 ? 'bm-bad' : '';
    tableHTML += '<div class="bm-row"><span>' + b.label + '</span><span>' + b.uses + '×/yr</span><span class="' + cls + '">$' + cpu.toFixed(2) + ' — ' + verdict.label + '</span></div>';
  }
  document.getElementById('benchmarkTable').innerHTML = tableHTML;
}

function updateCPU(cost, uses) {
  var cpu = cost / uses;
  var v   = getVerdict(cpu);

  var cpuText;
  if      (cpu < 1)  cpuText = '$' + cpu.toFixed(3);
  else if (cpu < 10) cpuText = '$' + cpu.toFixed(2);
  else               cpuText = '$' + cpu.toFixed(1);

  document.getElementById('cpuAmount').textContent   = cpuText;
  document.getElementById('cpuUsesYear').textContent = uses + '×';
  document.getElementById('cpuPerDay').textContent   = uses >= 365 ? '$' + (cost / 365).toFixed(2) + '/day' : '—';
  document.getElementById('cpuCoffees').textContent  = Math.ceil(cpu / 4.5) + ' coffees';
  document.getElementById('vmVerdict').textContent   = v.label;
  document.getElementById('vmVerdict').style.color   = v.color;

  var fill = document.getElementById('vmFill');
  fill.style.width = v.score + '%';

  document.getElementById('cpuSliderHint').textContent =
    'At ' + uses + '×/year → $' + cpu.toFixed(2) + '/use — ' + getCPUComparison(cpu) + '.';
}

function getVerdict(cpu) {
  if (cpu <= 0.5) return { label: '🏆 Exceptional Value', color: '#00d4a0', score: 95 };
  if (cpu <= 2)   return { label: '✅ Great Investment',  color: '#00d4a0', score: 82 };
  if (cpu <= 5)   return { label: '👍 Good Value',        color: '#7c6bff', score: 68 };
  if (cpu <= 15)  return { label: '😐 Acceptable',        color: '#ffa500', score: 48 };
  if (cpu <= 30)  return { label: '⚠️ Questionable',      color: '#ff8c42', score: 30 };
  if (cpu <= 60)  return { label: '💸 Poor Value',        color: '#ff6b6b', score: 18 };
  return                 { label: '🚨 Money Pit',         color: '#ff3a5c', score: 5  };
}

function getCPUComparison(cpu) {
  if (cpu < 0.5) return 'cheaper than a stick of gum';
  if (cpu < 2)   return 'less than a bottle of water';
  if (cpu < 5)   return 'about the price of a coffee';
  if (cpu < 15)  return 'a meal out every single time';
  if (cpu < 40)  return 'like buying a new shirt to use it';
  if (cpu < 100) return 'more than a hotel night per use';
  return 'pricier than a flight per use';
}


//  FEATURE 3 TRADE-OFF MENU
var practicalItems = [
  { emoji: '☕', label: 'Specialty coffees',   unit: 'at $4.50 each', price: 4.5  },
  { emoji: '🍕', label: 'Takeout meals',       unit: 'at $18 each',   price: 18   },
  { emoji: '⛽', label: 'Tanks of gas',        unit: 'at $65 each',   price: 65   },
  { emoji: '🛒', label: 'Weeks of groceries',  unit: 'at $120/week',  price: 120  },
  { emoji: '🎬', label: 'Movie date nights',   unit: 'at $40 each',   price: 40   },
  { emoji: '📚', label: 'Paperback books',     unit: 'at $16 each',   price: 16   },
  { emoji: '💊', label: 'Pharmacy runs',       unit: 'at $25 each',   price: 25   },
  { emoji: '🎮', label: 'Video game titles',   unit: 'at $60 each',   price: 60   },
  { emoji: '🏋️', label: 'Gym months',          unit: 'at $45/mo',     price: 45   },
  { emoji: '🎵', label: 'Streaming months',    unit: 'at $12/mo',     price: 12   },
  { emoji: '🍷', label: 'Nice wine bottles',   unit: 'at $22 each',   price: 22   },
];

var absurdItems = [
  { emoji: '🌭', label: 'Costco Hot Dog Combos',      unit: 'at $1.50 each',  price: 1.5    },
  { emoji: '🤓', label: 'Pairs of googly eyes',       unit: 'at $0.02 each',  price: 0.02   },
  { emoji: '🦆', label: 'Rubber ducks',               unit: 'at $3 each',     price: 3      },
  { emoji: '🎪', label: 'Bouncy castle rental hours', unit: 'at $80/hr',      price: 80     },
  { emoji: '🖼️', label: 'Velvet Elvis paintings',     unit: 'at $45 each',    price: 45     },
  { emoji: '🌮', label: 'Street tacos',               unit: 'at $3.50 each',  price: 3.5    },
  { emoji: '🐟', label: 'Goldfish (the animal)',      unit: 'at $0.29 each',  price: 0.29   },
  { emoji: '🏝️', label: '% of a private island',      unit: 'in the Bahamas', price: 500000, mode: 'percent' },
  { emoji: '🧻', label: 'Toilet paper rolls',         unit: 'at $0.80 each',  price: 0.8    },
  { emoji: '🎺', label: 'Kazoos',                     unit: 'at $2 each',     price: 2      },
  { emoji: '🐸', label: 'Frog plushies',              unit: 'at $12 each',    price: 12     },
];

function renderTradeOff() {
  var cost  = state.itemCost;
  var name  = state.userName || 'You';
  var items = absurdMode ? absurdItems : practicalItems;

  var gridHTML = '';
  for (var i = 0; i < items.length; i++) {
    var item    = items[i];
    var display = '';
    if (item.mode === 'percent') {
      display = ((cost / item.price) * 100).toFixed(4) + '%';
    } else {
      var qty = Math.floor(cost / item.price);
      if (qty < 1) continue;
      if      (qty >= 1000000) display = (qty / 1000000).toFixed(1) + 'M';
      else if (qty >= 1000)    display = (qty / 1000).toFixed(1) + 'k';
      else                     display = qty;
    }
    gridHTML +=
      '<div class="to-item">' +
        '<div class="to-emoji">' + item.emoji + '</div>' +
        '<div class="to-qty">'   + display     + '</div>' +
        '<div class="to-label">' + item.label  + '</div>' +
        '<div class="to-unit">'  + item.unit   + '</div>' +
      '</div>';
  }
  document.getElementById('tradeoffGrid').innerHTML = gridHTML;

  if (absurdMode) {
    var hotdogs = Math.floor(cost / 1.5);
    var googly  = Math.floor(cost / 0.02);
    document.getElementById('tradeoffIntro').innerHTML =
      'You could spend <strong>$' + fmt(cost) + '</strong> on a ' + state.itemName +
      '. Or — hear us out — <strong>' + hotdogs + ' Costco hot dog combos</strong>. Or <strong>' +
      googly.toLocaleString() + ' pairs of googly eyes</strong>. We present these facts without comment.';
    document.getElementById('tradeoffHighlight').innerHTML =
      '<strong>Hot take:</strong> The ' + state.itemName + ' is probably better than ' +
      Math.floor(cost / 0.29).toLocaleString() + ' goldfish. But the goldfish would be a story you tell forever. <strong>Choose wisely.</strong>';
  } else {
    var sorted = practicalItems.slice().sort(function (a, b) { return Math.floor(cost / b.price) - Math.floor(cost / a.price); });
    var top    = sorted[0];
    var topQty = Math.floor(cost / top.price);
    document.getElementById('tradeoffIntro').innerHTML =
      '<strong>$' + fmt(cost) + '</strong> is the same as <strong>' + topQty + ' ' + top.label.toLowerCase() +
      '</strong> ' + top.unit + '. Every purchase is a trade-off — this shows you what you\'re actually choosing between.';

    var groceries = null;
    var movies    = null;
    for (var j = 0; j < practicalItems.length; j++) {
      if (practicalItems[j].label.includes('groceries')) groceries = practicalItems[j];
      if (practicalItems[j].label.includes('Movie'))     movies    = practicalItems[j];
    }
    var gQty = groceries ? Math.floor(cost / groceries.price) : 0;
    var mQty = movies    ? Math.floor(cost / movies.price)    : 0;
    if (gQty >= 4) {
      document.getElementById('tradeoffHighlight').innerHTML =
        '<strong>Real talk:</strong> $' + fmt(cost) + ' covers ' + name + '\'s grocery bill for <strong>' +
        gQty + ' weeks</strong>. That\'s ' + (gQty / 4.33).toFixed(1) + ' months of food. Is the ' + state.itemName + ' worth more than that?';
    } else {
      document.getElementById('tradeoffHighlight').innerHTML =
        '<strong>The math:</strong> ' + name + ' could do ' + mQty + ' movie nights — roughly <strong>' +
        Math.round(mQty / 2) + ' months of weekly dates</strong> — for the same price.';
    }
  }
}

function toggleAbsurdMode() {
  absurdMode = !absurdMode;
  document.getElementById('absurdToggle').classList.toggle('on', absurdMode);
  document.getElementById('absurdToggle').setAttribute('aria-pressed', absurdMode);
  document.getElementById('absurdTag').textContent = absurdMode ? 'Absurd 🤪' : 'Practical';
  document.getElementById('panelTradeoff').classList.toggle('absurd-active', absurdMode);
  renderTradeOff();
}


//  FEATURE 4 SPIRIT ANIMAL
var spiritAnimals = [
  { match: function (h, p, u)  { return p < 5 && u > 80; },
    emoji: '🦫', title: 'The Frugal Beaver', color: '#00d4a0',
    desc:  function (item, cost) { return 'You\'re buying a $' + fmt(cost) + ' ' + item + ' you\'ll use constantly. You probably reuse Ziploc bags and know the exact price-per-ounce of every cereal. We mean this as a compliment.'; } },
  { match: function (h, p, u)  { return p < 10 && u < 6; },
    emoji: '🐿️', title: 'The Distracted Squirrel', color: '#ffa500',
    desc:  function (item)       { return 'You\'re spending a small amount on a ' + item + ' you won\'t really use. This is how you ended up with three bread makers. We see you.'; } },
  { match: function (h, p, u)  { return p > 25 && u > 200; },
    emoji: '🦅', title: 'The Power Eagle', color: '#7c6bff',
    desc:  function (item)       { return 'Big spend, but daily use on a ' + item + '. The cost-per-use math works. Your savings account might disagree, but your future self won\'t.'; } },
  { match: function (h, p, u)  { return p > 30 && u < 12; },
    emoji: '🦚', title: 'The Chaos Peacock', color: '#ff3a8e',
    desc:  function (item, cost, pct) { return pct.toFixed(0) + '% of monthly income on a ' + item + ' you\'ll use under 12 times a year. Bold. Possibly chaotic. Definitely a vibe.'; } },
  { match: function (h, p, u)  { return p >= 10 && p <= 25 && u >= 20 && u <= 100; },
    emoji: '🐨', title: 'The Standard Koala', color: '#7c6bff',
    desc:  function ()           { return 'Sensible purchase, reasonable frequency. You pay your bills on time and feel vaguely guilty about subscriptions. You\'re doing fine.'; } },
  { match: function (h, p, u, c) { return c < 20; },
    emoji: '🐭', title: 'The Thrift Mouse', color: '#00d4a0',
    desc:  function (item, cost) { return '$' + fmt(cost) + ' for a ' + item + '. You\'re analyzing a small purchase with the rigor of a hedge fund manager. Responsible or scarred? Probably both.'; } },
  { match: function (h, p, u, c) { return c > 2000; },
    emoji: '🐋', title: 'The Magnificent Whale', color: '#ff8c42',
    desc:  function (item, cost) { return '$' + fmt(cost) + ' is serious money for a ' + item + '. Whether brilliant or reckless depends entirely on the cost-per-use.'; } },
  { match: function () { return true; },
    emoji: '🦊', title: 'The Calculating Fox', color: '#7c6bff',
    desc:  function (item, cost) { return 'Thinking carefully before spending $' + fmt(cost) + ' on a ' + item + '. That puts you ahead of most people already.'; } },
];

function renderSpiritAnimal(hours, pct, uses, cost) {
  var animal = null;
  for (var i = 0; i < spiritAnimals.length; i++) {
    if (spiritAnimals[i].match(hours, pct, uses, cost)) { animal = spiritAnimals[i]; break; }
  }
  document.getElementById('spiritEmoji').textContent = animal.emoji;
  document.getElementById('spiritTitle').textContent = animal.title;
  document.getElementById('spiritTitle').style.color = animal.color;
  document.getElementById('spiritDesc').textContent  = animal.desc(state.itemName, cost, pct);
  document.getElementById('spiritBanner').classList.remove('hidden');
}


//  FEATURE 5 HYPE MAN MODAL
var hypeScripts = [
  { emoji: '⚡', verdict: 'Financially questionable. Emotionally essential.',
    speech: function (item, cost, name) { return (name ? name + ', listen.' : 'Listen.') + ' You work hard. What does hard work deserve? A $' + fmt(cost) + ' ' + item + '. The alternative is working hard AND not having it. That\'s just sad.'; } },
  { emoji: '📈', verdict: "Technically an investment. Don't look at us like that.",
    speech: function (item, cost) { return 'Warren Buffett says "invest in yourself." <em>This is investing in yourself.</em> The ' + item + ' makes you more productive. You\'re not spending $' + fmt(cost) + '. You\'re allocating capital.'; } },
  { emoji: '🧠', verdict: "The logic is airtight. Please don't audit the logic.",
    speech: function (item, cost, name) { return 'Happy people perform better at work. The ' + item + ' would make ' + (name || 'you') + ' happy. Therefore this is career development. <em>The $' + fmt(cost) + ' is basically a business expense.</em>'; } },
  { emoji: '🫀', verdict: 'Not medical advice. But also, kind of medical advice.',
    speech: function (item, cost) { return 'Not buying this ' + item + ' means thinking about it forever. That\'s stress. Stress causes health problems. <em>Spending $' + fmt(cost) + ' is basically preventive healthcare.</em>'; } },
  { emoji: '🌍', verdict: "You're not being irresponsible. You're being patriotic.",
    speech: function (item, cost) { return 'The economy needs consumer spending. <em>By buying this ' + item + ' for $' + fmt(cost) + ', you are personally stabilizing the global economy.</em> A hero\'s work is never done.'; } },
  { emoji: '⏰', verdict: 'Existentially compelling. Financially debatable.',
    speech: function (item, cost, name) { return 'Life is short. ' + (name || 'You') + ' have already earned this $' + fmt(cost) + '. <em>The ' + item + ' is right there.</em> The universe is asking you to buy it.'; } },
  { emoji: '🎓', verdict: 'Citation needed. Conclusion solid.',
    speech: function (item, cost) { return 'Rewarding yourself reinforces positive behavior. Buying this ' + item + ' for $' + fmt(cost) + ' conditions your brain to link effort with reward. <em>You\'re practically a researcher.</em>'; } },
  { emoji: '🦋', verdict: 'Probability: low. Drama: high.',
    speech: function (item, cost) { return 'What if buying this ' + item + ' leads to a life-changing opportunity? <em>$' + fmt(cost) + ' could be the best investment you ever make.</em> Or not. But what if?'; } },
];

function openHypeMan() {
  document.getElementById('hypeModal').classList.remove('hidden');
  newHype();
}

function newHype() {
  var idx;
  do { idx = Math.floor(Math.random() * hypeScripts.length); } while (idx === lastHypeIdx);
  lastHypeIdx = idx;
  var h = hypeScripts[idx];
  document.getElementById('hypeSpeech').innerHTML   = h.speech(state.itemName, state.itemCost, state.userName);
  document.getElementById('hypeVerdict').textContent = '📋 Official verdict: ' + h.verdict;
  document.getElementById('hypeEmoji').textContent  = h.emoji;
}

function closeHypeModal(e) {
  if (e.target === document.getElementById('hypeModal')) closeHypeManBtn();
}

function closeHypeManBtn() {
  document.getElementById('hypeModal').classList.add('hidden');
}

document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeHypeManBtn(); });


//  HISTORY
function renderHistory() {
  var sec = document.getElementById('historySection');
  if (history.length === 0) { sec.classList.add('hidden'); return; }
  sec.classList.remove('hidden');
  var html = '';
  for (var i = 0; i < history.length; i++) {
    var e = history[i];
    html += '<div class="h-item">' +
      '<div><div class="h-name">' + e.item + '</div>' +
      '<div class="h-meta">$' + fmt(e.cost) + ' · ' + e.pct.toFixed(1) + '% income · ' + fmtHours(e.hours) + '</div></div>' +
      '<div class="h-cpu">$' + (e.cost / e.uses).toFixed(2) + '/use</div>' +
    '</div>';
  }
  document.getElementById('historyList').innerHTML = html;
}

//  RESET
function resetApp() {
  document.getElementById('results').classList.add('hidden');
  document.getElementById('spiritBanner').classList.add('hidden');
  document.getElementById('hypeModal').classList.add('hidden');
  document.getElementById('currencyStrip').classList.add('hidden');

  absurdMode = false;
  document.getElementById('absurdToggle').classList.remove('on');
  document.getElementById('absurdTag').textContent = 'Practical';
  document.getElementById('panelTradeoff').classList.remove('absurd-active');

  document.getElementById('income').value   = '';
  document.getElementById('userName').value = '';
  document.getElementById('itemName').value = '';
  document.getElementById('itemCost').value = '';
  document.getElementById('wageHint').textContent    = '';
  document.getElementById('usesSlider').value        = 24;
  document.getElementById('usesDisplay').textContent = '24';
  state.usesPerYear = 24;
  state.category    = 'tech';

  // clear saved income so the next session starts fresh
  try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}

  document.querySelectorAll('.cat').forEach(function (b) { b.classList.remove('active'); });
  document.querySelector('.cat[data-cat="tech"]').classList.add('active');

  goStep(1);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

//  HELPERS
function fmt(n) {
  if (n >= 1000000) return (n / 1000000).toFixed(2) + 'M';
  if (n >= 1000)    return Math.round(n).toLocaleString();
  return n.toFixed(2);
}

function fmtK(n) {
  if (n >= 1000) return '$' + (n / 1000).toFixed(0) + 'k';
  return '$' + n.toFixed(0);
}

function fmtHours(h) {
  if (h < 1) return (h * 60).toFixed(0) + ' min';
  if (h < 8) return h.toFixed(1) + ' h';
  var days = h / 8;
  if (days < 5) return days.toFixed(1) + ' work days';
  return (days / 5).toFixed(1) + ' work weeks';
}