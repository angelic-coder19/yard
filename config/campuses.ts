// The ONLY place school names live (DESIGN.md §12). Components read the campus from here.
export type Campus = {
  id: string; // also the URL/DB slug
  name: string;
  shortName: string;
  city: string;
  timeZone: string;
  calendarLabel: string; // e.g. shown as "From the UAPB academic calendar"
  emailDomains: string[];
  logo?: string; // small square campus logo for the school chip, served from public/ (optional) // RSVP emails must end in "@" + one of these (exact match, no subdomains)
};

export const CAMPUSES: Campus[] = [
  {
    id: "uapb",
    name: "University of Arkansas at Pine Bluff",
    shortName: "UAPB",
    city: "Pine Bluff, AR",
    timeZone: "America/Chicago",
    calendarLabel: "UAPB academic calendar",
    emailDomains: ["uapb.edu"],
    logo: "/campuses/uapb.png",
  },
];

export function getCampus(id = process.env.DEFAULT_CAMPUS ?? "uapb"): Campus {
  return CAMPUSES.find((c) => c.id === id) ?? CAMPUSES[0];
}
