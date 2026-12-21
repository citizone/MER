import type {
	ChannelPublishInput,
	ChannelPublisher,
} from "../domain/product-pim";

/**
 * Deterministic mock channel publisher (PIM-05) — the adapter seam
 * default, in the same spirit as the OCR and notifier mocks of the
 * earlier batches. Two properties the publish flow relies on:
 *
 * - The external id is a pure function of (channel, sku):
 *   `MOCK-<CHANNEL>-<SKU>`. Publishing the same item twice — a
 *   replayed run, a re-send after a fix — therefore resolves to the
 *   same channel product and can never create a second one
 *   (PIM-05.4).
 * - The channel code "broken" simulates an unreachable channel: the
 *   publish throws, the item is recorded as failed with the error,
 *   and the rest of the batch proceeds (PIM-NC03 partial failure).
 *   A real adapter replaces this class at the composition root.
 */
export class MockChannelPublisher implements ChannelPublisher {
	publish(input: ChannelPublishInput): { externalId: string } {
		if (input.channel === "broken") {
			throw new Error(
				`Channel broken is unreachable (mock adapter simulation)`,
			);
		}
		return {
			externalId: `MOCK-${input.channel.toUpperCase()}-${input.sku}`,
		};
	}
}
