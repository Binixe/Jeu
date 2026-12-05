import * as THREE from "/node_modules/three/build/three.module.js";

export function createInteriorTexture(type) {
	const textureCanvas = document.createElement("canvas");
	textureCanvas.width = 512;
	textureCanvas.height = 512;
	const context = textureCanvas.getContext("2d");
	if (type === "wood") {
		const plankColors = ["#9b7552", "#a6815b", "#92704f", "#a07a54"];
		for (let row = 0; row < 8; row += 1) {
			const top = row * 64;
			context.fillStyle = plankColors[row % plankColors.length];
			context.fillRect(0, top, 512, 64);
			context.fillStyle = "rgba(54, 35, 23, 0.4)";
			context.fillRect(0, top, 512, 3);
			const offset = row % 2 === 0 ? 0 : -64;
			for (let x = offset; x < 512; x += 128) {
				context.fillStyle = "rgba(50, 33, 22, 0.38)";
				context.fillRect(x, top, 3, 64);
				context.strokeStyle = "rgba(239, 205, 157, 0.18)";
				context.lineWidth = 2;
				for (let grainY = top + 7; grainY < top + 61; grainY += 7) {
					context.beginPath();
					context.moveTo(x + 8, grainY);
					const wave = 2 + (grainY % 6);
					context.bezierCurveTo(x + 38, grainY - wave, x + 84, grainY + wave, x + 116, grainY - 2);
					context.stroke();
				}
			}
		}
	} else if (type === "tile" || type === "masonry" || type === "concrete") {
		const masonry = type === "masonry";
		const concrete = type === "concrete";
		const width = masonry ? 128 : concrete ? 256 : 64;
		const height = masonry ? 64 : width;
		context.fillStyle = masonry ? "#9b9487" : concrete ? "#909390" : "#979b90";
		context.fillRect(0, 0, 512, 512);
		for (let y = 0; y < 512; y += height) {
			const row = y / height;
			const offset = masonry && row % 2 ? -width / 2 : 0;
			for (let x = offset; x < 512; x += width) {
				const tileX = Math.floor((x + width) / width);
				const colors = masonry ? ["#ddd6ca", "#cfc8ba", "#e7e0d1"]
					: concrete ? ["#acaca4", "#b2b1a9", "#a9aba3"] : ["#e6e1d3", "#a7b3ac"];
				context.fillStyle = colors[(tileX + row) % colors.length];
				context.fillRect(x + 2, y + 2, width - 4, height - 4);
				context.fillStyle = "rgba(255,255,255,0.22)";
				context.fillRect(x + 2, y + 2, width - 4, 2);
				context.fillStyle = "rgba(49,52,47,0.16)";
				context.fillRect(x + 2, y + height - 5, width - 4, 3);
			}
		}
	} else if (type === "wallpaper") {
		context.fillStyle = "#d4d7ba";
		context.fillRect(0, 0, 512, 512);
		for (let x = 0; x < 512; x += 64) {
			context.fillStyle = "#bcc7a7";
			context.fillRect(x + 17, 0, 29, 512);
			context.fillStyle = "#e8dfc7";
			context.fillRect(x + 14, 0, 2, 512);
			context.fillRect(x + 47, 0, 2, 512);
		}
	} else if (type === "rug") {
		context.fillStyle = "#b96f55";
		context.fillRect(0, 0, 512, 512);
		context.strokeStyle = "#e7c58e";
		context.lineWidth = 14;
		context.strokeRect(22, 22, 468, 468);
		context.lineWidth = 4;
		context.strokeRect(43, 43, 426, 426);
		for (let x = 96; x < 480; x += 64) {
			for (let y = 96; y < 480; y += 64) {
				context.save();
				context.translate(x, y);
				context.rotate(Math.PI / 4);
				context.fillStyle = "#e7c58e";
				context.fillRect(-13, -13, 26, 26);
				context.restore();
			}
		}
	} else if (type === "furnitureWood") {
		context.fillStyle = "#8c6748";
		context.fillRect(0, 0, 512, 512);
		for (let x = 0; x < 512; x += 64) {
			context.fillStyle = x % 128 === 0
				? "rgba(54, 35, 23, 0.18)"
				: "rgba(239, 205, 157, 0.08)";
			context.fillRect(x, 0, 3, 512);
		}
		for (let line = 0; line < 24; line += 1) {
			const y = line * 23;
			context.strokeStyle = line % 2 === 0
				? "rgba(56, 35, 21, 0.2)"
				: "rgba(241, 210, 165, 0.16)";
			context.lineWidth = line % 3 === 0 ? 3 : 1;
			context.beginPath();
			context.moveTo(0, y);
			context.bezierCurveTo(150, y - 5, 328, y + 6, 512, y - 2);
			context.stroke();
		}
		for (const [x, y] of [[128, 128], [384, 352]]) {
			context.strokeStyle = "rgba(55, 34, 20, 0.32)";
			context.lineWidth = 3;
			context.beginPath();
			context.ellipse(x, y, 22, 10, 0.1, 0, Math.PI * 2);
			context.stroke();
		}
	} else if (type === "fabric") {
		context.fillStyle = "#9caea3";
		context.fillRect(0, 0, 512, 512);
		for (let line = 0; line < 512; line += 8) {
			context.strokeStyle = line % 16 === 0
				? "rgba(47, 70, 60, 0.12)"
				: "rgba(255, 255, 255, 0.12)";
			context.lineWidth = 2;
			context.beginPath();
			context.moveTo(line, 0);
			context.lineTo(line, 512);
			context.stroke();
			context.beginPath();
			context.moveTo(0, line);
			context.lineTo(512, line);
			context.stroke();
		}
	} else if (type === "paintedWood") {
		context.fillStyle = "#c3ad8b";
		context.fillRect(0, 0, 512, 512);
		for (let panel = 0; panel < 4; panel += 1) {
			const x = panel * 128 + 12;
			context.fillStyle = "rgba(75, 58, 42, 0.1)";
			context.fillRect(x, 12, 104, 488);
			context.strokeStyle = "rgba(238, 222, 194, 0.36)";
			context.lineWidth = 5;
			context.strokeRect(x + 10, 28, 84, 456);
		}
		for (let line = 0; line < 32; line += 1) {
			context.strokeStyle = "rgba(91, 67, 45, 0.1)";
			context.lineWidth = 1;
			context.beginPath();
			context.moveTo(0, line * 16);
			context.lineTo(512, line * 16 + 4);
			context.stroke();
		}
	} else if (type === "art") {
		context.fillStyle = "#b8d7d2";
		context.fillRect(0, 0, 512, 512);
		context.fillStyle = "#edc47d";
		context.beginPath();
		context.arc(382, 112, 52, 0, Math.PI * 2);
		context.fill();
		context.fillStyle = "#779b83";
		context.beginPath();
		context.moveTo(0, 326);
		context.bezierCurveTo(120, 236, 208, 290, 300, 228);
		context.bezierCurveTo(394, 170, 442, 218, 512, 194);
		context.lineTo(512, 512);
		context.lineTo(0, 512);
		context.closePath();
		context.fill();
		context.fillStyle = "#506f60";
		context.beginPath();
		context.moveTo(0, 392);
		context.bezierCurveTo(124, 344, 216, 418, 330, 350);
		context.bezierCurveTo(402, 310, 452, 332, 512, 296);
		context.lineTo(512, 512);
		context.lineTo(0, 512);
		context.closePath();
		context.fill();
	} else {
		context.fillStyle = "#e7dcc7";
		context.fillRect(0, 0, 512, 512);
		for (let index = 0; index < 1800; index += 1) {
			const x = (index * 197) % 512;
			const y = (index * 311) % 512;
			context.fillStyle = index % 2 === 0
				? "rgba(112, 91, 67, 0.14)"
				: "rgba(255, 255, 255, 0.22)";
			context.fillRect(x, y, 2, 2);
		}
		for (let index = 0; index < 120; index += 1) {
			const x = (index * 173) % 512;
			const y = (index * 293) % 512;
			context.fillStyle = index % 2 === 0
				? "rgba(145, 118, 83, 0.035)"
				: "rgba(255, 255, 255, 0.06)";
			context.beginPath();
			context.ellipse(x, y, 12 + (index % 5) * 3, 5 + (index % 3) * 2, index * 0.13, 0, Math.PI * 2);
			context.fill();
		}
	}
	if (type !== "art") {
		for (let index = 0; index < 2800; index++) {
			const x = (Math.imul(index + 73, 19391) ^ (index >>> 2)) & 511;
			const y = (Math.imul(index + 29, 68111) ^ (index >>> 5)) & 511;
			context.fillStyle = index % 2 ? "rgba(40,34,26,0.09)" : "rgba(255,251,232,0.14)";
			context.fillRect(x, y, 1 + index % 3, 1);
		}
	}
	const texture = new THREE.CanvasTexture(textureCanvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	texture.wrapS = THREE.RepeatWrapping;
	texture.wrapT = THREE.RepeatWrapping;
	texture.anisotropy = 8;
	return texture;
}

export function createReliefTexture(texture) {
	const relief = texture.clone();
	relief.colorSpace = THREE.NoColorSpace;
	return relief;
}

export function setFloorTextureScale(mesh, tileSize = 3.2) {
	const { position, uv, normal } = mesh.geometry.attributes;
	for (let index = 0; index < uv.count; index++) {
		if (normal.getY(index) < 0.9) continue;
		uv.setXY(index,
			(position.getX(index) + mesh.position.x) / tileSize,
			-(position.getZ(index) + mesh.position.z) / tileSize,
		);
	}
	return mesh;
}
