/**
 * One normalised suit-energy pool, fraction [0,1]. Jets, tool work and Shield
 * upkeep are continuous requests on this allocator. Shield absorption debits
 * the same pool afterwards; there is no second battery.
 */

import { packRechargeMultiplier } from './packs.js';

function asPackActor(pack) {
  if (typeof pack === 'string' || pack == null) return { pack: pack || 'energy' };
  if (typeof pack.pack === 'string' || (pack.pack && typeof pack.pack === 'object')) return pack;
  if (typeof pack.id === 'string') return { pack };
  return { pack: 'energy' };
}

/**
 * Passive Energy-pack rate is `suit.recharge`. Any other pack uses intrinsic
 * recharge. Energy returns `suit.recharge` itself so the 1.5 multiplier stays
 * bit-identical to the traversal constant (intrinsic * 1.5 is not that value).
 */
export function rechargeRate(suit, pack = 'energy') {
  const multiplier = packRechargeMultiplier(asPackActor(pack));
  if (multiplier === 1.5) return suit.recharge;
  return suit.intrinsicRecharge * multiplier;
}

/**
 * Pay one common fraction of this tick's continuous demand.
 * `requests` values are energy fractions already scaled by dt.
 */
export function takeContinuous(energy, requests = {}) {
  const jet = Math.max(0, requests.jet || 0);
  const tool = Math.max(0, requests.tool || 0);
  const shield = Math.max(0, requests.shield || 0);
  const weaponBeam = Math.max(0, requests.weaponBeam || 0);
  const requested = jet + tool + shield + weaponBeam;
  const available = Math.max(0, Number.isFinite(energy) ? energy : 0);
  if (!(requested > 0)) {
    return { energy: available, fraction: 0, paid: { jet: 0, tool: 0, shield: 0, weaponBeam: 0 } };
  }
  const fraction = Math.min(1, available / requested);
  return {
    energy: available - requested * fraction,
    fraction,
    paid: {
      jet: jet * fraction,
      tool: tool * fraction,
      shield: shield * fraction,
      weaponBeam: weaponBeam * fraction,
    },
  };
}

/** Display percent. The pool itself stays in [0,1]. */
export function energyPercent(energy) {
  return 100 * Math.max(0, Math.min(1, energy));
}
