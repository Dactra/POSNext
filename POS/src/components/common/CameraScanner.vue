<template>
	<div v-if="open" class="relative rounded-lg overflow-hidden bg-black" :class="compact ? 'h-40' : 'h-56'">
		<video ref="videoRef" class="w-full h-full object-cover" muted playsinline autoplay></video>
		<!-- Aim box -->
		<div class="pointer-events-none absolute inset-x-6 top-1/2 -translate-y-1/2 h-1/2 border-2 border-white/80 rounded-md"></div>
		<div
			v-if="message"
			class="absolute inset-x-2 bottom-2 px-2 py-1 rounded bg-black/70 text-white text-xs text-center"
		>
			{{ message }}
		</div>
		<button
			type="button"
			class="absolute top-2 end-2 flex items-center justify-center w-9 h-9 rounded-full bg-black/60 text-white"
			:title="__('Close camera')"
			:aria-label="__('Close camera')"
			@click="close"
		>
			<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
				<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
			</svg>
		</button>
	</div>
</template>

<script setup>
/**
 * Inline camera barcode/QR scanner (rendered in place, so it works inside dialogs).
 * Emits `scanned(code)` for each read; closes after the first one unless `continuous`.
 * The decoder is loaded on first use, so it costs nothing until the camera is opened.
 */
import { nextTick, onBeforeUnmount, ref, watch } from "vue";

const props = defineProps({
	open: { type: Boolean, default: false },
	continuous: { type: Boolean, default: false },
	compact: { type: Boolean, default: false },
});
const emit = defineEmits(["update:open", "scanned"]);

const videoRef = ref(null);
const message = ref("");
let controls = null;
let lastCode = "";
let lastAt = 0;

function beep() {
	try {
		navigator.vibrate?.(60);
		const ctx = new (window.AudioContext || window.webkitAudioContext)();
		const osc = ctx.createOscillator();
		osc.frequency.value = 1200;
		osc.connect(ctx.destination);
		osc.start();
		osc.stop(ctx.currentTime + 0.08);
		osc.onended = () => ctx.close();
	} catch {
		// Feedback is optional
	}
}

async function start() {
	// Coming back from a pause: the last code may still be in view, don't re-read it
	lastAt = Date.now();
	message.value = __("Starting camera...");
	await nextTick();
	if (!videoRef.value) return;
	if (!navigator.mediaDevices?.getUserMedia) {
		message.value = __("Camera is not available in this browser");
		return;
	}
	try {
		const { BrowserMultiFormatReader } = await import("@zxing/browser");
		if (!props.open) return;
		const reader = new BrowserMultiFormatReader(undefined, {
			delayBetweenScanAttempts: 100,
			delayBetweenScanSuccess: 600,
		});
		controls = await reader.decodeFromConstraints(
			{ audio: false, video: { facingMode: { ideal: "environment" } } },
			videoRef.value,
			(result) => {
				if (!result) return;
				const code = result.getText().trim();
				const now = Date.now();
				// A code held in view is read once; take it away for a second to read it again
				if (!code) return;
				if (code === lastCode && now - lastAt < 1000) {
					lastAt = now;
					return;
				}
				lastCode = code;
				lastAt = now;
				beep();
				emit("scanned", code);
				if (props.continuous) {
					message.value = code;
				} else {
					close();
				}
			}
		);
		if (!props.open) {
			stop();
			return;
		}
		message.value = __("Point the camera at the barcode");
	} catch (error) {
		console.error("Camera scanner error:", error);
		message.value =
			error?.name === "NotAllowedError"
				? __("Camera permission was denied. Allow it in the browser settings.")
				: __("Could not start the camera");
	}
}

function stop() {
	try {
		controls?.stop();
	} catch {
		// Already stopped
	}
	controls = null;
}

function close() {
	stop();
	lastCode = "";
	emit("update:open", false);
}

watch(
	() => props.open,
	(isOpen) => (isOpen ? start() : stop()),
	{ immediate: true }
);

onBeforeUnmount(stop);
</script>
