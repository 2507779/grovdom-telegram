const { DateTime } = require('luxon');

function decayValue(value, hours, rate) {
  return Math.max(0, value - rate * hours);
}

function updatePlantState(plant) {
  const now = DateTime.now();
  const lastUpdate = DateTime.fromSQL(plant.last_update);
  const hours = now.diff(lastUpdate, 'hours').hours;

  if (hours < 0.05) return plant;

  let { moisture, light, nutrition, health, disease, stage } = plant;

  moisture = decayValue(moisture, hours, 8);
  light = decayValue(light, hours, 10);
  nutrition = decayValue(nutrition, hours, 4);

  if (!disease) {
    if (moisture > 85 && light < 40) disease = 'powdery_mildew';
    if (moisture > 90 && health < 30) disease = 'root_rot';
  }

  if (disease) {
    health = Math.max(0, health - 5 * hours);
  }

  const minParam = Math.min(moisture, light, nutrition);
  if (!disease) {
    health = Math.max(0, health - (100 - minParam) * 0.08 * hours);
  }

  if (stage < 4 && health > 50 && !disease && moisture > 30 && light > 30 && nutrition > 30) {
    const growthProgress = Math.min(hours, 2) * 0.5;
    stage = Math.min(4, stage + growthProgress);
  }

  return {
    ...plant,
    stage: Math.floor(stage),
    moisture: Math.round(moisture),
    light: Math.round(light),
    nutrition: Math.round(nutrition),
    health: Math.round(health),
    disease,
    last_update: now.toSQL()
  };
}

module.exports = { updatePlantState };