export const equipmentSlots = { hand: "Main principale", outfit: "Tenue", backpack: "Sac à dos" };

export function createInventory(baseCapacity = 6000) {
	const items = [];
	const equipment = Object.fromEntries(Object.keys(equipmentSlots).map(slot => [slot, null]));

	function getCapacity() {
		return baseCapacity + (equipment.backpack?.extraCapacity ?? 0);
	}

	function getWeight() {
		return items.reduce((total, item) => total + item.weight, 0);
	}

	function canAdd(item) {
		return !items.includes(item) && getWeight() + item.weight <= getCapacity();
	}

	function add(item) {
		if (!canAdd(item)) return false;
		items.push(item);
		return true;
	}

	function unequip(slot) {
		equipment[slot] = null;
	}

	function remove(item) {
		const index = items.indexOf(item);
		if (index < 0) return false;
		if (item.slot && equipment[item.slot] === item) unequip(item.slot);
		items.splice(index, 1);
		return true;
	}

	function equip(item) {
		if (!Object.hasOwn(equipment, item.slot) || !items.includes(item)) return false;
		equipment[item.slot] = item;
		return true;
	}

	function getStoredItems() {
		return items.filter(item => !item.slot || equipment[item.slot] !== item);
	}

	return { get capacity() { return getCapacity(); }, equipment, getWeight, canAdd, add, remove, equip, unequip, getStoredItems };
}

export function createGroundItems() {
	const items = new Set();

	function drop(item, room, position) {
		items.add({ item, room, position: position.clone() });
	}

	function nearby(room, position) {
		return [...items].filter(entry => entry.room === room &&
			Math.hypot(entry.position.x - position.x, entry.position.z - position.z) <= 1.6);
	}

	function take(entry, inventory) {
		if (!items.has(entry) || !inventory.add(entry.item)) return false;
		items.delete(entry);
		return true;
	}

	return { drop, nearby, take };
}
