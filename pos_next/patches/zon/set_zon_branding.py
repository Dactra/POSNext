"""Zon fork: show "Powered by Zon" (https://zon.eg) in the POS footer and receipts."""

import frappe

BRANDING = {"brand_text": "Powered by", "brand_name": "Zon", "brand_url": "https://zon.eg"}


def execute():
	if not frappe.db.exists("DocType", "BrainWise Branding"):
		return
	frappe.reload_doc("pos_next", "doctype", "brainwise_branding")
	for field, value in BRANDING.items():
		frappe.db.set_single_value("BrainWise Branding", field, value)

	# The footer checks the values against this signature, so sign the new ones.
	doc = frappe.get_single("BrainWise Branding")
	doc.generate_signature()
	frappe.db.set_single_value("BrainWise Branding", "encrypted_signature", doc.encrypted_signature)
	frappe.db.set_single_value("BrainWise Branding", "encryption_key", doc.encryption_key)
	frappe.clear_cache(doctype="BrainWise Branding")
