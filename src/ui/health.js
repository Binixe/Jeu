import { getBleedingRate, woundTypes } from "../gameplay/survival.js";
import { biteLocations } from "../gameplay/bites.js";

export function createHealthView(healthPanel, { playerHealth, playerNeeds, wounds }) {
	const healthPortrait = document.querySelector("#health-portrait");
	const healthMeter = document.querySelector("#health-meter");
	const healthMeterFill = document.querySelector("#health-meter-fill");
	const healthValue = document.querySelector("#health-value");
	const healthCondition = document.querySelector("#health-condition");
	const healthPain = document.querySelector("#health-pain");
	const healthBleeding = document.querySelector("#health-bleeding");
	const healthNoWounds = document.querySelector("#health-no-wounds");
	const healthWounds = document.querySelector("#health-wounds");
	const healthWoundItems = healthWounds.querySelectorAll("[data-wound]");
	const biteEntry = healthWounds.querySelector('[data-wound="bite"]');
	const biteMarkers = healthPortrait.querySelectorAll("[data-bite-location]");
	const statusIcons = Object.fromEntries(
		[...Object.keys(playerNeeds), "pain", "bleeding", ...woundTypes].map(name => [
			name, document.querySelector("#status-" + name),
		]),
	);

	function isInPain() {
		return wounds.size > 0 || playerHealth.current <= 70;
	}

	function updateHealthPanel(gameOver) {
		const health = Math.round(playerHealth.current * 100 / playerHealth.max);
		const hasWounds = wounds.size > 0;
		healthMeterFill.style.height = health + "%";
		healthValue.textContent = health + " %";
		healthMeter.setAttribute("aria-valuenow", String(health));
		healthMeter.toggleAttribute("data-critical", health <= 30);
		healthPortrait.classList.toggle("has-wounds", hasWounds);
		healthCondition.textContent = gameOver ? "À terre" :
			health <= 30 ? "État critique" : hasWounds || health < 100 ? "Blessé" : "En forme";
		healthPain.hidden = gameOver || !isInPain();
		const bleedingRate = getBleedingRate(wounds);
		healthBleeding.hidden = gameOver || bleedingRate === 0;
		healthBleeding.textContent = "Saignement · −" + bleedingRate + " PV/s";
		healthNoWounds.hidden = hasWounds;
		healthWounds.hidden = !hasWounds;
		for (const item of healthWoundItems) item.hidden = !wounds.has(item.dataset.wound);
		const locations = wounds.get("bite")?.locations;
		biteEntry.textContent = locations
			? "Morsure · " + Array.from(locations, location => biteLocations[location].label).join(", ")
			: "Morsure";
		for (const marker of biteMarkers) {
			marker.classList.toggle("is-visible", locations?.has(marker.dataset.biteLocation) ?? false);
		}
	}

	function updateStatusIcons(gameOver) {
		statusIcons.hunger.hidden = gameOver || playerNeeds.hunger.current > 75;
		statusIcons.thirst.hidden = gameOver || playerNeeds.thirst.current > 75;
		statusIcons.pain.hidden = gameOver || !isInPain();
		statusIcons.bleeding.hidden = gameOver || getBleedingRate(wounds) === 0;
		for (const type of woundTypes) {
			statusIcons[type].hidden = gameOver || !wounds.has(type);
		}
		if (!healthPanel.hidden) updateHealthPanel(gameOver);
	}

	return { updateHealthPanel, updateStatusIcons };
}
