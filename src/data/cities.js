// Authentic 6-city municipal recycling & contamination rules database
// Designed so switching cities visibly changes real-world bin verdicts at 60fps

export const CITIES = {
  sf: {
    id: 'sf',
    name: 'San Francisco, CA',
    shortName: 'San Francisco',
    authority: 'Recology SF · Fantastic 3',
    hasCurbsideCompost: true,
    acceptsBlackPlastic: false,
    acceptsPaperCoffeeCups: false,
    acceptsCleanFoil: true,
    acceptsPlasticFilmCurbside: false,
    acceptsGreasyCardboardInCompost: true,
    acceptsRigidPP5: true,
    petRequiresCapLabelRemoval: false,
    citationBase: 'Recology SF 2026 Residential Sorting Guide',
  },
  nyc: {
    id: 'nyc',
    name: 'New York City, NY',
    shortName: 'New York City',
    authority: 'DSNY · Dual-Stream + Curbside Compost',
    hasCurbsideCompost: true,
    acceptsBlackPlastic: true,
    acceptsPaperCoffeeCups: false,
    acceptsCleanFoil: true,
    acceptsPlasticFilmCurbside: false,
    acceptsGreasyCardboardInCompost: true,
    acceptsRigidPP5: true,
    petRequiresCapLabelRemoval: false,
    citationBase: 'DSNY Metal, Glass, Plastic & Organics Rules',
  },
  austin: {
    id: 'austin',
    name: 'Austin, TX',
    shortName: 'Austin',
    authority: 'Austin Resource Recovery',
    hasCurbsideCompost: true,
    acceptsBlackPlastic: false,
    acceptsPaperCoffeeCups: false,
    acceptsCleanFoil: true,
    acceptsPlasticFilmCurbside: false,
    acceptsGreasyCardboardInCompost: true,
    acceptsRigidPP5: true,
    petRequiresCapLabelRemoval: false,
    citationBase: 'Austin Zero Waste Single-Stream Guidelines',
  },
  seattle: {
    id: 'seattle',
    name: 'Seattle, WA',
    shortName: 'Seattle',
    authority: 'Seattle Public Utilities (SPU)',
    hasCurbsideCompost: true,
    acceptsBlackPlastic: false,
    acceptsPaperCoffeeCups: true, // Real Seattle distinction: poly-coated cups accepted!
    acceptsCleanFoil: true,
    acceptsPlasticFilmCurbside: false,
    acceptsGreasyCardboardInCompost: true,
    acceptsRigidPP5: true,
    petRequiresCapLabelRemoval: false,
    citationBase: 'SPU Where Does It Go? Municipal Spec',
  },
  london: {
    id: 'london',
    name: 'London, UK',
    shortName: 'London',
    authority: 'London Recycles · Mixed Dry',
    hasCurbsideCompost: false, // Bulky cardboard not accepted in kitchen food caddies
    acceptsBlackPlastic: false,
    acceptsPaperCoffeeCups: false,
    acceptsCleanFoil: true,
    acceptsPlasticFilmCurbside: false,
    acceptsGreasyCardboardInCompost: false,
    acceptsRigidPP5: true,
    petRequiresCapLabelRemoval: false,
    citationBase: 'London Recycles / WRAP Optical Sorter Standard',
  },
  tokyo: {
    id: 'tokyo',
    name: 'Tokyo (23 Wards), JP',
    shortName: 'Tokyo',
    authority: 'Tokyo 23-Ward Resource Separation',
    hasCurbsideCompost: false,
    acceptsBlackPlastic: true, // Separated into Plastic Resource stream (プラ)
    acceptsPaperCoffeeCups: false,
    acceptsCleanFoil: false, // Foil goes to Non-Burnable / Burnable depending on ward
    acceptsPlasticFilmCurbside: true, // Clean プラ packaging accepted in Plastic Resources
    acceptsGreasyCardboardInCompost: false,
    acceptsRigidPP5: true,
    petRequiresCapLabelRemoval: true, // Distinct Japanese PET rule!
    citationBase: 'Tokyo 23-Ward PET & プラ Separation Protocol',
  },
};

export const CITY_LIST = Object.values(CITIES);
