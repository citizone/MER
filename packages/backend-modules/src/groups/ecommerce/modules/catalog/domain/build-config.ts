import type { BuildCompatibilityRule, BuildSpec } from "./product"

/**
 * GAP-16 build evaluation (pure domain logic): given a build spec
 * and the customer's component selection, resolve every component,
 * check the data-driven compatibility rules and price the build.
 * The caller (ManageProducts / POS) resolves SKUs to priced
 * components through the catalog repository; this module never
 * touches storage, so the same rules drive the catalog quote
 * endpoint and the POS build-order flow identically.
 */

/** A resolved component: the catalog facts the rules and pricing need. */
export interface BuildComponent {
	sku: string
	/** Integer VND (variant price). */
	price: number
	/** Merged product + variant attributes (variant wins). */
	attributes: Record<string, string>
	/** Per-component warranty in months (GAP-09/GAP-16), when defined. */
	warrantyMonths?: number
}

/** One slot choice: the slot key and the component SKU picked for it. */
export interface BuildSelection {
	slotKey: string
	sku: string
}

export interface BuildViolation {
	/** Rule id from the spec, or a structural code (SLOT_* / COMPONENT_*). */
	ruleId: string
	kind: string
	message: string
	slotKey?: string
}

export interface BuildEvaluation {
	valid: boolean
	violations: BuildViolation[]
	/** Resolved components by slot key (only fully resolved slots). */
	components: Record<string, BuildComponent>
	/** Sum of component prices (integer VND). */
	componentsTotal: number
	assemblyFee: number
	/** componentsTotal + assemblyFee (integer VND). */
	totalPrice: number
}

function numericAttribute(
	component: BuildComponent,
	attribute: string,
): number | undefined {
	const raw = component.attributes[attribute]
	if (raw === undefined) return undefined
	const value = Number(raw)
	return Number.isFinite(value) ? value : undefined
}

function evaluateRule(
	rule: BuildCompatibilityRule,
	components: Record<string, BuildComponent>,
): BuildViolation | undefined {
	if (rule.kind === "attribute-match") {
		const a = components[rule.slotA]
		const b = components[rule.slotB]
		if (!a || !b) return undefined
		const valueA = a.attributes[rule.attribute]
		const valueB = b.attributes[rule.attribute]
		if (valueA === undefined || valueB === undefined || valueA !== valueB) {
			return {
				ruleId: rule.id,
				kind: rule.kind,
				message:
					`Compatibility rule ${rule.id}: ${rule.slotA}.${rule.attribute} ` +
					`(${valueA ?? "missing"}) must equal ${rule.slotB}.${rule.attribute} ` +
					`(${valueB ?? "missing"})`,
				slotKey: rule.slotB,
			}
		}
		return undefined
	}
	if (rule.kind === "attribute-includes") {
		const a = components[rule.slotA]
		const b = components[rule.slotB]
		if (!a || !b) return undefined
		const list = (a.attributes[rule.attribute] ?? "")
			.split(",")
			.map((entry) => entry.trim())
			.filter((entry) => entry.length > 0)
		const valueB = b.attributes[rule.attribute]
		if (valueB === undefined || !list.includes(valueB)) {
			return {
				ruleId: rule.id,
				kind: rule.kind,
				message:
					`Compatibility rule ${rule.id}: ${rule.slotA}.${rule.attribute} ` +
					`([${list.join(", ")}]) must include ${rule.slotB}.${rule.attribute} ` +
					`(${valueB ?? "missing"})`,
				slotKey: rule.slotB,
			}
		}
		return undefined
	}
	// power-budget
	const psu = components[rule.psuSlot]
	if (!psu) return undefined
	const capacity = numericAttribute(psu, rule.capacityAttribute)
	if (capacity === undefined) {
		return {
			ruleId: rule.id,
			kind: rule.kind,
			message:
				`Compatibility rule ${rule.id}: PSU component ${psu.sku} carries no ` +
				`${rule.capacityAttribute} attribute`,
			slotKey: rule.psuSlot,
		}
	}
	let draw = 0
	for (const component of Object.values(components)) {
		if (component.sku === psu.sku) continue
		draw += numericAttribute(component, rule.drawAttribute) ?? 0
	}
	if (draw > capacity - rule.reserveWatts) {
		return {
			ruleId: rule.id,
			kind: rule.kind,
			message:
				`Compatibility rule ${rule.id}: total draw ${draw}W exceeds the ` +
				`PSU budget ${capacity}W - ${rule.reserveWatts}W reserve`,
			slotKey: rule.psuSlot,
		}
	}
	return undefined
}

/**
 * Evaluates a selection against a build spec. `resolve` maps a SKU
 * to its priced component (undefined when the SKU is unknown or
 * unpriced). Structural problems (unknown slot, SKU not allowed in
 * the slot, missing required slot, unresolvable component) are
 * violations too, reported alongside rule violations.
 */
export function evaluateBuild(
	spec: BuildSpec,
	selections: BuildSelection[],
	resolve: (sku: string) => BuildComponent | undefined,
): BuildEvaluation {
	const violations: BuildViolation[] = []
	const components: Record<string, BuildComponent> = {}
	const slotsByKey = new Map(spec.slots.map((slot) => [slot.key, slot]))
	const seen = new Set<string>()
	for (const selection of selections) {
		const slot = slotsByKey.get(selection.slotKey)
		if (!slot) {
			violations.push({
				ruleId: "SLOT_UNKNOWN",
				kind: "structure",
				message: `Unknown build slot: ${selection.slotKey}`,
				slotKey: selection.slotKey,
			})
			continue
		}
		if (seen.has(selection.slotKey)) {
			violations.push({
				ruleId: "SLOT_DUPLICATED",
				kind: "structure",
				message: `Slot ${selection.slotKey} was selected twice`,
				slotKey: selection.slotKey,
			})
			continue
		}
		seen.add(selection.slotKey)
		if (!slot.componentSkus.includes(selection.sku)) {
			violations.push({
				ruleId: "COMPONENT_NOT_ALLOWED",
				kind: "structure",
				message:
					`SKU ${selection.sku} is not an allowed component for slot ` +
					`${selection.slotKey}`,
				slotKey: selection.slotKey,
			})
			continue
		}
		const component = resolve(selection.sku)
		if (!component) {
			violations.push({
				ruleId: "COMPONENT_NOT_PRICED",
				kind: "structure",
				message:
					`SKU ${selection.sku} does not resolve to a priced catalog ` +
					`component`,
				slotKey: selection.slotKey,
			})
			continue
		}
		components[selection.slotKey] = component
	}
	for (const slot of spec.slots) {
		if (slot.required && !components[slot.key]) {
			violations.push({
				ruleId: "SLOT_REQUIRED",
				kind: "structure",
				message: `Required slot ${slot.key} has no component selected`,
				slotKey: slot.key,
			})
		}
	}
	if (violations.length === 0) {
		for (const rule of spec.rules) {
			const violation = evaluateRule(rule, components)
			if (violation) violations.push(violation)
		}
	}
	const componentsTotal = Object.values(components).reduce(
		(sum, component) => sum + component.price,
		0,
	)
	return {
		valid: violations.length === 0,
		violations,
		components,
		componentsTotal,
		assemblyFee: spec.assemblyFee,
		totalPrice: componentsTotal + spec.assemblyFee,
	}
}
