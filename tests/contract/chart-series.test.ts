import assert from "node:assert/strict";
import test from "node:test";
import {
	apexSeries,
	axisUnits,
	isEmptyTimeSeries,
	isNetSeriesKey,
	type ApiTimeSeries,
} from "../../frontend/src/lib/mer/chartSeries";

/**
 * MER-008 chart wiring: every module chart API returns the same
 * categories[] + series[] shape; these tests pin how the shared
 * TimeSeriesChartCard renders it (net = line, mixed units = dual
 * axis, all-zero = honest empty state, never invented data).
 */

const payload = (series: ApiTimeSeries["series"]): ApiTimeSeries => ({
	categories: [
		{ key: "2027-01", label: "01/2027", bucketStart: 0 },
		{ key: "2027-02", label: "02/2027", bucketStart: 1 },
	],
	series,
});

test("chart series: net keys render as line, gross keys as bars", () => {
	assert.equal(isNetSeriesKey("net"), true);
	assert.equal(isNetSeriesKey("netCash"), true);
	assert.equal(isNetSeriesKey("cashIn"), false);
	const series = apexSeries(
		payload([
			{ key: "cashIn", unit: "VND", data: [10, 20] },
			{ key: "netCash", unit: "VND", data: [4, 9] },
		]),
		(key) => `label:${key}`,
	);
	assert.deepEqual(
		series.map((s) => [s.name, s.type]),
		[
			["label:cashIn", "bar"],
			["label:netCash", "line"],
		],
	);
});

test("chart series: mixed VND + count payloads get two axes in order", () => {
	assert.deepEqual(
		axisUnits(
			payload([
				{ key: "poValue", unit: "VND", data: [1, 2] },
				{ key: "poCount", unit: "count", data: [3, 4] },
				{ key: "receiptValue", unit: "VND", data: [5, 6] },
			]),
		),
		["VND", "count"],
	);
	assert.deepEqual(
		axisUnits(payload([{ key: "leads", unit: "count", data: [1, 2] }])),
		["count"],
	);
});

test("chart series: all-zero payload is empty, any value is not", () => {
	assert.equal(
		isEmptyTimeSeries(
			payload([
				{ key: "in", unit: "units", data: [0, 0] },
				{ key: "out", unit: "units", data: [0, 0] },
			]),
		),
		true,
	);
	assert.equal(isEmptyTimeSeries(payload([])), true);
	assert.equal(
		isEmptyTimeSeries(
			payload([{ key: "in", unit: "units", data: [0, -3] }]),
		),
		false,
	);
});
