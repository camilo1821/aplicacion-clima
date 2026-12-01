import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createLocalClock,
  formatLocalTime,
  queryWeatherWithLocalClock,
} from "../assets/css/src/utils/localClock.js";

const fixedInstant = new Date("2026-11-30T00:00:00.000Z");

function createClockElement() {
  return {
    textContent: "",
    dateTime: "",
    removeAttribute(name) {
      if (name === "datetime") this.dateTime = "";
    },
  };
}

test("formats a fixed instant in the requested IANA timezone", () => {
  assert.equal(formatLocalTime(fixedInstant, "Asia/Tokyo"), "09:00");
  assert.equal(formatLocalTime(fixedInstant, "America/New_York"), "19:00");
});

test("rejects a missing or invalid timezone instead of using device time", () => {
  for (const timezone of [undefined, null, "", "Not/A_Timezone"]) {
    assert.throws(
      () => formatLocalTime(fixedInstant, timezone),
      { name: "RangeError" },
    );
  }
});

test("shows a neutral placeholder until a city timezone is selected", () => {
  const element = createClockElement();
  const clock = createLocalClock(element, () => fixedInstant);

  clock.update();

  assert.equal(element.textContent, "--:--");
  assert.equal(element.dateTime, "");
});

test("successful lookup passes its timezone to the clock updater", async () => {
  const element = createClockElement();
  const clock = createLocalClock(element, () => fixedInstant);
  const queriedCities = [];
  const weather = await queryWeatherWithLocalClock(
    "Tokyo",
    async (city) => {
      queriedCities.push(city);
      return { city, timezone: "Asia/Tokyo" };
    },
    clock,
  );

  assert.deepEqual(queriedCities, ["Tokyo"]);
  assert.equal(weather.city, "Tokyo");
  assert.equal(element.textContent, "09:00");
});

test("failed or invalid lookups preserve the previously selected timezone", async () => {
  const element = createClockElement();
  const clock = createLocalClock(element, () => fixedInstant);
  await queryWeatherWithLocalClock(
    "New York",
    async () => ({ timezone: "America/New_York" }),
    clock,
  );
  assert.equal(element.textContent, "19:00");
  await queryWeatherWithLocalClock(
    "Tokyo",
    async () => ({ timezone: "Asia/Tokyo" }),
    clock,
  );
  assert.equal(element.textContent, "09:00");

  await assert.rejects(
    queryWeatherWithLocalClock(
      "Unavailable",
      async () => {
        throw new Error("lookup failed");
      },
      clock,
    ),
    /lookup failed/,
  );
  await assert.rejects(
    queryWeatherWithLocalClock(
      "Unknown zone",
      async () => ({ timezone: "Not/A_Timezone" }),
      clock,
    ),
    { name: "RangeError" },
  );
  await assert.rejects(
    queryWeatherWithLocalClock(
      "Missing zone",
      async () => ({}),
      clock,
    ),
    { name: "RangeError" },
  );

  clock.update();
  assert.equal(element.textContent, "09:00");
});

test("repeated updates continue using the selected city's timezone", () => {
  const element = createClockElement();
  const instants = [
    new Date("2026-11-30T00:00:00.000Z"),
    new Date("2026-11-30T01:00:00.000Z"),
  ];
  const clock = createLocalClock(element, () => instants.shift());

  clock.setTimezone("Asia/Tokyo");
  assert.equal(element.textContent, "09:00");

  clock.update();
  assert.equal(element.textContent, "10:00");
});
