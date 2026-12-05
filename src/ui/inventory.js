import { equipmentSlots } from "../gameplay/inventory.js";

const weightFormat = new Intl.NumberFormat("fr", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const actionLabels = { medical: "Soigner", hunger: "Manger", thirst: "Boire" };

function formatWeight(grams) {
	return weightFormat.format(grams / 1000) + " kg";
}

function describeEquipment(item) {
	if (item?.kind === "weapon") {
		return item.pellets
			? `${item.damage} dégâts par plomb · ${item.pellets} plombs`
			: `${item.damage} dégâts`;
	}
	if (item?.slot === "backpack") return "Capacité · +" + formatWeight(item.extraCapacity);
	if (item?.slot !== "outfit") return "";
	if (!item.protection) return "Tenue de style";
	const percent = rate => Math.round(rate * 100) + " %";
	const { bite, laceration, scratch } = item.protection;
	return `Protection · Morsure ${percent(bite)} · Lacération ${percent(laceration)} · Égratignure ${percent(scratch)}`;
}

function createAction(label, callback, enabled) {
	const button = document.createElement("button");
	button.type = "button";
	button.className = "inventory-action";
	button.textContent = label;
	button.disabled = !enabled();
	button.addEventListener("click", () => {
		if (enabled()) callback();
	});
	return button;
}

function createRow(label, weight, actions, item) {
	const row = document.createElement("li");
	const name = document.createElement("span");
	name.className = "inventory-item-name";
	name.textContent = label;
	const detail = document.createElement("span");
	detail.className = "inventory-item-weight";
	detail.textContent = weight;
	const controls = document.createElement("div");
	controls.className = "inventory-item-actions";
	controls.append(...actions);
	row.append(name, detail, controls);
	const equipmentDescription = describeEquipment(item);
	if (equipmentDescription) {
		const description = document.createElement("small");
		description.className = "inventory-equipment-detail";
		description.textContent = equipmentDescription;
		row.append(description);
	}
	return row;
}

export function createInventoryView(inventory, { isAlive, canUse, use, equip, unequip, drop, take }) {
	const panel = document.querySelector("#inventory-panel");
	const weight = document.querySelector("#inventory-weight");
	const meter = document.querySelector("#inventory-meter");
	const stored = document.querySelector("#inventory-items");
	const empty = document.querySelector("#inventory-empty");
	const equipped = document.querySelector("#inventory-equipment");
	const ground = document.querySelector("#inventory-ground");
	const groundItems = document.querySelector("#inventory-ground-items");

	let nearby = [];
	let itemButtons = [];

	function render() {
		const load = inventory.getWeight();
		const overloaded = load > inventory.capacity;
		weight.textContent = formatWeight(load) + " / " + formatWeight(inventory.capacity) + (overloaded ? " · Surcharge" : "");
		meter.max = inventory.capacity;
		meter.value = load;

		equipped.replaceChildren();
		for (const [slot, label] of Object.entries(equipmentSlots)) {
			const item = inventory.equipment[slot];
			const actions = item ? [createAction("Déséquiper", () => unequip(slot), isAlive)] : [];
			equipped.append(createRow(label + " · " + (item?.name ?? "Vide"), item ? formatWeight(item.weight) : "", actions, item));
		}

		const stacks = new Map();
		for (const item of inventory.getStoredItems()) {
			const stack = stacks.get(item.name);
			if (stack) stack.count++;
			else stacks.set(item.name, { item, count: 1 });
		}
		stored.replaceChildren();
		empty.hidden = stacks.size > 0;
		itemButtons = [];
		for (const [name, { item, count }] of stacks) {
			const actions = [];
			const action = actionLabels[item.kind];
			if (action) {
				const enabled = () => canUse(item);
				const button = createAction(action, () => use(item), enabled);
				itemButtons.push({ button, enabled });
				actions.push(button);
			}
			if (item.slot) actions.push(createAction("Équiper", () => equip(item), isAlive));
			actions.push(createAction("Déposer", () => drop(item), isAlive));
			stored.append(createRow(count > 1 ? name + " ×" + count : name, formatWeight(item.weight * count), actions, item));
		}

		renderGround();
	}

	function renderGround() {
		ground.hidden = nearby.length === 0;
		groundItems.replaceChildren();
		for (const entry of nearby) {
			const { item } = entry;
			const pickUp = createAction("Ramasser", () => take(entry), () => isAlive() && inventory.canAdd(item));
			groundItems.append(createRow(item.name, formatWeight(item.weight), [pickUp], item));
		}
	}

	function updateNearby(entries) {
		if (entries.length === nearby.length && entries.every((entry, index) => entry === nearby[index])) return;
		nearby = entries;
		if (!panel.hidden) renderGround();
	}

	function updateActions() {
		for (const { button, enabled } of itemButtons) button.disabled = !enabled();
	}

	return { render, updateNearby, updateActions };
}
