export const biteLocations = {
	leftArm: { label: "bras gauche", side: 1, position: [0.22, -0.41, 0.17] },
	rightArm: { label: "bras droit", side: -1, position: [-0.22, -0.41, 0.17] },
	leftHand: { label: "main gauche", side: 1, position: [0.27, -0.70, 0.23] },
	rightHand: { label: "main droite", side: -1, position: [-0.27, -0.70, 0.23] },
	neck: { label: "cou", position: [0, 0.43, 0.18] },
	belly: { label: "ventre", position: [0, -0.37, 0.32] },
	head: { label: "tête", position: [0, 1.05, 0.38] },
};

const biteZones = [
	["leftArm", "rightArm"],
	["leftHand", "rightHand"],
	["neck"],
	["belly"],
	["head"],
];

export function pickBiteLocation(roll = Math.random(), sideRoll = Math.random()) {
	const sites = biteZones[Math.floor(roll * biteZones.length)];
	return sites[Math.floor(sideRoll * sites.length)];
}
