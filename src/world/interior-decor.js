import * as THREE from "/node_modules/three/build/three.module.js";

export function createInteriorDecor(materials) {
	const box = new THREE.BoxGeometry(1, 1, 1);
	const cylinder = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
	const pot = new THREE.CylinderGeometry(0.5, 0.36, 1, 10);
	const leaf = new THREE.SphereGeometry(0.5, 8, 5);
	const shade = new THREE.CylinderGeometry(0.31, 0.5, 1, 12);
	const paint = color => new THREE.MeshStandardMaterial({ color, roughness: 0.86 });
	const paper = paint(0xe4ddca);
	const clay = paint(0xaf6e54);
	const soil = paint(0x5a4335);
	const leaves = [0x526d48, 0x68894c, 0x8c9d56].map(paint);
	const accents = [0xa66c52, 0x547e80, 0xb49759, 0x755b81].map(paint);
	const dark = paint(0x374141);
	const glass = new THREE.MeshStandardMaterial({ color: 0x607a83, metalness: 0.12, roughness: 0.32 });
	const lampFabric = new THREE.MeshStandardMaterial({
		color: 0xf3dba7, emissive: 0x7d4920, emissiveIntensity: 0.24, roughness: 0.95,
	});
	const artwork = new THREE.MeshStandardMaterial({ map: materials.interiorPictureTexture, roughness: 0.9 });
	const cardboard = paint(0xb39465);
	const tape = paint(0xd0b384);

	function add(parent, shape, material, x, y, z, width, height, depth) {
		const mesh = new THREE.Mesh(shape, material);
		mesh.position.set(x, y, z);
		mesh.scale.set(width, height, depth);
		mesh.userData.decorative = true;
		parent.add(mesh);
		return mesh;
	}

	function plant(parent, x, y, z, size = 1) {
		add(parent, pot, clay, x, y + 0.13 * size, z, 0.34 * size, 0.26 * size, 0.34 * size);
		add(parent, cylinder, soil, x, y + 0.25 * size, z, 0.30 * size, 0.035 * size, 0.30 * size);
		for (let index = 0; index < 5; index++) {
			const angle = index * Math.PI * 0.4;
			const sprig = add(parent, leaf, leaves[index % 3],
				x + Math.sin(angle) * size * 0.12, y + (0.39 + 0.025 * (index % 2)) * size,
				z + Math.cos(angle) * size * 0.12, 0.14 * size, 0.36 * size, 0.13 * size);
			sprig.rotation.order = "YXZ";
			sprig.rotation.set(0.53, angle, 0);
		}
	}

	function lamp(parent, x, y, z, size = 1) {
		add(parent, cylinder, dark, x, y + 0.025 * size, z, 0.24 * size, 0.05 * size, 0.24 * size);
		add(parent, cylinder, dark, x, y + 0.22 * size, z, 0.045 * size, 0.4 * size, 0.045 * size);
		add(parent, shade, lampFabric, x, y + 0.45 * size, z, 0.34 * size, 0.25 * size, 0.34 * size);
	}

	function books(parent, x, y, z, palette = 0) {
		for (let index = 0; index < 3; index++) {
			const height = 0.055;
			const cover = accents[(index + palette) % accents.length];
			const offsetX = x + index * 0.026;
			const top = y + index * height;
			add(parent, box, cover, offsetX, top + height / 2, z, 0.22 - index * 0.027, height, 0.17);
			add(parent, box, paper, offsetX, top + height / 2, z + 0.084, 0.18 - index * 0.027, 0.029, 0.008);
		}
	}

	function mug(parent, x, y, z, palette = 0) {
		const material = accents[palette % accents.length];
		add(parent, cylinder, material, x, y + 0.062, z, 0.105, 0.124, 0.105);
		add(parent, cylinder, dark, x, y + 0.123, z, 0.076, 0.006, 0.076);
		add(parent, box, material, x + 0.066, y + 0.075, z, 0.045, 0.047, 0.022);
	}

	function dishes(parent, x, y, z) {
		for (let index = 0; index < 3; index++) {
			add(parent, cylinder, paper, x, y + 0.015 + index * 0.018, z, 0.25 - index * 0.023, 0.022, 0.25 - index * 0.023);
		}
	}

	function picture(parent, x, y, z, width = 0.78, height = 0.56) {
		add(parent, box, materials.interiorTrimMaterial, x, y, z, width, height, 0.055);
		add(parent, box, artwork, x, y, z + 0.033, width - 0.09, height - 0.09, 0.012);
	}

	function screen(parent, x, y, z, width = 0.72) {
		add(parent, box, dark, x, y + 0.035, z, width * 0.46, 0.07, 0.25);
		add(parent, box, dark, x, y + 0.32, z, width, 0.43, 0.11);
		add(parent, box, glass, x, y + 0.32, z + 0.063, width - 0.085, 0.345, 0.017);
	}

	function parcel(parent, x, y, z, width = 0.35, height = 0.29, depth = 0.34) {
		add(parent, box, cardboard, x, y + height / 2, z, width, height, depth);
		add(parent, box, tape, x, y + height + 0.005, z, width * 0.20, 0.01, depth);
		add(parent, box, paper, x + width * 0.22, y + height * 0.62, z + depth / 2 + 0.004, width * 0.26, height * 0.20, 0.009);
	}

	function supplies(parent, x, y, z, width, palette) {
		for (let index = 0; index < 4; index++) {
			const itemX = x + width * (index - 1.5) / 4.7;
			const material = accents[(palette + index) % accents.length];
			if (index % 2 === 0) {
				add(parent, cylinder, material, itemX, y + 0.075, z, 0.105, 0.15, 0.105);
				add(parent, cylinder, paper, itemX, y + 0.151, z, 0.096, 0.022, 0.096);
			} else {
				add(parent, box, material, itemX, y + 0.09, z, 0.10, 0.18, 0.11);
				add(parent, box, paper, itemX, y + 0.10, z + 0.056, 0.075, 0.058, 0.006);
			}
		}
	}

	function board(parent, x, y, z, width, height) {
		add(parent, box, materials.interiorTrimMaterial, x, y, z, width, height, 0.065);
		add(parent, box, dark, x, y, z + 0.037, width - 0.11, height - 0.11, 0.018);
		for (let index = 0; index < 5; index++) {
			const column = index % 2 ? 0.22 : -0.22;
			add(parent, box, paper, x + width * column, y + height * (0.29 - index * 0.13), z + 0.05,
				width * (0.20 + index % 3 * 0.035), 0.018, 0.008);
		}
	}

	return { plant, lamp, books, mug, dishes, picture, screen, parcel, supplies, board };
}
