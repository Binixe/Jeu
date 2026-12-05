const itemTypes = {
	bandage: { kind: "medical", healing: 25, weight: 100 },
	médicaments: { kind: "medical", healing: 40, weight: 200 },
	"bouteille d’eau": { kind: "thirst", restoring: 45, weight: 600 },
	"paquet de biscuits": { kind: "hunger", restoring: 25, weight: 250 },
	"boîte de haricots": { kind: "hunger", restoring: 40, weight: 500 },
	conserve: { kind: "hunger", restoring: 40, weight: 500 },
	"boîte de conserve": { kind: "hunger", restoring: 40, weight: 500 },
	"couteau de cuisine": { kind: "weapon", slot: "hand", meleeModel: "knife", damage: 34, weight: 400 },
	"batte de baseball": { kind: "weapon", slot: "hand", meleeModel: "bat", damage: 46, reach: 3.8, weight: 780 },
	"pied-de-biche": { kind: "weapon", slot: "hand", meleeModel: "crowbar", damage: 58, reach: 3.5, weight: 1450 },
	"clé anglaise": { kind: "weapon", slot: "hand", meleeModel: "wrench", damage: 40, reach: 2.8, weight: 650 },
	tuyau: { kind: "weapon", slot: "hand", meleeModel: "pipe", damage: 50, reach: 3.4, weight: 1220 },
	"club de golf": { kind: "weapon", slot: "hand", meleeModel: "golfClub", damage: 38, reach: 4.1, weight: 690 },
	poêle: { kind: "weapon", slot: "hand", meleeModel: "fryingPan", damage: 30, reach: 2.6, weight: 880 },
	pistolet: { kind: "weapon", slot: "hand", ranged: true, firearmModel: "pistol", damage: 52, weight: 850 },
	"fusil à pompe": {
		kind: "weapon", slot: "hand", ranged: true, firearmModel: "shotgun", damage: 18, pellets: 6,
		reach: 10, spread: 23, cooldown: 850, noiseRadius: 30, weight: 2850,
	},
	vêtements: { kind: "clothing", slot: "outfit", appearance: "shirt", weight: 450 },
	"sweat à capuche": { kind: "clothing", slot: "outfit", appearance: "hoodie", weight: 700 },
	"chemise à carreaux": { kind: "clothing", slot: "outfit", appearance: "plaid", weight: 450 },
	"imperméable jaune": { kind: "clothing", slot: "outfit", appearance: "raincoat", weight: 750 },
	"veste en cuir": {
		kind: "clothing", slot: "outfit", appearance: "leather", weight: 950,
		protection: { bite: 0.12, laceration: 0.24, scratch: 0.42 },
	},
	"veste renforcée": {
		kind: "clothing", slot: "outfit", appearance: "jacket", weight: 1100,
		protection: { bite: 0.20, laceration: 0.35, scratch: 0.55 },
	},
	"tenue de protection": {
		kind: "clothing", slot: "outfit", appearance: "armor", weight: 1800,
		protection: { bite: 0.45, laceration: 0.60, scratch: 0.75 },
	},
	"sac à dos léger": { kind: "backpack", slot: "backpack", appearance: "daypack", weight: 450, extraCapacity: 3000 },
	"sac de randonnée": { kind: "backpack", slot: "backpack", appearance: "hiking", weight: 850, extraCapacity: 6000 },
	"sac d’expédition": { kind: "backpack", slot: "backpack", appearance: "expedition", weight: 1350, extraCapacity: 10000 },
};

export function createInventoryItem(name) {
	const type = Object.hasOwn(itemTypes, name) ? itemTypes[name] : { kind: "supply", weight: 300 };
	return { name, ...type };
}

export function outfitBlocksWound(outfit, wound, roll = Math.random()) {
	return roll < (outfit?.protection?.[wound] ?? 0);
}
