import * as THREE from "/node_modules/three/build/three.module.js";

const dayLength = 20 * 60;
const startHour = 8;

export function createDayNightCycle(scene, streetLighting, clock) {
	const ambient = new THREE.HemisphereLight();
	const sun = new THREE.DirectionalLight();
	const moon = new THREE.DirectionalLight(0x8daeff, 0.7);
	moon.position.set(8, 12, -9);
	const roomLight = new THREE.DirectionalLight(0xffe4c4, 1.65);
	scene.add(ambient, sun, sun.target, moon, roomLight, roomLight.target);

	sun.castShadow = true;
	const shadowResolution = window.innerWidth < 700 ? 1024 : 2048;
	sun.shadow.mapSize.set(shadowResolution, shadowResolution);
	Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 85 });
	sun.shadow.camera.updateProjectionMatrix();
	sun.shadow.normalBias = 0.035;
	sun.shadow.bias = -0.00015;
	sun.shadow.radius = 2;

	roomLight.castShadow = true;
	roomLight.shadow.mapSize.set(1024, 1024);
	Object.assign(roomLight.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 0.5, far: 32 });
	roomLight.shadow.camera.updateProjectionMatrix();
	roomLight.shadow.normalBias = 0.025;
	roomLight.shadow.bias = -0.00015;
	roomLight.shadow.radius = 2;

	const nightSky = new THREE.Color(0x172946);
	const twilightSky = new THREE.Color(0xe49d78);
	const daySky = new THREE.Color(0xb9d7d0);
	const roomBackground = new THREE.Color(0x373239);
	const daylight = new THREE.Color(0xfff0ce);
	const sunsetLight = new THREE.Color(0xffad75);
	const nightAmbient = new THREE.Color(0x91aaff);
	const dayAmbient = new THREE.Color(0xe6f4ff);
	const nightGround = new THREE.Color(0x535571);
	const dayGround = new THREE.Color(0x859575);
	const sky = new THREE.Color();
	const fog = new THREE.Fog(sky, 25, 68);
	let elapsed = 0;
	let displayedMinute = -1;

	function update(delta, playerPosition, indoors) {
		elapsed = (elapsed + delta) % dayLength;
		const hour = (startHour + elapsed * 24 / dayLength) % 24;
		const angle = (hour - 6) * Math.PI / 12;
		const height = Math.sin(angle);
		const day = THREE.MathUtils.smoothstep(height, -0.16, 0.4);
		const dusk = 1 - THREE.MathUtils.smoothstep(Math.abs(height), 0, 0.38);
		sky.copy(nightSky).lerp(daySky, day).lerp(twilightSky, dusk * 0.65);
		fog.color.copy(sky);
		scene.background = indoors ? roomBackground : sky;
		scene.fog = indoors ? null : fog;

		ambient.color.copy(nightAmbient).lerp(dayAmbient, indoors ? 0.8 : day);
		ambient.groundColor.copy(nightGround).lerp(dayGround, indoors ? 0.8 : day);
		ambient.intensity = indoors ? 1.40 : THREE.MathUtils.lerp(0.85, 1.42, day);
		roomLight.visible = indoors;
		if (indoors) {
			roomLight.target.position.copy(playerPosition);
			roomLight.position.copy(playerPosition).add(roomOffset);
		}
		sun.visible = !indoors && height > 0;
		sun.intensity = 2.4 * THREE.MathUtils.smoothstep(height, 0, 0.55);
		sun.color.copy(daylight).lerp(sunsetLight, dusk);
		sun.target.position.set(playerPosition.x, 0, playerPosition.z);
		sun.position.copy(sun.target.position).add(
			sunOffset.set(-24 * Math.cos(angle), 9 + 29 * Math.max(0, height), 13),
		);
		moon.intensity = indoors ? 0 : (1 - day) * 0.8;
		streetLighting.setLevel(1 - THREE.MathUtils.smoothstep(height, -0.12, 0.13));

		const minute = Math.floor(hour * 60);
		if (minute !== displayedMinute) {
			displayedMinute = minute;
			const hours = String(Math.floor(minute / 60)).padStart(2, "0");
			const minutes = String(minute % 60).padStart(2, "0");
			clock.textContent = `${hours}:${minutes}`;
		}
	}

	const sunOffset = new THREE.Vector3();
	const roomOffset = new THREE.Vector3(5, 12, 7);
	return {
		update,
		reset() { elapsed = 0; },
	};
}
