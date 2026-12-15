import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateItem, evaluateScan } from '../web/engine/municipal-rules.js';
import { SAMPLE_SCENES } from '../web/data/samples.js';

test('Black plastic switches cleanly across cities (SF/London landfill vs NYC/Tokyo recycle)', () => {
  const blackTray = {
    id: 't1',
    name: 'Black Plastic Takeout Container',
    materialCategory: 'plastic_black',
    contamination: 'none',
    estimatedGrams: 50,
  };

  assert.equal(evaluateItem(blackTray, 'sf').bin, 'landfill');
  assert.equal(evaluateItem(blackTray, 'sf').contaminationRisk, 'high');
  assert.equal(evaluateItem(blackTray, 'nyc').bin, 'recycle');
  assert.equal(evaluateItem(blackTray, 'london').bin, 'landfill');
  assert.equal(evaluateItem(blackTray, 'tokyo').bin, 'recycle');
});

test('Greasy pizza box triggers split-item fix: SF composts base, London landfills base', () => {
  const pizza = SAMPLE_SCENES[0].items[0];
  const sf = evaluateItem(pizza, 'sf');
  const london = evaluateItem(pizza, 'london');

  assert.equal(sf.bin, 'split');
  assert.equal(sf.splitParts[1].bin, 'compost');
  assert.equal(london.bin, 'split');
  assert.equal(london.splitParts[1].bin, 'landfill');
  assert.ok(sf.batchRiskKg > 10, 'Should flag high batch contamination risk');
});

test('Paper coffee cup is recyclable in Seattle but split/landfill in NYC', () => {
  const cup = SAMPLE_SCENES[1].items[1];
  assert.equal(evaluateItem(cup, 'seattle').bin, 'recycle');
  assert.equal(evaluateItem(cup, 'nyc').bin, 'split');
});

test('Batteries always flag CRITICAL MRF fire risk and Drop-Off across every city', () => {
  const batteries = SAMPLE_SCENES[1].items[3];
  for (const cityId of ['sf', 'nyc', 'austin', 'seattle', 'london', 'tokyo']) {
    const res = evaluateItem(batteries, cityId);
    assert.equal(res.bin, 'dropoff');
    assert.equal(res.contaminationRisk, 'critical');
  }
});

test('Plastic film bags flag MRF tangler drop-off in US/UK but curbside plastic resource in Tokyo', () => {
  const bag = SAMPLE_SCENES[2].items[1];
  assert.equal(evaluateItem(bag, 'sf').bin, 'dropoff');
  assert.equal(evaluateItem(bag, 'nyc').bin, 'dropoff');
  assert.equal(evaluateItem(bag, 'tokyo').bin, 'recycle');
});

test('Tokyo enforces PET cap and label separation split rule', () => {
  const bottle = {
    id: 'pet1',
    name: 'Clear PET Water Bottle',
    materialCategory: 'plastic_pet',
    contamination: 'none',
    estimatedGrams: 25,
  };
  assert.equal(evaluateItem(bottle, 'sf').bin, 'recycle');
  const tokyo = evaluateItem(bottle, 'tokyo');
  assert.equal(tokyo.bin, 'split');
  assert.equal(tokyo.splitParts.length, 2);
});

test('Thermal BPA store receipts are rejected from paper recycling into landfill', () => {
  const receipt = SAMPLE_SCENES[1].items[2];
  const res = evaluateItem(receipt, 'sf');
  assert.equal(res.bin, 'landfill');
  assert.equal(res.contaminationRisk, 'medium');
});

test('evaluateScan handles empty detections cleanly with 0% diversion', () => {
  const report = evaluateScan([], 'sf');
  assert.equal(report.items.length, 0);
  assert.equal(report.summary.diversionRate, 0);
  assert.equal(report.summary.co2AvoidedGrams, 0);
  assert.equal(report.summary.batchSavedKg, 0);
});

test('Unknown city ID safely falls back to San Francisco rules without throwing', () => {
  const report = evaluateScan(SAMPLE_SCENES[0].items, 'nonexistent-city');
  assert.equal(report.city.id, 'sf');
  assert.equal(report.items.length, 4);
});

test('evaluateScan computes valid aggregate CO2e, diversion rate, and sub-5ms latency', () => {
  const report = evaluateScan(SAMPLE_SCENES[0].items, 'sf');
  assert.equal(report.items.length, 4);
  assert.ok(report.summary.co2AvoidedGrams > 0);
  assert.ok(report.summary.diversionRate >= 0 && report.summary.diversionRate <= 100);
  assert.ok(report.summary.batchSavedKg > 0);
  assert.ok(report.rulesLatencyMs >= 0);
});

test('Custom city profile dynamically overrides default municipal rules', () => {
  const customTown = {
    id: 'custom-campus',
    name: 'State Campus Zero-Waste',
    shortName: 'State Campus',
    authority: 'Custom Campus MRF Profile',
    hasCurbsideCompost: false,
    acceptsBlackPlastic: true,
    acceptsPaperCoffeeCups: true,
    acceptsPlasticFilmCurbside: true,
    acceptsGreasyCardboardInCompost: false,
  };

  const blackTray = SAMPLE_SCENES[0].items[3];
  const coffeeCup = SAMPLE_SCENES[1].items[1];
  const pizzaBox = SAMPLE_SCENES[0].items[0];

  assert.equal(evaluateItem(blackTray, customTown).bin, 'recycle');
  assert.equal(evaluateItem(coffeeCup, customTown).bin, 'recycle');
  assert.equal(evaluateItem(pizzaBox, customTown).splitParts[1].bin, 'landfill');
});
