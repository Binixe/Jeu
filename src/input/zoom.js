export function bindZoomControls(canvas, zoomBy) {
	canvas.addEventListener("wheel", (event) => {
		const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
		const distance = Math.max(-160, Math.min(160, event.deltaY * unit));
		zoomBy(Math.exp(-distance * 0.0015));
	}, { passive: true });

	document.querySelector("#zoom-in").addEventListener("click", () => zoomBy(1.2));
	document.querySelector("#zoom-out").addEventListener("click", () => zoomBy(1 / 1.2));
}
