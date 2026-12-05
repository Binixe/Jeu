export const woundTypes = ["bite", "laceration", "scratch"];
const bleedingDamage = { bite: 2, laceration: 1, scratch: 0 };

export function createSurvivalState() {
	const playerHealth = { current: 100, max: 100 };
	const playerNeeds = {
		hunger: { current: 100, max: 100, interval: 3, damage: 3 },
		thirst: { current: 100, max: 100, interval: 2, damage: 5 },
	};
	const wounds = new Map();
	return { playerHealth, playerNeeds, wounds };
}

export function getBleedingRate(wounds) {
	let rate = 0;
	for (const type of wounds.keys()) rate += bleedingDamage[type];
	return rate;
}

export function tickBleeding(wounds, delta) {
	let damage = 0;
	for (const [type, wound] of wounds) {
		const rate = bleedingDamage[type];
		if (rate === 0) continue;
		wound.bleedingElapsed += delta;
		const seconds = Math.floor(wound.bleedingElapsed);
		wound.bleedingElapsed -= seconds;
		damage += rate * seconds;
	}
	return damage;
}
