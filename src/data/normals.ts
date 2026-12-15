/**
 * Normal physiological values by species group: heart rate, respiratory rate,
 * body temperature. Compiled for ApexRx from published veterinary references
 * and peer-reviewed studies; the source for every row is recorded in
 * docs/normal-values-sources.md for review.
 *
 * Rules this file keeps:
 *  - Every figure is a published one. Where no resting value was found, the
 *    field is left empty and the screen says "not established" -- nothing is
 *    estimated to fill a gap.
 *  - Each row states its CONTEXT, because an anaesthetised elephant and an
 *    awake one are different numbers, and a domestic-animal figure used as a
 *    guide for a zoo relative must say so.
 *  - Ectotherms carry no fixed body temperature: it follows the environment.
 */

export type NormalContext = 'awake' | 'anaesthetised' | 'handled' | 'domestic guide' | 'mean of a study';

export interface NormalRow {
  species: string;
  heartRate?: string;
  respiratoryRate?: string;
  temperature?: string;
  context: NormalContext;
  note?: string;
}

export interface NormalGroup {
  rows: NormalRow[];
  /** Shown above the rows: what drives variation in this group. */
  caveat?: string;
}

const REPTILE_POTZ =
  'Body temperature follows the environment. Heart and breathing rates rise with temperature, so assess at the species’ preferred optimal temperature zone. A proposed guide at POTZ: heart rate ≈ 33.4 × (body weight in kg)^−0.25.';

export const NORMALS: Record<string, NormalGroup> = {
  rabbits: {
    rows: [{ species: 'Rabbit', heartRate: '180–350', respiratoryRate: '30–60', temperature: '38.5–39.5', context: 'awake' }],
    caveat: 'Stress raises heart and breathing rates sharply; count before handling where possible.',
  },
  'zoo-lagomorphs-rabbits-pikas-and-hares': {
    rows: [{ species: 'Rabbit', heartRate: '180–350', respiratoryRate: '30–60', temperature: '38.5–39.5', context: 'domestic guide' }],
  },
  rodents: {
    rows: [
      { species: 'Guinea pig', heartRate: '200–300', respiratoryRate: '42–104', temperature: '37.2–39.5', context: 'awake' },
      { species: 'Chinchilla', heartRate: '100–150', respiratoryRate: '40–80', temperature: '38–39', context: 'awake' },
      { species: 'Rat', heartRate: '250–400', respiratoryRate: '70–150', temperature: 'about 38', context: 'awake' },
      { species: 'Mouse', heartRate: '450–750', context: 'awake' },
      { species: 'Hamster', heartRate: '300–600', context: 'awake', note: 'Below about 18 °C (65 °F) hamsters, guinea pigs and chinchillas may enter torpor, with heart rate falling below 5 bpm.' },
    ],
  },
  'zoo-rodents': {
    rows: [
      { species: 'Guinea pig', heartRate: '200–300', respiratoryRate: '42–104', temperature: '37.2–39.5', context: 'domestic guide' },
      { species: 'Chinchilla', heartRate: '100–150', respiratoryRate: '40–80', temperature: '38–39', context: 'domestic guide' },
    ],
    caveat: 'Values for pet rodents, as a guide for related zoo species.',
  },
  ferrets: {
    rows: [{ species: 'Ferret', heartRate: '200–400', respiratoryRate: '33–36', temperature: '37.8–39.4', context: 'awake' }],
  },
  hedgehogs: {
    rows: [{ species: 'African pygmy hedgehog', heartRate: '180–280', respiratoryRate: '25–50', temperature: '35.4–37.0', context: 'awake' }],
    caveat: 'Cool housing can trigger torpor, with a marked fall in all three values.',
  },
  'zoo-insectivores-hedgehogs-moles-shrews-tenr': {
    rows: [{ species: 'African pygmy hedgehog', heartRate: '180–280', respiratoryRate: '25–50', temperature: '35.4–37.0', context: 'domestic guide' }],
  },
  'sugar-gliders': {
    rows: [{ species: 'Sugar glider', heartRate: '200–300', respiratoryRate: '16–40', temperature: 'about 36.3', context: 'awake' }],
  },
  'mini-pigs': {
    rows: [{ species: 'Miniature pig', heartRate: '60–120', respiratoryRate: '15–30', temperature: '37.2–38.9', context: 'awake' }],
  },
  birds: {
    rows: [
      { species: 'Birds under 300 g', respiratoryRate: '30–60', temperature: '39–42', context: 'awake' },
      { species: 'Birds 400–1,000 g', respiratoryRate: '15–30', temperature: '39–42', context: 'awake' },
      { species: 'All birds', heartRate: '150–600', context: 'awake', note: 'Heart rate is strongly size-dependent: the smaller the bird, the faster. Passerines run warmest; large ratites sit in the mammal range.' },
    ],
  },
  poultry: {
    rows: [
      { species: 'Chicken', heartRate: '220–360', respiratoryRate: '12–37', temperature: '39.8–43.3', context: 'awake' },
      { species: 'Duck', respiratoryRate: '13–40', temperature: '40.0–41.7', context: 'awake' },
    ],
  },
  reptiles: {
    caveat: REPTILE_POTZ,
    rows: [
      { species: 'Mediterranean tortoises (Testudo)', heartRate: '34–70', respiratoryRate: '11–27', context: 'awake', note: 'At room temperature, about 25 °C.' },
      { species: 'Corn snake', heartRate: '54–68', context: 'awake' },
      { species: 'Black rat snake', heartRate: '58–68', context: 'awake' },
      { species: 'Bearded dragon', temperature: 'POTZ 25–32; bask about 5 °C warmer', context: 'awake' },
      { species: 'Leopard gecko', temperature: 'POTZ 25–30; bask about 5 °C warmer', context: 'awake' },
      { species: 'Green iguana', temperature: 'POTZ 29–33; bask about 5 °C warmer', context: 'awake' },
      { species: 'Water dragon', temperature: 'POTZ 24–30; bask about 5 °C warmer', context: 'awake' },
      { species: 'Ball python', temperature: 'POTZ 25–30; bask about 5 °C warmer', context: 'awake' },
      { species: 'Corn and rat snakes', temperature: 'POTZ 25–30; bask about 5 °C warmer', context: 'awake' },
      { species: 'Boa constrictor', temperature: 'POTZ 28–31; bask about 5 °C warmer', context: 'awake' },
      { species: 'Red-eared slider', temperature: 'POTZ 22–27; bask about 5 °C warmer', context: 'awake' },
    ],
  },
  amphibians: {
    rows: [],
    caveat:
      'No fixed normal values: body temperature follows the environment, and heart rate rises steeply with temperature (exponentially over 15–30 °C in frogs). Record a baseline heart rate by Doppler through a thin plastic container before handling or anaesthesia, and compare the animal with itself.',
  },
  fish: {
    rows: [],
    caveat: 'Heart and gill (opercular) rates vary with species and water temperature; there are no general normal values. Compare with the individual’s own baseline and check water quality first.',
  },
  invertebrates: {
    rows: [],
    caveat: 'No general normal vital signs across invertebrate taxa. Assess activity, posture and response to stimulus against the individual’s baseline.',
  },
  primates: {
    rows: [
      { species: 'Chimpanzee, adult male', heartRate: 'mean 86.5', context: 'awake', note: 'Unrestrained, unanaesthetised.' },
      { species: 'Chimpanzee, adult female', heartRate: 'mean 106.4', context: 'awake' },
      { species: 'Common marmoset', heartRate: 'mean 264 (±74)', context: 'awake', note: 'By telemetry, unrestrained.' },
      { species: 'Rhesus macaque', heartRate: '160–330', context: 'anaesthetised' },
    ],
  },
  wildlife: {
    rows: [],
    caveat: 'Native wildlife spans many groups. Use the closest group in this app: birds, reptiles, rodents, rabbits, canids or small carnivores.',
  },
  'zoo-cervids': {
    rows: [{ species: 'White-tailed deer', heartRate: '59–66', respiratoryRate: '24–29', temperature: 'about 38.5', context: 'awake', note: 'Above 41 °C during capture is an emergency: cool aggressively or reverse the drugs.' }],
  },
  'zoo-small-omnivores-and-carnivores': {
    rows: [
      { species: 'Red panda', respiratoryRate: '32–42', temperature: '37.1–38.3', context: 'awake' },
      { species: 'Raccoon', respiratoryRate: '15–30', context: 'awake' },
    ],
  },
  'zoo-elephants': {
    rows: [
      { species: 'Elephant', heartRate: '25–35', context: 'awake' },
      { species: 'Asian elephant', heartRate: 'means 27–38', context: 'mean of a study', note: 'Varies with season, time of day and age; slower in older animals.' },
      { species: 'African elephant bull', heartRate: '49 (±6)', respiratoryRate: '5 (±1)', context: 'anaesthetised', note: 'Thiafentanil–azaperone immobilisation.' },
    ],
  },
  'zoo-giraffe-and-okapi': {
    rows: [],
    caveat: 'No established resting heart or respiratory rate was found. Giraffe body temperature is labile, varying by at least 3.3 °C, so a single reading needs context.',
  },
  'zoo-bears': {
    rows: [{ species: 'Bears (adult, active season)', heartRate: 'brown bear mean 71 (±14)', respiratoryRate: '15–30', temperature: '36.5–38.5', context: 'awake', note: 'In hibernation heart rate falls to about 10–29 bpm and body temperature to about 33–34 °C.' }],
  },
  'zoo-camelids-alpacas-camels-guanacos-llamas': {
    rows: [
      { species: 'Llama and alpaca, adult', heartRate: '60–80', respiratoryRate: '10–30', temperature: '37.5–38.9', context: 'awake' },
      { species: 'Cria', heartRate: '70–90', context: 'awake' },
    ],
  },
  'zoo-rhinoceroses': {
    rows: [{ species: 'White rhinoceros', heartRate: '32–42', respiratoryRate: '16–23', temperature: '36.6–37.2', context: 'awake', note: 'Standing, unrestrained.' }],
  },
  'zoo-marsupials': {
    rows: [{ species: 'Koala', heartRate: 'about 90 at rest', temperature: '35.7–37.0', context: 'awake', note: 'Body temperature rises with ambient temperature across this range.' }],
  },
  'zoo-bats': {
    rows: [
      { species: 'Egyptian fruit bat', temperature: '35.5–37.7', context: 'awake', note: 'Captive bats vary 34–41.5 °C over the day; far lower in torpor, over 41 °C in flight.' },
      { species: 'Egyptian fruit bat', heartRate: '181–203 (means)', respiratoryRate: '85–112 (means)', context: 'anaesthetised' },
    ],
  },
  'zoo-seals-sea-lions-and-walruses': {
    rows: [{ species: 'Harbour seal', heartRate: 'about 137 at the surface; about 50 submerged', context: 'mean of a study', note: 'During swimming. Heart rate falls sharply on every dive.' }],
    caveat: 'Heart rate is dominated by the dive response; resting values on land differ from those in water.',
  },
  'zoo-hippopotamuses': {
    rows: [
      { species: 'Hippopotamus', heartRate: '90–100', context: 'awake' },
      { species: 'Hippopotamus', heartRate: 'about 34', context: 'anaesthetised', note: 'Similar to diving values of 30–40 bpm.' },
    ],
  },
  'zoo-tapirs': {
    rows: [],
    caveat: 'No published resting values could be confirmed for this app. Compare with the individual’s previous records.',
  },
  'zoo-hyenas': {
    rows: [],
    caveat: 'No published resting values could be confirmed for this app. Compare with the individual’s previous records.',
  },
  'zoo-whales-and-dolphins': {
    rows: [{ species: 'Bottlenose dolphin', heartRate: '40–50 resting at the surface', respiratoryRate: '1.5–4', temperature: 'about 37', context: 'awake', note: 'Heart rate briefly reaches 80–100 bpm straight after a breath.' }],
  },
  'zoo-manatees-and-dugongs': {
    rows: [{ species: 'Florida manatee', heartRate: '32–88', respiratoryRate: '0–17 per 5 minutes', temperature: 'oral 29.5–36.2', context: 'handled', note: 'Awake juveniles and adults during capture and handling.' }],
  },
  'zoo-pangolins': {
    rows: [{ species: 'Temminck’s pangolin', temperature: '34–36', context: 'awake', note: 'Over 24 h when food is plentiful; less tightly held when food is scarce.' }],
  },
  'zoo-aardvarks': {
    rows: [],
    caveat: 'No resting heart or respiratory rate was found. Body temperature follows a daily rhythm of about 2 °C; a narrowing or loss of that rhythm signals energy deficit.',
  },
  'zoo-hyraxes': {
    rows: [],
    caveat: 'Rock hyrax body temperature is labile, varying by about 4 °C in adults and 1.5 °C in juveniles. No resting heart or respiratory rate was found.',
  },
  'zoo-platypus-and-echidnas': {
    rows: [
      { species: 'Short-beaked echidna', temperature: '30–33', context: 'awake', note: 'In hibernation: heart rate 4–7 bpm, 0.3 breaths/min, body temperature as low as 4 °C.' },
      { species: 'Platypus', temperature: 'about 32', context: 'awake' },
    ],
    caveat: 'Monotremes run 1–3 °C cooler than other mammals, with a wider daily swing.',
  },
  'zoo-canids': {
    rows: [{ species: 'Dog', heartRate: '70–120', respiratoryRate: '10–30', temperature: '38.1–39.2', context: 'domestic guide' }],
  },
  'zoo-felids': {
    rows: [
      { species: 'Lion, adult', heartRate: 'mean 70 (±4)', respiratoryRate: '10–22', context: 'awake', note: 'Faster at night.' },
      { species: 'Tiger', heartRate: '56–97', context: 'anaesthetised', note: 'Ketamine–xylazine.' },
    ],
  },
  'zoo-cattle-and-antelope': {
    rows: [{ species: 'Cattle', heartRate: '48–84', respiratoryRate: '18–28', temperature: 'about 38.3', context: 'domestic guide' }],
  },
  'zoo-goats-and-sheep': {
    rows: [
      { species: 'Goat', heartRate: '70–80', respiratoryRate: '12–20', temperature: 'about 39.1', context: 'domestic guide' },
      { species: 'Sheep', heartRate: '70–80', respiratoryRate: '10–30', temperature: 'about 39.1', context: 'domestic guide' },
    ],
  },
  'zoo-equids': {
    rows: [{ species: 'Horse', heartRate: '28–40', respiratoryRate: 'about 12', temperature: 'about 37.8', context: 'domestic guide' }],
  },
  'zoo-suids': {
    rows: [{ species: 'Pig', heartRate: '70–120', respiratoryRate: '8–18', temperature: 'about 39.2', context: 'domestic guide' }],
  },
  'zoo-xenarthra-anteaters-armadillos-and-sloth': {
    rows: [
      { species: 'Giant anteater', heartRate: '43 (±7)', respiratoryRate: '8.5 (±2.8)', temperature: '34.5 (±2.5)', context: 'anaesthetised' },
      { species: 'Nine-banded armadillo', heartRate: 'about 126 (male), 84 (female)', temperature: '33.1–35.3', context: 'awake' },
      { species: 'Sloths', temperature: '32.7–35.5', context: 'awake' },
    ],
    caveat: 'Xenarthrans run cool (28–34 °C) with low metabolic rates. Keep them warm under sedation.',
  },
};

/** Taxa that are topics, not animals: they get no normal-values card. */
export const hasNormals = (taxonId: string) => taxonId in NORMALS;
