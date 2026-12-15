// Deterministic Municipal Recycling Rules, Contamination Guard & EPA WARM Impact Engine
import { CITIES } from '../data/cities.js';

// EPA WARM-inspired lifecycle CO2e avoidance factors (grams CO2e saved per gram diverted)
export const CO2_FACTORS_G_PER_G = {
  aluminum: 9.1,
  cardboard: 1.15,
  paper: 1.05,
  plastic_pet: 1.85,
  plastic_hdpe: 1.55,
  plastic_pp: 1.4,
  plastic_film: 1.6,
  plastic_black: 1.3,
  glass: 0.35,
  organics: 0.92,
  ewaste: 4.8,
  composite: 0.8,
};

export const BIN_META = {
  recycle: {
    id: 'recycle',
    label: 'Recycle',
    short: 'RECYCLE',
    tone: 'recycle',
  },
  compost: {
    id: 'compost',
    label: 'Compost',
    short: 'COMPOST',
    tone: 'compost',
  },
  landfill: {
    id: 'landfill',
    label: 'Landfill',
    short: 'LANDFILL',
    tone: 'landfill',
  },
  dropoff: {
    id: 'dropoff',
    label: 'Special Drop-Off',
    short: 'DROP-OFF',
    tone: 'dropoff',
  },
  split: {
    id: 'split',
    label: 'Split Required',
    short: 'SPLIT FIX',
    tone: 'split',
  },
};

function resolveCity(cityOrId) {
  if (cityOrId && typeof cityOrId === 'object' && cityOrId.id) {
    return {
      ...CITIES.sf,
      ...cityOrId,
    };
  }
  return CITIES[cityOrId] || CITIES.sf;
}

/**
 * Deterministically evaluates a single detected item against a specific city's MRF rules.
 * Accepts either a preset cityId string or a custom municipal profile object.
 */
export function evaluateItem(rawItem, cityOrId = 'sf') {
  const city = resolveCity(cityOrId);
  const mat = (rawItem.materialCategory || 'composite').toLowerCase();
  const contamination = (rawItem.contamination || 'none').toLowerCase();
  const weightGrams = Math.max(5, Number(rawItem.estimatedGrams) || 40);

  let bin = 'landfill';
  let contaminationRisk = 'none'; // 'none' | 'medium' | 'high' | 'critical'
  let batchRiskKg = 0;
  let prepAction = 'Place directly in the designated bin.';
  let splitParts = null;
  let ruleReason = '';
  let diverted = false;

  switch (mat) {
    case 'ewaste': {
      bin = 'dropoff';
      contaminationRisk = 'critical';
      batchRiskKg = 25.0;
      prepAction = 'NEVER put in curbside bins — lithium/alkaline cells spark MRF compactor fires. Take to a hardware store or municipal e-waste drop-off.';
      ruleReason = `${city.authority}: Batteries & electronics are illegal in curbside streams due to thermal runaway fire risk.`;
      diverted = true;
      break;
    }

    case 'cardboard': {
      if (contamination === 'heavy_grease') {
        if (city.acceptsGreasyCardboardInCompost) {
          bin = 'split';
          contaminationRisk = 'high';
          batchRiskKg = 14.2;
          prepAction = 'Tear the box in half: clean dry top lid → Recycle; oil-soaked bottom → Compost.';
          splitParts = [
            { part: 'Clean top lid', bin: 'recycle' },
            { part: 'Greasy bottom half', bin: 'compost' },
          ];
          ruleReason = `${city.authority}: Grease binds to paper fibers and spoils pulping vats, but soiled cardboard is accepted in curbside organics.`;
          diverted = true;
        } else {
          bin = 'split';
          contaminationRisk = 'high';
          batchRiskKg = 14.2;
          prepAction = 'Tear off the clean top lid → Recycle; discard the grease-soaked base in Landfill/General Waste.';
          splitParts = [
            { part: 'Clean top lid', bin: 'recycle' },
            { part: 'Greasy bottom half', bin: 'landfill' },
          ];
          ruleReason = `${city.authority}: No bulky cardboard in food caddies; keeping the greasy base out of recycling prevents a rejected bale.`;
          diverted = true;
        }
      } else {
        bin = 'recycle';
        prepAction = 'Flatten box completely to save cart volume and keep dry.';
        ruleReason = `${city.authority}: Clean corrugated cardboard is high-value recyclable fiber.`;
        diverted = true;
      }
      break;
    }

    case 'aluminum': {
      if (contamination === 'light_residue' || contamination === 'heavy_grease') {
        if (city.acceptsCleanFoil) {
          bin = 'recycle';
          contaminationRisk = 'medium';
          batchRiskKg = 4.5;
          prepAction = 'Wipe off food crumbs, rinse quickly, and ball foil to at least 2 inches (golf-ball size) so eddy-current sorters catch it.';
          ruleReason = `${city.authority}: Clean balled aluminum foil is infinitely recyclable; flat/dirty scraps fall through screens.`;
          diverted = true;
        } else {
          bin = 'landfill';
          contaminationRisk = 'medium';
          batchRiskKg = 2.0;
          prepAction = 'Dispose in Non-Burnable / General stream — soiled thin foil is not accepted in ward resource recovery.';
          ruleReason = `${city.authority}: Beverage cans go to Metal Resources, while soiled thin cooking foil is excluded.`;
          diverted = false;
        }
      } else {
        bin = 'recycle';
        prepAction = 'Empty liquid completely. Do not crush flat if using optical/3D MRF sorting (keeps shape recognizable).';
        ruleReason = `${city.authority}: Clean aluminum cans yield 95% energy savings over virgin ore.`;
        diverted = true;
      }
      break;
    }

    case 'plastic_black': {
      if (city.acceptsBlackPlastic) {
        bin = 'recycle';
        contaminationRisk = contamination === 'none' ? 'none' : 'medium';
        batchRiskKg = contamination === 'none' ? 0 : 5.0;
        prepAction = 'Empty food completely and quick-rinse before placing in Plastics stream.';
        ruleReason = `${city.authority}: Accepts clean rigid black plastics in its designated plastic recovery stream.`;
        diverted = true;
      } else {
        bin = 'landfill';
        contaminationRisk = 'high';
        batchRiskKg = 8.5;
        prepAction = 'Place in Landfill (or wash & reuse at home). Do NOT wishcycle into blue bin.';
        ruleReason = `${city.authority}: Near-infrared (NIR) optical sorters cannot detect carbon-black pigment; wishcycling contaminates light-resin bales.`;
        diverted = false;
      }
      break;
    }

    case 'plastic_pet': {
      bin = 'recycle';
      if (city.petRequiresCapLabelRemoval) {
        bin = 'split';
        contaminationRisk = 'medium';
        batchRiskKg = 3.5;
        prepAction = 'Peel off plastic wrapper + unscrew cap → Plastic Resource (プラ); rinse clear bottle → PET Bottle stream.';
        splitParts = [
          { part: 'Rinsed PET bottle', bin: 'recycle' },
          { part: 'Cap & sleeve label', bin: 'dropoff' },
        ];
        ruleReason = `${city.authority}: Strict PET purity rule requires cap and label separation from clear PET resin.`;
        diverted = true;
      } else if (rawItem.hasStraw || contamination === 'mixed_composite') {
        bin = 'split';
        contaminationRisk = 'medium';
        batchRiskKg = 3.0;
        prepAction = 'Remove straw → Landfill (too small for MRF screens); empty ice/liquid & recycle clear PET cup + snap lid.';
        splitParts = [
          { part: 'Clear cup & lid (emptied)', bin: 'recycle' },
          { part: 'Plastic straw', bin: 'landfill' },
        ];
        ruleReason = `${city.authority}: #1 PET cups are recyclable when empty, but loose straws jam screening drums.`;
        diverted = true;
      } else {
        prepAction = 'Empty completely, quick rinse, keep cap twisted on.';
        ruleReason = `${city.authority}: #1 PET is a high-demand recyclable polymer.`;
        diverted = true;
      }
      break;
    }

    case 'plastic_hdpe': {
      bin = 'recycle';
      prepAction = 'Drain liquid, quick rinse, and leave cap screwed on so small caps do not fall through MRF screens.';
      ruleReason = `${city.authority}: #2 HDPE translucent jugs are among the highest-value recycled plastics.`;
      diverted = true;
      break;
    }

    case 'plastic_film': {
      if (city.acceptsPlasticFilmCurbside) {
        bin = 'recycle';
        contaminationRisk = 'none';
        prepAction =
          city.id === 'tokyo'
            ? 'Confirm clean/dry with プラ mark and place in separated Plastic Packaging collection bag.'
            : `Ensure film is clean and dry before placing in ${city.shortName || city.name}'s accepted curbside soft-plastic stream.`;
        ruleReason = `${city.authority}: Clean soft plastic packaging is collected separately for recycling.`;
        diverted = true;
      } else {
        bin = 'dropoff';
        contaminationRisk = 'high';
        batchRiskKg = 18.0;
        prepAction = 'NEVER put in curbside blue bin! Plastic bags wrap around MRF star-screens ("tanglers") and shut down sorting lines. Drop in grocery store film bin.';
        ruleReason = `${city.authority}: Soft film & bubble wrap are #1 MRF mechanical tanglers; accepted cleanly at retail store drop-off bins.`;
        diverted = true;
      }
      break;
    }

    case 'glass': {
      bin = 'recycle';
      if (contamination === 'light_residue' || contamination === 'heavy_grease') {
        contaminationRisk = 'medium';
        batchRiskKg = 6.0;
        prepAction = 'Swish with a splash of water to clear sauce residue; replace metal lid loosely (or recycle separately).';
        ruleReason = `${city.authority}: Unrinsed food jars contaminate paper in single-stream trucks; a 5-second rinse makes glass 100% recyclable.`;
      } else {
        prepAction = 'Empty and place directly in glass/container recycling.';
        ruleReason = `${city.authority}: Glass cullet recycles endlessly without quality loss.`;
      }
      diverted = true;
      break;
    }

    case 'paper': {
      // Thermal receipts contain BPA/BPS developer coating
      if (rawItem.isThermalReceipt) {
        bin = 'landfill';
        contaminationRisk = 'medium';
        batchRiskKg = 4.0;
        prepAction = 'Place thermal store receipt in Landfill — do NOT mix with clean paper.';
        ruleReason = `${city.authority}: Glossy thermal receipt paper contains BPA/BPS chemical coatings that contaminate recycled paper pulp.`;
        diverted = false;
      } else {
        bin = 'recycle';
        prepAction = 'Keep clean and dry in paper recycling.';
        ruleReason = `${city.authority}: Clean paper fibers are recyclable.`;
        diverted = true;
      }
      break;
    }

    case 'composite': {
      // e.g. Poly-lined paper coffee cup with cardboard sleeve & lid
      if (city.acceptsPaperCoffeeCups) {
        bin = 'recycle';
        contaminationRisk = 'none';
        prepAction = `Empty liquid completely; cup, sleeve, and #5 lid are accepted in ${city.shortName || city.name} recycling.`;
        ruleReason = `${city.authority}: Accepts clean poly-coated paper hot cups alongside cardboard sleeves.`;
        diverted = true;
      } else {
        bin = 'split';
        contaminationRisk = 'high';
        batchRiskKg = 7.5;
        prepAction = 'Slide off cardboard sleeve → Recycle; empty plastic lid → Recycle (if #5); poly-lined paper cup → Landfill.';
        splitParts = [
          { part: 'Cardboard sleeve', bin: 'recycle' },
          { part: 'Poly-lined paper cup', bin: 'landfill' },
        ];
        ruleReason = `${city.authority}: Inner polyethylene waterproof lining cannot be separated in standard paper mills.`;
        diverted = true;
      }
      break;
    }

    case 'organics': {
      if (city.hasCurbsideCompost) {
        bin = 'compost';
        prepAction = 'Toss directly into green Organics/Compost bin (including soiled unbleached paper napkin).';
        ruleReason = `${city.authority}: Diverting food scraps from landfill prevents potent anaerobic methane emissions.`;
        diverted = true;
      } else {
        bin = 'landfill';
        prepAction = 'Place in home compost tumbler if available; otherwise General/Burnable stream.';
        ruleReason = `${city.authority}: No standard single-bin curbside organics pickup for mixed paper/scraps.`;
        diverted = false;
      }
      break;
    }

    default: {
      bin = 'landfill';
      prepAction = 'Verify local guidance or dispose in general waste.';
      ruleReason = `${city.authority}: Unclassified composite material defaults to landfill to protect recycling purity.`;
      diverted = false;
    }
  }

  const co2Factor = CO2_FACTORS_G_PER_G[mat] || 0.9;
  const effectiveDivertedGrams =
    bin === 'split' ? Math.round(weightGrams * 0.65) : diverted ? weightGrams : 0;
  const co2AvoidedGrams = Math.round(effectiveDivertedGrams * co2Factor);

  return {
    ...rawItem,
    cityId: city.id,
    cityName: city.name,
    bin,
    binMeta: BIN_META[bin],
    contaminationRisk,
    batchRiskKg,
    prepAction,
    splitParts,
    ruleReason,
    ruleCitation: city.citationBase,
    divertedGrams: effectiveDivertedGrams,
    co2AvoidedGrams,
  };
}

/**
 * Evaluates a full list of detected items for a given city and computes aggregate waste impact metrics.
 */
export function evaluateScan(rawItems, cityOrId = 'sf') {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const city = resolveCity(cityOrId);
  const items = (rawItems || []).map((item) => evaluateItem(item, city));

  let totalGrams = 0;
  let divertedGrams = 0;
  let co2AvoidedGrams = 0;
  let batchSavedKg = 0;
  let contaminationAlerts = 0;
  const binCounts = { recycle: 0, compost: 0, landfill: 0, dropoff: 0, split: 0 };

  for (const it of items) {
    totalGrams += Number(it.estimatedGrams) || 40;
    divertedGrams += it.divertedGrams;
    co2AvoidedGrams += it.co2AvoidedGrams;
    batchSavedKg += it.batchRiskKg;
    if (it.contaminationRisk === 'high' || it.contaminationRisk === 'critical') {
      contaminationAlerts += 1;
    }
    binCounts[it.bin] = (binCounts[it.bin] || 0) + 1;
  }

  const diversionRate = totalGrams > 0 ? Math.round((divertedGrams / totalGrams) * 100) : 0;
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const rulesLatencyMs = Number(Math.max(0.05, t1 - t0).toFixed(2));

  return {
    city,
    items,
    summary: {
      itemCount: items.length,
      totalGrams,
      divertedGrams,
      diversionRate,
      co2AvoidedGrams,
      batchSavedKg: Number(batchSavedKg.toFixed(1)),
      contaminationAlerts,
      binCounts,
    },
    rulesLatencyMs,
  };
}
