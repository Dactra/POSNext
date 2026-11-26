/** Camera scanning is offered on touch devices (phones, tablets) that can open a camera. */
export function canScanWithCamera() {
	if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) return false;
	return Boolean(window.matchMedia?.("(pointer: coarse)").matches);
}
