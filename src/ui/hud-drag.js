const dragThreshold = 6;

export function bindHudDrag(button, panel, canAnchor) {
	let drag = null;
	let position = null;
	let offset = { x: 0, y: 0 };
	let suppressClick = false;

	function placePanel() {
		if (!canAnchor()) {
			panel.classList.remove("hud-panel-anchored");
			for (const property of ["left", "top", "bottom", "--hud-panel-space"]) panel.style.removeProperty(property);
			return;
		}
		if (!position || panel.hidden) return;
		const gap = 8;
		const { left, top, bottom, width } = button.getBoundingClientRect();
		const panelWidth = panel.getBoundingClientRect().width;
		const below = window.innerHeight - bottom;
		const openBelow = below >= top;
		const centeredLeft = left + (width - panelWidth) / 2;
		const rightmostLeft = window.innerWidth - panelWidth - gap;
		panel.classList.add("hud-panel-anchored");
		panel.style.left = `${Math.max(gap, Math.min(centeredLeft, rightmostLeft))}px`;
		panel.style.top = openBelow ? `${bottom + gap}px` : "auto";
		panel.style.bottom = openBelow ? "auto" : `${window.innerHeight - top + gap}px`;
		panel.style.setProperty("--hud-panel-space", `${Math.max(0, (openBelow ? below : top) - 2 * gap)}px`);
	}

	function placeButton(left, top) {
		const bounds = button.getBoundingClientRect();
		position = {
			x: Math.max(0, Math.min(left, window.innerWidth - bounds.width)),
			y: Math.max(0, Math.min(top, window.innerHeight - bounds.height)),
		};
		offset = {
			x: position.x - (bounds.left - offset.x),
			y: position.y - (bounds.top - offset.y),
		};
		button.style.translate = `${offset.x}px ${offset.y}px`;
		placePanel();
	}

	button.addEventListener("pointerdown", (event) => {
		if (drag || !event.isPrimary || event.button !== 0) return;
		const bounds = button.getBoundingClientRect();
		suppressClick = false;
		drag = {
			id: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			grabX: event.clientX - bounds.left,
			grabY: event.clientY - bounds.top,
		};
		button.setPointerCapture(event.pointerId);
	});

	button.addEventListener("pointermove", (event) => {
		if (!drag || event.pointerId !== drag.id) return;
		const distance = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY);
		if (!suppressClick && distance < dragThreshold) return;
		suppressClick = true;
		button.classList.add("is-dragging");
		placeButton(event.clientX - drag.grabX, event.clientY - drag.grabY);
	});

	button.addEventListener("lostpointercapture", (event) => {
		if (!drag || event.pointerId !== drag.id) return;
		drag = null;
		button.classList.remove("is-dragging");
	});

	button.addEventListener("click", (event) => {
		if (!suppressClick || event.detail === 0) return;
		event.preventDefault();
		event.stopImmediatePropagation();
	}, { capture: true });

	window.addEventListener("resize", () => {
		if (position) placeButton(position.x, position.y);
	});

	return placePanel;
}
