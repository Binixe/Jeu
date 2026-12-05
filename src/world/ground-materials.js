import * as THREE from "/node_modules/three/build/three.module.js";

const tileResolution = 512;

function hash(x, y, seed) {
	const value = Math.imul(x + seed, 374761393) + Math.imul(y, 668265263);
	const mixed = Math.imul(value ^ (value >>> 13), 1274126177);
	return ((mixed ^ (mixed >>> 16)) >>> 0) / 4294967295;
}

function tileNoise(u, v, cells, seed) {
	const x = Math.floor(u * cells);
	const y = Math.floor(v * cells);
	const tx = u * cells - x;
	const ty = v * cells - y;
	const fx = tx * tx * (3 - 2 * tx);
	const fy = ty * ty * (3 - 2 * ty);
	const xNext = (x + 1) % cells;
	const yNext = (y + 1) % cells;
	return THREE.MathUtils.lerp(
		THREE.MathUtils.lerp(hash(x, y, seed), hash(xNext, y, seed), fx),
		THREE.MathUtils.lerp(hash(x, yNext, seed), hash(xNext, yNext, seed), fx),
		fy,
	);
}

function createMaterial(sample, bumpScale, roughness) {
	const colorCanvas = document.createElement("canvas");
	const heightCanvas = document.createElement("canvas");
	colorCanvas.width = colorCanvas.height = heightCanvas.width = heightCanvas.height = tileResolution;
	const colorContext = colorCanvas.getContext("2d");
	const heightContext = heightCanvas.getContext("2d");
	const color = colorContext.createImageData(tileResolution, tileResolution);
	const height = heightContext.createImageData(tileResolution, tileResolution);
	const pixel = { red: 0, green: 0, blue: 0, relief: 0 };

	for (let y = 0; y < tileResolution; y++) {
		for (let x = 0; x < tileResolution; x++) {
			const index = (y * tileResolution + x) * 4;
			sample(x / tileResolution, y / tileResolution, hash(x, y, 23), pixel);
			color.data[index] = pixel.red;
			color.data[index + 1] = pixel.green;
			color.data[index + 2] = pixel.blue;
			height.data[index] = height.data[index + 1] = height.data[index + 2] = pixel.relief;
			color.data[index + 3] = height.data[index + 3] = 255;
		}
	}

	colorContext.putImageData(color, 0, 0);
	heightContext.putImageData(height, 0, 0);
	const map = new THREE.CanvasTexture(colorCanvas);
	const bumpMap = new THREE.CanvasTexture(heightCanvas);
	map.colorSpace = THREE.SRGBColorSpace;
	for (const texture of [map, bumpMap]) {
		texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
		texture.anisotropy = 8;
	}
	return new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale, roughness });
}

export function createGroundMaterials() {
	const grass = createMaterial((u, v, grain, pixel) => {
		const cover = THREE.MathUtils.smoothstep(tileNoise(u, v, 7, 37), 0.16, 0.8);
		const clumps = tileNoise(u, v, 48, 17) - 0.5;
		const tint = 20 * clumps + 16 * (grain - 0.5);
		pixel.red = THREE.MathUtils.lerp(119, 87, cover) + tint;
		pixel.green = THREE.MathUtils.lerp(111, 130, cover) + tint;
		pixel.blue = THREE.MathUtils.lerp(73, 62, cover) + tint;
		pixel.relief = 110 + clumps * 65 + grain * 33;
	}, 0.018, 0.99);
	grass.vertexColors = true;

	const asphalt = createMaterial((u, v, grain, pixel) => {
		const wear = tileNoise(u, v, 6, 62) - 0.5;
		const aggregate = tileNoise(u, v, 110, 31) - 0.5;
		const seam = Math.abs(tileNoise(u, v, 17, 81) - 0.5);
		const crack = (1 - THREE.MathUtils.smoothstep(seam, 0.002, 0.025))
			* THREE.MathUtils.smoothstep(wear, 0.12, 0.35);
		const tone = 83 + wear * 18 + aggregate * 20 + (grain - 0.5) * 12 - crack * 27;
		pixel.red = tone * 0.94;
		pixel.green = tone;
		pixel.blue = tone * 1.04;
		pixel.relief = 117 + aggregate * 72 + grain * 21 - crack * 70;
	}, 0.011, 0.92);

	const paving = createMaterial((u, v, grain, pixel) => {
		const row = Math.floor(v * 8);
		const staggered = u * 4 + (row % 2) * 0.5;
		const horizontal = v * 8 - row;
		const vertical = staggered - Math.floor(staggered);
		const edge = Math.min(horizontal, 1 - horizontal, vertical * 2, (1 - vertical) * 2);
		const bevel = THREE.MathUtils.smoothstep(edge, 0.016, 0.068);
		const stone = hash(Math.floor(staggered) % 4, row, 66) - 0.5;
		const flecks = (tileNoise(u, v, 66, 14) - 0.5) * 14 + (grain - 0.5) * 12;
		const tone = THREE.MathUtils.lerp(110, 176 + stone * 23 + flecks, bevel);
		pixel.red = tone * 1.04;
		pixel.green = tone;
		pixel.blue = tone * 0.91;
		pixel.relief = 54 + bevel * (130 + flecks);
	}, 0.026, 0.88);

	const curb = new THREE.MeshStandardMaterial({ color: 0xaaa79a, roughness: 0.9 });
	return { grass, asphalt, paving, curb };
}
