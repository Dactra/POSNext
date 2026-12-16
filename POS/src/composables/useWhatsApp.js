/**
 * WhatsApp buttons in the POS (Zon): "Notify me" for out-of-stock items and "Send on WhatsApp" after
 * payment. The server side lives in the prime_store app; when it isn't installed or WhatsApp is off,
 * pos_features fails or says no and the buttons stay hidden.
 */
import { ref } from "vue";
import { call } from "@/utils/apiWrapper";

const features = ref({ stock_alerts: 0, send_invoice: 0 });
let loading = null;

function load() {
	if (!loading) {
		loading = call("prime_store.stock_alerts.pos_features")
			.then((r) => {
				features.value = { stock_alerts: r?.stock_alerts ? 1 : 0, send_invoice: r?.send_invoice ? 1 : 0 };
			})
			.catch(() => {
				// Not available (no prime_store, offline): keep the buttons hidden, try again next time.
				loading = null;
			});
	}
	return loading;
}

/** The message of a frappe.throw, for a toast. */
export function errorText(error, fallback) {
	const raw = error?.messages?.[0] || error?.message || "";
	return String(raw).replace(/<[^>]+>/g, "").trim() || fallback;
}

export function useWhatsApp() {
	load();
	return { features, refresh: () => { loading = null; return load(); } };
}
