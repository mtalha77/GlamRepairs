import "server-only";

/**
 * HANDOVER-38 — the verified air-quality figures, as data.
 *
 * ── Why a module and not a JSON file ─────────────────────────────────────
 * §38 refers to a `dataset.json` that is not in this repository. The
 * figures themselves are in the handover, so they are transcribed here
 * instead — and typed, which a JSON file could not be. Every series
 * carries its unit and its source as required fields, so the §6 checklist
 * items "every chart title and figcaption names its unit and its source"
 * and "no chart mixes AQI with micrograms" are enforced by the compiler
 * rather than remembered by whoever edits next.
 *
 * ── The two mistakes §3 warns about, prevented structurally ──────────────
 * 1. Units. `Unit` is a closed union and a `Series` has exactly one. A
 *    chart renders one series, so there is no shape in this file that can
 *    express a mixed-unit chart. `AQI` and `PM25` are different quantities
 *    — AQI is a nonlinear transform of concentration — and they are never
 *    interchangeable.
 * 2. Part-years. A `Point` can be `partial`, and a partial point forces an
 *    asterisk and a note wherever it renders. There is no way to add a
 *    2026 point that quietly reads as a full year.
 *
 * ⚠️ Re-verify every March, when the next IQAir World Air Quality Report
 * lands. `verifiedOn` below is what that check updates.
 */

export const DATA_VERIFIED_ON = "2026-09-23";

/**
 * US AQI, or micrograms per cubic metre. Never both on one chart.
 *
 * `label` is what appears in the chart subtitle and the axis note. It is
 * spelled out rather than abbreviated because "µg/m³" beside "AQI" is
 * exactly the confusion §3.1 is about.
 */
export type Unit = "aqi" | "pm25";

export const UNIT_LABEL: Record<Unit, string> = {
  aqi: "US AQI",
  pm25: "Micrograms per cubic metre",
};

export type Point = {
  label: string;
  value: number;
  /** A second bar in the same group, e.g. the year's best month. */
  secondary?: { label: string; value: number };
  /** Sub-label under the bar, e.g. which month the value came from. */
  note?: string;
  /**
   * True when the point covers less than the period the others cover.
   * Forces an asterisk on the label and a note under the chart — §3.2.
   */
  partial?: boolean;
};

export type Series = {
  id: string;
  title: string;
  subtitle: string;
  unit: Unit;
  source: string;
  points: Point[];
  /** Explains every asterisk in `points`. Required when any point is partial. */
  partialNote?: string;
  /** Extra sentence under the figure, e.g. a cross-check against the publisher. */
  caption?: string;
  /**
   * The long description read by assistive technology, emitted as the
   * SVG's own <desc>. Should say what the chart shows in numbers — the
   * range, the period — not restate the title. Optional; when absent the
   * title and unit are all a screen reader gets.
   */
  desc?: string;
  /**
   * A reference line, e.g. a WHO guideline. Drawn only when it falls inside
   * the plotted range, and always labelled with its own value, because an
   * unlabelled line invites a reader to guess what it is.
   */
  guideline?: { value: number; label: string };
};

/**
 * US EPA AQI categories.
 *
 * ── Boundaries are the EPA's, not the preview's ──────────────────────────
 * §4a is explicit that the brand palette gives way here, "because
 * inventing our own colours for a standard scale would be misleading". The
 * supplied preview drew its bands at 51 / 102 / 153 / 204 and named the
 * third one "Poor". Those are neither the EPA's boundaries (50 / 100 / 150
 * / 200 / 300) nor its names — 101–150 is "Unhealthy for Sensitive
 * Groups". Using the real boundaries and the real names is the same
 * argument §4a makes: a standard scale is only useful if it is the
 * standard one.
 *
 * The hues are the preview's softened versions rather than the EPA's
 * saturated primaries, which keeps the page readable beside the brand
 * without changing what any band means or where it starts.
 */
export type AqiBand = {
  name: string;
  from: number;
  to: number;
  colour: string;
};

export const AQI_BANDS: AqiBand[] = [
  { name: "Good", from: 0, to: 50, colour: "#4fae6b" },
  { name: "Moderate", from: 50, to: 100, colour: "#a9c74f" },
  { name: "Unhealthy for sensitive groups", from: 100, to: 150, colour: "#e8b23a" },
  { name: "Unhealthy", from: 150, to: 200, colour: "#dd7b3b" },
  { name: "Very unhealthy", from: 200, to: 300, colour: "#c4483f" },
  { name: "Hazardous", from: 300, to: 500, colour: "#7e4a63" },
];

export function bandForAqi(value: number): AqiBand {
  return (
    AQI_BANDS.find((b) => value > b.from && value <= b.to) ?? AQI_BANDS[0]
  );
}

const AQI_IN = "aqi.in monthly and annual analysis, Lahore, retrieved 23 September 2026";

/* ── The series ──────────────────────────────────────────────────────── */

/**
 * §4a's primary chart, and the reason the whole document argues for
 * monthly over yearly: an annual mean of 115 destroys the fact that
 * January is 182 and April is 84. Lahore does not have an air quality
 * problem, it has an air quality season.
 */
const LAHORE_MONTHLY_2026: Series = {
  id: "lahore-monthly-2026",
  title: "Lahore monthly mean, January to September 2026",
  subtitle: "Background bands are the US EPA category thresholds.",
  unit: "aqi",
  source: AQI_IN,
  points: [
    { label: "Jan", value: 182 },
    { label: "Feb", value: 159 },
    { label: "Mar", value: 118 },
    { label: "Apr", value: 84 },
    { label: "May", value: 101 },
    { label: "Jun", value: 100 },
    { label: "Jul", value: 104 },
    { label: "Aug", value: 87 },
    { label: "Sep", value: 91 },
  ],
  caption:
    "October, November and December have not happened yet, and they are always the worst months of the year.",
};

/** §4a chart 2. 2026 is asterisked because it has no smog season yet. */
const LAHORE_SEASON: Series = {
  id: "lahore-season",
  title: "Worst and best month, each year since 2020",
  subtitle: "Worst month in purple, best month in lavender.",
  unit: "aqi",
  source: AQI_IN,
  points: [
    { label: "2020", value: 288, note: "Dec", secondary: { label: "Aug", value: 82 } },
    { label: "2021", value: 262, note: "Feb", secondary: { label: "Jul", value: 108 } },
    { label: "2022", value: 251, note: "Jan", secondary: { label: "Sep", value: 112 } },
    { label: "2023", value: 218, note: "Dec", secondary: { label: "Jul", value: 69 } },
    { label: "2024", value: 202, note: "Jan", secondary: { label: "Jun", value: 57 } },
    { label: "2025", value: 276, note: "Dec", secondary: { label: "Aug", value: 79 } },
    {
      label: "2026",
      value: 182,
      note: "Jan",
      secondary: { label: "Apr", value: 84 },
      partial: true,
    },
  ],
  partialNote:
    "2026 has no October to December yet, so its peak is not comparable with the others. Compare January to January instead: 182 this year against 202 in 2024 and 251 in 2022.",
};

/**
 * §4a chart 3 — the honest way to place a part-year, by holding the month
 * constant. The cross-check in `caption` is the validation §4a asks to be
 * reproduced whenever this method is reused.
 */
const LAHORE_SEPTEMBER: Series = {
  id: "lahore-september",
  title: "September mean, 2023 to 2026",
  subtitle: "Computed by us from published daily values.",
  unit: "aqi",
  source: AQI_IN,
  points: [
    { label: "2023", value: 81.5 },
    { label: "2024", value: 142.8 },
    { label: "2025", value: 88.9 },
    { label: "2026", value: 90.9, partial: true },
  ],
  partialNote:
    "2023 to 2025 are full 30-day months. 2026 covers 1 to 21 September, 21 days.",
  caption:
    "Our September 2026 figure of 90.9 matches the 91 that aqi.in publishes independently, which is the check that the arithmetic is right.",
};

/**
 * §4.4 — the intra-city spread, and the most useful thing on the page:
 * the honest answer to "what is the air like where I live".
 *
 * ⚠️ Micrograms, NOT AQI. This is the one series on this page in a
 * different unit, which is exactly why `unit` is a required field.
 */
const LAHORE_STATIONS: Series = {
  id: "lahore-stations",
  title: "PM2.5 by Lahore monitoring station, one hour",
  subtitle: "All readings taken at 20:00 on 23 September 2026.",
  unit: "pm25",
  source:
    "Punjab Environmental Protection Agency live dashboard, aqi.punjab.gov.pk",
  points: [
    { label: "Safari Park", value: 127.8 },
    { label: "DHA Phase 6", value: 111.7 },
    { label: "Shahdara", value: 111.3 },
    { label: "Kahna Nau", value: 109.0 },
    { label: "Punjab University", value: 93.8 },
    { label: "Multan Road", value: 93.6 },
    { label: "GT Road", value: 90.1 },
    { label: "Egerton Road", value: 86.7 },
    { label: "Barki Road", value: 81.4 },
    { label: "Wagha Border", value: 56.3 },
  ],
  caption:
    "Safari Park read 127.8 and Wagha Border read 56.3 in the same hour: a 2.27-fold difference inside one city. Presented as a range, never averaged into a single number.",
};

/* ── October 2026, from our own hourly readings ─────────────────────── */

/**
 * The blog post comparing Lahore with ten Pakistani cities (23 October
 * 2026). Computed by us from the readings the area pages already collect,
 * so it is a city-wide modelled estimate, not a station reading: lower
 * than the worst monitoring stations, and the same method in every city,
 * which is what makes the cities comparable.
 */
const OWN_READINGS =
  "GlamRepairs hourly readings (WeatherAPI.com air quality), 1 to 23 October 2026, about 620 readings per city";

const PAKISTAN_CITIES_OCTOBER_2026: Series = {
  id: "pakistan-cities-pm25-october-2026",
  title: "Average PM2.5 in 11 Pakistani cities, October 2026",
  subtitle: "Mean of every hourly reading from 1 to 23 October.",
  unit: "pm25",
  source: OWN_READINGS,
  points: [
    { label: "Faisalabad", value: 80.6 },
    { label: "Lahore", value: 66.4 },
    { label: "Gujranwala", value: 64.8 },
    { label: "Sialkot", value: 61.9 },
    { label: "Multan", value: 49.9 },
    { label: "Bahawalpur", value: 41.0 },
    { label: "Peshawar", value: 37.9 },
    { label: "Islamabad", value: 35.9 },
    { label: "Karachi", value: 27.6 },
    { label: "Hyderabad", value: 25.0 },
    { label: "Quetta", value: 20.1 },
  ],
  guideline: { value: 15, label: "WHO 24-hour guideline, 15" },
  desc: "Faisalabad averaged 80.6 micrograms per cubic metre and Lahore 66.4; Quetta was cleanest at 20.1. Every city is above the WHO 24-hour guideline of 15.",
  caption:
    "Faisalabad, not Lahore, had the dirtiest air of the eleven. The four central Punjab cities sit together at the top, between 62 and 81.",
};

const LAHORE_WEEKLY_AUTUMN_2026: Series = {
  id: "lahore-weekly-autumn-2026",
  title: "Lahore, average PM2.5 by week",
  subtitle: "Week of 23 September to week of 19 October 2026.",
  unit: "pm25",
  source: OWN_READINGS.replace("1 to 23 October", "23 September to 23 October"),
  points: [
    { label: "23 Sep", value: 75.9, partial: true },
    { label: "28 Sep", value: 66.7 },
    { label: "5 Oct", value: 58.4 },
    { label: "12 Oct", value: 53.8 },
    { label: "19 Oct", value: 90.0, partial: true },
  ],
  partialNote: "The first week starts on 23 September and the last runs to 23 October, five days each.",
  guideline: { value: 15, label: "WHO 24-hour guideline, 15" },
  caption: "Three weeks of improvement, then a 67 percent jump in the week the smog season began.",
};

const LAHORE_HOURS_OCTOBER_2026: Series = {
  id: "lahore-hours-october-2026",
  title: "Lahore, average PM2.5 by time of day",
  subtitle: "Pakistan time, every reading from 1 to 23 October 2026.",
  unit: "pm25",
  source: OWN_READINGS,
  points: [
    { label: "12am", value: 78.8, note: "to 3am" },
    { label: "3am", value: 79.6, note: "to 6am" },
    { label: "6am", value: 84.9, note: "to 9am" },
    { label: "9am", value: 60.0, note: "to 12pm" },
    { label: "12pm", value: 42.3, note: "to 3pm" },
    { label: "3pm", value: 43.6, note: "to 6pm" },
    { label: "6pm", value: 67.0, note: "to 9pm" },
    { label: "9pm", value: 73.5, note: "to 12am" },
  ],
  caption: "The early morning is twice as dirty as the early afternoon. Cold, still night air holds the smoke near the ground until the sun warms it.",
};

/*
 * Season to date, 1 October to 13 December 2026 (14 December refresh of
 * /blog/lahore-aqi-pakistan-cities-comparison, Handover 79 Priority 1).
 * Same method as the October series: every reading, one fixed point per
 * city, complete days in Pakistan time. Computed from air_quality_readings.
 */
const OWN_READINGS_SEASON =
  "GlamRepairs hourly readings (WeatherAPI.com air quality), 1 October to 13 December 2026, about 1,950 readings per city";

const PAKISTAN_CITIES_SEASON_2026: Series = {
  id: "pakistan-cities-pm25-season-2026",
  title: "Average PM2.5 in 11 Pakistani cities, smog season 2026",
  subtitle: "Mean of every reading from 1 October to 13 December.",
  unit: "pm25",
  source: OWN_READINGS_SEASON,
  points: [
    { label: "Faisalabad", value: 111.3 },
    { label: "Lahore", value: 89.2 },
    { label: "Gujranwala", value: 85.2 },
    { label: "Sialkot", value: 80.2 },
    { label: "Multan", value: 78.6 },
    { label: "Bahawalpur", value: 72.6 },
    { label: "Peshawar", value: 47.7 },
    { label: "Islamabad", value: 43.8 },
    { label: "Karachi", value: 30.5 },
    { label: "Hyderabad", value: 30.3 },
    { label: "Quetta", value: 18.9 },
  ],
  guideline: { value: 15, label: "WHO 24-hour guideline, 15" },
  desc: "From 1 October to 13 December 2026, Faisalabad averaged 111.3 micrograms per cubic metre and Lahore 89.2; Quetta was cleanest at 18.9. Every city is above the WHO 24-hour guideline of 15.",
  caption:
    "Six Punjab cities now sit between 73 and 111. Quetta, Hyderabad and Karachi are the only three under 35.",
};

const LAHORE_WEEKLY_SEASON_2026: Series = {
  id: "lahore-weekly-season-2026",
  title: "Lahore, average PM2.5 by week",
  subtitle: "Week of 28 September to week of 7 December 2026, Monday to Sunday.",
  unit: "pm25",
  source: OWN_READINGS_SEASON.replace("1 October", "28 September"),
  points: [
    { label: "28 Sep", value: 66.7 },
    { label: "5 Oct", value: 58.4 },
    { label: "12 Oct", value: 53.8 },
    { label: "19 Oct", value: 85.8 },
    { label: "26 Oct", value: 73.6 },
    { label: "2 Nov", value: 82.3 },
    { label: "9 Nov", value: 101.6 },
    { label: "16 Nov", value: 82.2 },
    { label: "23 Nov", value: 135.5 },
    { label: "30 Nov", value: 166.1 },
    { label: "7 Dec", value: 68.6 },
  ],
  guideline: { value: 15, label: "WHO 24-hour guideline, 15" },
  desc: "Lahore's weekly average PM2.5 ran from 53.8 in mid October to a peak of 166.1 in the week of 30 November, then fell to 68.6 in the week of 7 December.",
  caption: "Not a straight line: a jump in the week of 19 October, an uneven climb through November, the worst week from 30 November to 6 December, then a sharp fall.",
};

const LAHORE_HOURS_WINTER_2026: Series = {
  id: "lahore-hours-winter-2026",
  title: "Lahore, average PM2.5 by time of day",
  subtitle: "Pakistan time, every reading from 1 November to 13 December 2026.",
  unit: "pm25",
  source: OWN_READINGS_SEASON.replace("1 October", "1 November"),
  points: [
    { label: "12am", value: 118.4, note: "to 3am" },
    { label: "3am", value: 115.6, note: "to 6am" },
    { label: "6am", value: 134.8, note: "to 9am" },
    { label: "9am", value: 105.6, note: "to 12pm" },
    { label: "12pm", value: 66.3, note: "to 3pm" },
    { label: "3pm", value: 67.9, note: "to 6pm" },
    { label: "6pm", value: 108.4, note: "to 9pm" },
    { label: "9pm", value: 125.2, note: "to 12am" },
  ],
  caption: "Early morning is still twice as dirty as early afternoon, and in winter the evening climbs back almost as high.",
};

export const SERIES: Record<string, Series> = {
  [LAHORE_MONTHLY_2026.id]: LAHORE_MONTHLY_2026,
  [LAHORE_SEASON.id]: LAHORE_SEASON,
  [LAHORE_SEPTEMBER.id]: LAHORE_SEPTEMBER,
  [LAHORE_STATIONS.id]: LAHORE_STATIONS,
  [PAKISTAN_CITIES_OCTOBER_2026.id]: PAKISTAN_CITIES_OCTOBER_2026,
  [LAHORE_WEEKLY_AUTUMN_2026.id]: LAHORE_WEEKLY_AUTUMN_2026,
  [LAHORE_HOURS_OCTOBER_2026.id]: LAHORE_HOURS_OCTOBER_2026,
  [PAKISTAN_CITIES_SEASON_2026.id]: PAKISTAN_CITIES_SEASON_2026,
  [LAHORE_WEEKLY_SEASON_2026.id]: LAHORE_WEEKLY_SEASON_2026,
  [LAHORE_HOURS_WINTER_2026.id]: LAHORE_HOURS_WINTER_2026,
};

export function getSeries(id: string): Series | undefined {
  return SERIES[id];
}
