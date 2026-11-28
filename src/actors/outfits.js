import * as THREE from "/node_modules/three/build/three.module.js";
import { addGelPart, addSlimeTorso } from "./slime.js";

const fabrics = {
	shirt: { primary: 0x336fa5, trim: 0xdce9ef },
	hoodie: { primary: 0x754c8f, trim: 0xcba9df },
	jacket: { primary: 0x97644a, trim: 0xd3aa7e },
	armor: { primary: 0x354a4e, trim: 0x8296a0 },
	plaid: { primary: 0xa24f4b, trim: 0xe7ba95 },
	raincoat: { primary: 0xe7b234, trim: 0x66532c },
	leather: { primary: 0x51362d, trim: 0xd49a62 },
};

export function getOutfitColors(style) {
	return fabrics[style];
}

export function createOutfitView(slime, armPivots) {
	const appearances = new Map();
	for (const [style, colors] of Object.entries(fabrics)) {
		const fabric = new THREE.MeshStandardMaterial({ color: colors.primary, roughness: 0.84 });
		const trim = new THREE.MeshStandardMaterial({ color: colors.trim, roughness: 0.78 });
		const torso = new THREE.Group();
		slime.add(torso);
		addSlimeTorso(torso, fabric, 1.07);

		if (style === "shirt") {
			addGelPart(torso, trim, 0, 0.19, 0.32, 0.36, 0.055, 0.038);
		} else if (style === "hoodie") {
			addGelPart(torso, trim, 0, 0.34, -0.16, 0.4, 0.26, 0.28);
			addGelPart(torso, trim, 0, -0.34, 0.37, 0.22, 0.11, 0.045);
		} else if (style === "plaid") {
			for (const x of [-0.19, 0.19]) addGelPart(torso, trim, x, -0.04, 0.37, 0.024, 0.27, 0.031);
			for (const y of [-0.22, -0.06, 0.10]) addGelPart(torso, trim, 0, y, 0.36, 0.27, 0.023, 0.05);
		} else if (style === "armor") {
			for (const side of [-1, 1]) {
				addGelPart(torso, trim, side * 0.18, -0.045, 0.34, 0.15, 0.22, 0.074);
			}
		} else {
			addGelPart(torso, trim, 0, -0.13, 0.37, 0.032, 0.40, 0.051);
			if (style === "raincoat") addGelPart(torso, fabric, 0, 0.36, -0.17, 0.40, 0.23, 0.27);
		}

		const sleeves = armPivots.map(({ group, side }) => {
			const sleeve = new THREE.Group();
			group.add(sleeve);
			const upper = addGelPart(sleeve, fabric, side * 0.085, -0.14, 0, 0.177, 0.30, 0.182);
			upper.rotation.z = side * 0.29;
			if (["jacket", "armor", "raincoat", "leather"].includes(style)) {
				addGelPart(sleeve, trim, side * 0.23, -0.475, 0.06, 0.148, 0.20, 0.155);
			}
			return sleeve;
		});
		const parts = [torso, ...sleeves];
		for (const part of parts) part.visible = false;
		appearances.set(style, parts);
	}

	let visibleParts = [];
	return function showOutfit(style) {
		for (const part of visibleParts) part.visible = false;
		visibleParts = appearances.get(style) ?? [];
		for (const part of visibleParts) part.visible = true;
	};
}

export function createBackpackView(slime) {
	const styles = [
		["daypack", 0x4c688a, 0.34, 0.34, 0.22],
		["hiking", 0x6a7950, 0.39, 0.44, 0.25],
		["expedition", 0x875345, 0.43, 0.51, 0.29],
	];
	const packs = new Map();
	const strapMaterial = new THREE.MeshStandardMaterial({ color: 0x3e3a34, roughness: 0.9 });
	const buckleMaterial = new THREE.MeshStandardMaterial({ color: 0xb4a389, roughness: 0.68 });
	for (const [style, color, width, height, depth] of styles) {
		const group = new THREE.Group();
		slime.add(group);
		group.visible = false;
		const fabric = new THREE.MeshStandardMaterial({ color, roughness: 0.85 });
		addGelPart(group, fabric, 0, -0.02, -0.43, width, height, depth);
		addGelPart(group, strapMaterial, 0, -0.11, -0.43 - depth * 0.83, width * 0.72, height * 0.49, 0.07);
		addGelPart(group, buckleMaterial, 0, 0.06, -0.43 - depth, 0.10, 0.034, 0.025);
		for (const side of [-1, 1]) {
			const strap = addGelPart(group, strapMaterial, side * 0.33, 0.015, 0.33, 0.043, 0.37, 0.055);
			strap.rotation.z = side * -0.17;
			addGelPart(group, strapMaterial, side * 0.29, 0.33, -0.02, 0.064, 0.08, 0.33);
		}
		packs.set(style, group);
	}
	let activePack;
	return function showBackpack(style) {
		if (activePack) activePack.visible = false;
		activePack = packs.get(style);
		if (activePack) activePack.visible = true;
	};
}
