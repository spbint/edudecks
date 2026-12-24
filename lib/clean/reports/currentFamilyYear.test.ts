import { expect, it } from "vitest";
import { currentFamilyYear } from "./currentFamilyYear";
const year = { startsOn:"2026-12-21", endsOn:"2027-03-14", timeZone:"Australia/Hobart" };

it("keeps the full year across the summer term boundary", () => {
  for (const time of ["2026-12-20T13:00Z","2026-12-24T12:00Z","2027-01-11T03:00Z","2027-03-14T12:59Z"]) {
    expect(currentFamilyYear([year],new Date(time))).toEqual(year);
  }
});
it("does not guess outside the family dates or with ambiguous data", () => {
  for (const time of ["2026-12-20T12:59Z","2027-03-14T13:00Z"]) {
    expect(currentFamilyYear([year],new Date(time))).toBeNull();
  }
  const today = new Date("2026-12-24T03:00Z");
  expect(currentFamilyYear([year,year],today)).toBeNull();
  expect(currentFamilyYear([{...year,timeZone:"Invalid"}],today)).toBeNull();
  expect(currentFamilyYear([],today)).toBeNull();
});
