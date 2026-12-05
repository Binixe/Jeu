import * as THREE from "/node_modules/three/build/three.module.js";

export function showZombieHealth(enemy, now) {
	if (!enemy.healthBar) {
		const canvas = document.createElement("canvas");
		canvas.width = 96;
		canvas.height = 14;
		const context = canvas.getContext("2d");
		const texture = new THREE.CanvasTexture(canvas);
		texture.colorSpace = THREE.SRGBColorSpace;
		const material = new THREE.SpriteMaterial({ map: texture, depthWrite: false, toneMapped: false });
		const sprite = new THREE.Sprite(material);
		sprite.position.y = enemy.building ? 1.48 : 1.29;
		sprite.scale.set(0.94, 0.137, 1);
		enemy.group.add(sprite);
		enemy.healthBar = { sprite, context, texture, until: 0 };
	}

	const bar = enemy.healthBar;
	const fraction = enemy.health / enemy.maxHealth;
	bar.context.fillStyle = "#1e2524";
	bar.context.fillRect(0, 0, 96, 14);
	bar.context.fillStyle = fraction > 0.5 ? "#87cf91" : fraction > 0.25 ? "#e4bd70" : "#e07769";
	bar.context.fillRect(3, 3, Math.round(90 * fraction), 8);
	bar.texture.needsUpdate = true;
	bar.sprite.visible = true;
	bar.until = now + 2800;
}

export function hideZombieHealth(enemy) {
	if (enemy.healthBar) enemy.healthBar.sprite.visible = false;
}
