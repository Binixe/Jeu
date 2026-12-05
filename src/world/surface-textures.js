import * as THREE from "/node_modules/three/build/three.module.js";

export function createSurfaceTexture(base, finish) {
	const size = 128;
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = size;
	const context = canvas.getContext("2d");
	const pixels = context.createImageData(size, size);
	let seed = 28;

	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
			const grain = (seed >>> 24) / 255 - 0.5;
			const mottling = Math.sin(x * Math.PI / 32 + Math.sin(y * Math.PI / 32))
				+ Math.cos((2 * x + 3 * y) * Math.PI / 64);
			let variation = grain * 19 + mottling * 4;
			if (finish === "grass") variation += mottling * 6 + (grain > 0.36 ? 13 : 0);
			if (finish === "paving") {
				const row = Math.floor(y / 32);
				const joint = y % 32 === 0 || (x + (row % 2) * 32) % 64 === 0;
				variation += joint ? -29 : 5 * Math.sin(row + Math.floor((x + row % 2 * 32) / 64) * 3);
			}
			if (finish === "roof") {
				const row = Math.floor(y / 16);
				const seam = (x + row % 2 * 16) % 32 === 0;
				variation += seam ? -15 : (y % 16) * 1.6 - 12;
			}
			const index = (y * size + x) * 4;
			for (let channel = 0; channel < 3; channel++) {
				pixels.data[index + channel] = base[channel] + variation;
			}
			pixels.data[index + 3] = 255;
		}
	}

	context.putImageData(pixels, 0, 0);
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
	texture.anisotropy = 4;
	return texture;
}
