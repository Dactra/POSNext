<template>
	<Dialog v-model="show" :options="{ size: 'sm' }">
		<template #body-title>
			<h3 class="text-lg font-semibold text-gray-900 flex items-center gap-2">
				<svg class="w-5 h-5 text-[#128c4a]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
					<path
						d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7a2.8 2.8 0 0 0 1.8-1.3 2.3 2.3 0 0 0 .2-1.3c-.1-.1-.2-.2-.5-.3Z"
					/>
				</svg>
				{{ mode === "invoice" ? __("Send invoice on WhatsApp") : __("Notify the customer when available") }}
			</h3>
		</template>
		<template #body-content>
			<form class="space-y-3" @submit.prevent="submit">
				<p class="text-sm text-gray-600" dir="auto">
					<template v-if="mode === 'invoice'">{{ __("Invoice {0}", [invoice]) }}</template>
					<template v-else>{{ __("{0} is out of stock. We'll message the customer on WhatsApp as soon as it's back.", [itemName || itemCode]) }}</template>
				</p>
				<div
					v-if="optedOut"
					class="rounded-lg bg-amber-50 text-amber-800 text-sm px-3 py-2"
				>
					{{ __("This customer asked not to get WhatsApp messages.") }}
				</div>
				<label class="block">
					<span class="block text-sm font-medium text-gray-700 mb-1">{{ __("Customer's WhatsApp number") }}</span>
					<input
						ref="phoneInput"
						v-model="phone"
						type="tel"
						inputmode="tel"
						dir="ltr"
						autocomplete="off"
						placeholder="01xxxxxxxxx"
						class="w-full h-11 rounded-lg border border-gray-300 px-3 text-base focus:outline-none focus:ring-2 focus:ring-[#0b63ce] focus:border-transparent"
					/>
				</label>
				<label v-if="mode === 'invoice'" class="block">
					<span class="block text-sm font-medium text-gray-700 mb-1">{{ __("Message") }}</span>
					<textarea
						v-model="message"
						rows="4"
						dir="auto"
						class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0b63ce] focus:border-transparent"
					></textarea>
					<span class="block text-xs text-gray-500 mt-1">{{ __("The invoice PDF is attached.") }}</span>
				</label>
				<p v-if="error" class="text-sm text-red-600" role="alert">{{ error }}</p>
				<div class="flex gap-2 pt-1">
					<button
						type="button"
						class="flex-1 h-11 rounded-lg bg-gray-100 text-gray-800 text-sm font-medium hover:bg-gray-200"
						@click="show = false"
					>
						{{ __("Cancel") }}
					</button>
					<button
						type="submit"
						class="flex-1 h-11 rounded-lg bg-[#128c4a] text-white text-sm font-semibold hover:bg-[#0e7a3f] disabled:opacity-50 inline-flex items-center justify-center gap-2"
						:disabled="busy || loadingDefaults"
					>
						<span v-if="busy" class="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></span>
						{{ mode === "invoice" ? __("Send") : __("Notify me") }}
					</button>
				</div>
			</form>
		</template>
	</Dialog>
</template>

<script setup>
/**
 * One small dialog for both WhatsApp actions in the POS:
 *  - mode "stock": the cashier takes the customer's number for an out-of-stock item
 *    (prime_store.stock_alerts.pos_subscribe; the customer is messaged when stock is back);
 *  - mode "invoice": send the paid invoice's PDF to the customer (prime_store.whatsapp.pos_send_invoice).
 */
import { computed, nextTick, ref, watch } from "vue";
import { Dialog } from "frappe-ui";
import { call } from "@/utils/apiWrapper";
import { useToast } from "@/composables/useToast";
import { errorText } from "@/composables/useWhatsApp";

const props = defineProps({
	modelValue: Boolean,
	mode: { type: String, default: "stock" }, // "stock" | "invoice"
	itemCode: String,
	itemName: String,
	warehouse: String,
	customer: [Object, String],
	invoice: String,
});
const emit = defineEmits(["update:modelValue"]);

const show = computed({
	get: () => props.modelValue,
	set: (v) => emit("update:modelValue", v),
});

const { showSuccess } = useToast();
const phone = ref("");
const message = ref("");
const error = ref("");
const busy = ref(false);
const loadingDefaults = ref(false);
const optedOut = ref(false);
const phoneInput = ref(null);

function customerName() {
	return typeof props.customer === "string" ? props.customer : props.customer?.name;
}

watch(
	() => props.modelValue,
	async (open) => {
		if (!open) return;
		error.value = "";
		optedOut.value = false;
		message.value = "";
		phone.value = (typeof props.customer === "object" && props.customer?.mobile_no) || "";
		if (props.mode === "invoice" && props.invoice) {
			loadingDefaults.value = true;
			try {
				const d = await call("prime_store.whatsapp.pos_invoice_defaults", { invoice: props.invoice });
				phone.value = d?.phone || phone.value;
				message.value = d?.message || "";
				optedOut.value = Boolean(d?.opted_out);
			} catch (e) {
				error.value = errorText(e, __("Couldn't load the invoice."));
			} finally {
				loadingDefaults.value = false;
			}
		}
		await nextTick();
		phoneInput.value?.focus();
	}
);

async function submit() {
	error.value = "";
	if (phone.value.replace(/\D/g, "").length < 10) {
		error.value = __("Enter a valid WhatsApp number.");
		phoneInput.value?.focus();
		return;
	}
	busy.value = true;
	try {
		if (props.mode === "invoice") {
			await call("prime_store.whatsapp.pos_send_invoice", {
				invoice: props.invoice,
				phone: phone.value,
				message: message.value,
			});
			showSuccess(__("Invoice sent on WhatsApp"));
		} else {
			const r = await call("prime_store.stock_alerts.pos_subscribe", {
				item_code: props.itemCode,
				phone: phone.value,
				warehouse: props.warehouse || null,
				customer: customerName() || null,
			});
			const status = r?.status;
			if (status === "in_stock") {
				error.value = __("This item is in stock now in this warehouse.");
				return;
			}
			showSuccess(
				status === "already"
					? __("This number is already waiting for this item.")
					: __("Done. The customer will get a WhatsApp message when it's back.")
			);
		}
		show.value = false;
	} catch (e) {
		error.value = errorText(e, __("WhatsApp message failed."));
	} finally {
		busy.value = false;
	}
}
</script>
