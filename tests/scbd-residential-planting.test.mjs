import test from 'node:test';
import assert from 'node:assert/strict';
import { scbdPlantingMask } from '../src/world/vegetation/scbd-planting-mask.js';

test('Lot 24 arrival and Lot 20 courts reject intersecting scatter, retain side trees', () => {
  const {owns} = scbdPlantingMask({REC:{a:[]}});
  for (const [x,z] of [
    [-1847.52,4607.47], [-1686.93,4803.39], [-1641.03,4813.13],
    [-1694.5,4822.5], [-1686.5,4825.8], [-1716.1,4789.4],
  ]) assert.ok(owns(x,z), 'scatter at '+x+','+z);
  for (const [x,z] of [
    [-1847.87,4595.95], [-1722.51,4822.73], [-1721.15,4832.07],
    [-1642.35,4830.83], [-1650.09,4797.35], [-1678.45,4803.14],
  ]) assert.ok(!owns(x,z), 'overbroad mask at '+x+','+z);
});
