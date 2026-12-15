/* 2026년 4분기 한국전력 주택용 전기요금 계산 엔진 (공통) */
(function (global) {
  'use strict';

  // 전기공급약관 별표1 · 한전 사이버지점 주택용 요금표 (2023.11.9 시행, 2026년 4분기까지 동일)
  var RATES = {
    low: {
      label: '주택용 저압',
      base: [910, 1600, 7300],          // 원/호 (1·2·3단계)
      unit: [120.0, 214.6, 307.3],      // 원/kWh
      superUnit: 736.2,                 // 하계·동계 1,000kWh 초과분
      minCharge: 1000                   // 월 최저요금
    },
    high: {
      label: '주택용 고압',
      base: [730, 1260, 6060],
      unit: [105.0, 174.0, 242.3],
      superUnit: 601.3,
      minCharge: 0
    }
  };

  var CLIMATE_RATE = 9.0;   // 기후환경요금 원/kWh
  var FUEL_RATE = 5.0;      // 2026년 4분기 연료비조정단가 원/kWh
  var VAT_RATE = 0.10;      // 부가가치세
  var FUND_RATE = 0.027;    // 전력산업기반기금

  // 계절별 누진 구간과 슈퍼유저요금 적용 여부
  function bounds(season) {
    if (season === 'summer') return { c1: 300, c2: 450, hasSuper: true, label: '하계 (7~8월)' };
    if (season === 'winter') return { c1: 200, c2: 400, hasSuper: true, label: '동계 (12~2월)' };
    return { c1: 200, c2: 400, hasSuper: false, label: '기타 계절' };
  }

  function calcBill(kwh, voltage, season) {
    var r = RATES[voltage] || RATES.low;
    var b = bounds(season);
    var use = Math.max(0, Number(kwh) || 0);

    var tier = 1;
    if (use > b.c2) tier = 3;
    else if (use > b.c1) tier = 2;

    var baseFee = r.base[tier - 1];
    var k1 = Math.min(use, b.c1);
    var k2 = Math.max(0, Math.min(use, b.c2) - b.c1);
    var k3 = b.hasSuper
      ? Math.max(0, Math.min(use, 1000) - b.c2)
      : Math.max(0, use - b.c2);
    var kSuper = b.hasSuper ? Math.max(0, use - 1000) : 0;

    var p1 = k1 * r.unit[0];
    var p2 = k2 * r.unit[1];
    var p3 = k3 * r.unit[2];
    var pSuper = kSuper * r.superUnit;
    var energyFee = Math.floor(p1 + p2 + p3 + pSuper);

    var climateFee = Math.floor(use * CLIMATE_RATE);
    var fuelFee = Math.floor(use * FUEL_RATE);

    var subtotal = baseFee + energyFee + climateFee + fuelFee;
    var minimumApplied = false;
    if (r.minCharge > 0 && (baseFee + energyFee) < r.minCharge) {
      subtotal = r.minCharge + climateFee + fuelFee;
      minimumApplied = true;
    }

    var vat = Math.round(subtotal * VAT_RATE);
    var fund = Math.floor((subtotal * FUND_RATE) / 10) * 10;
    var total = Math.floor((subtotal + vat + fund) / 10) * 10;

    return {
      kwh: use, voltage: voltage, season: season,
      tier: tier, c1: b.c1, c2: b.c2, hasSuper: b.hasSuper, seasonLabel: b.label,
      k1: k1, k2: k2, k3: k3, kSuper: kSuper,
      unitRates: r.unit, superUnit: r.superUnit, minCharge: r.minCharge,
      baseFee: baseFee, p1: p1, p2: p2, p3: p3, pSuper: pSuper,
      energyFee: energyFee, climateFee: climateFee, fuelFee: fuelFee,
      subtotal: subtotal, vat: vat, fund: fund, total: total,
      minimumApplied: minimumApplied,
      avgUnit: use > 0 ? total / use : 0
    };
  }

  // 기존 사용량에 가전 등을 더했을 때 실제로 늘어나는 요금 (누진 반영)
  function addedCost(baseKwh, addKwh, voltage, season) {
    var before = calcBill(baseKwh, voltage, season);
    var after = calcBill((Number(baseKwh) || 0) + (Number(addKwh) || 0), voltage, season);
    return {
      before: before,
      after: after,
      diff: after.total - before.total,
      diffKwh: after.kwh - before.kwh
    };
  }

  function won(n) { return Math.round(n).toLocaleString('ko-KR'); }
  function num(n, digits) {
    return Number(n).toLocaleString('ko-KR', {
      minimumFractionDigits: digits || 0,
      maximumFractionDigits: digits || 0
    });
  }

  global.Elec = {
    RATES: RATES,
    CLIMATE_RATE: CLIMATE_RATE,
    FUEL_RATE: FUEL_RATE,
    VAT_RATE: VAT_RATE,
    FUND_RATE: FUND_RATE,
    bounds: bounds,
    calcBill: calcBill,
    addedCost: addedCost,
    won: won,
    num: num
  };
})(window);
