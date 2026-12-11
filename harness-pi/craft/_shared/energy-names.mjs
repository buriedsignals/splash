// The power sources a data file names in English, as a page in another language names them.
// sealed6-pl-mix-change (Qwen3.5-9B, read 2026-12-11) printed "Hidro" and "Inne fossylne" on a Polish video: neither is
// a Polish word. Country names already follow the page's language (country-names.mjs); these follow the same way.

/** Per source: the spellings that are no word of the page (data.json's English, and the slips read on delivered pages). */
const HEARD = {
  coal: ["coal"],
  oil: ["oil"],
  nuclear: ["nuclear"],
  hydro: ["hydro", "hidro", "hydropower"],
  wind: ["wind"],
  solar: ["solar"],
  bioenergy: ["bioenergy"],
  otherFossil: ["other fossil", "other fossils", "other fossil fuels", "inne fossylne", "inne fosylne", "inne fossilne", "pozostałe fossylne"],
  otherRenewables: ["other renewables"],
};
const NAMES = {
  fr: { coal: "Charbon", oil: "Pétrole", nuclear: "Nucléaire", hydro: "Hydraulique", wind: "Éolien", solar: "Solaire", bioenergy: "Bioénergie", otherFossil: "Autres fossiles", otherRenewables: "Autres renouvelables" },
  de: { coal: "Kohle", oil: "Öl", nuclear: "Kernkraft", hydro: "Wasserkraft", solar: "Solar", wind: "Wind", bioenergy: "Bioenergie", otherFossil: "Andere fossile", otherRenewables: "Andere erneuerbare" },
  es: { coal: "Carbón", oil: "Petróleo", nuclear: "Nuclear", hydro: "Hidráulica", wind: "Eólica", solar: "Solar", bioenergy: "Bioenergía", otherFossil: "Otros fósiles", otherRenewables: "Otras renovables" },
  it: { coal: "Carbone", oil: "Petrolio", nuclear: "Nucleare", hydro: "Idroelettrico", wind: "Eolico", solar: "Solare", bioenergy: "Bioenergia", otherFossil: "Altri fossili", otherRenewables: "Altre rinnovabili" },
  pt: { coal: "Carvão", oil: "Petróleo", nuclear: "Nuclear", hydro: "Hidráulica", wind: "Eólica", solar: "Solar", bioenergy: "Bioenergia", otherFossil: "Outros fósseis", otherRenewables: "Outras renováveis" },
  nl: { coal: "Steenkool", oil: "Olie", nuclear: "Kernenergie", hydro: "Waterkracht", wind: "Wind", solar: "Zon", bioenergy: "Bio-energie", otherFossil: "Overig fossiel", otherRenewables: "Overig hernieuwbaar" },
  pl: { coal: "Węgiel", oil: "Ropa", nuclear: "Atom", hydro: "Woda", wind: "Wiatr", solar: "Słońce", bioenergy: "Bioenergia", otherFossil: "Inne kopalne", otherRenewables: "Inne odnawialne" },
  el: { coal: "Άνθρακας", oil: "Πετρέλαιο", nuclear: "Πυρηνική", hydro: "Υδροηλεκτρική", wind: "Αιολική", solar: "Ηλιακή", bioenergy: "Βιοενέργεια", otherFossil: "Άλλα ορυκτά", otherRenewables: "Άλλες ανανεώσιμες" },
};
/** Words the page's own language accepts, kept as written. */
const ACCEPTED = { fr: ["hydro"], es: ["hidro"], pt: ["hidro"] };

/** A power source's name in a language, or undefined where the name is already that language's or is no power source. */
export function energyNameIn(name, language) {
  const lang = String(language ?? "").toLowerCase().slice(0, 2);
  const said = String(name).trim().toLowerCase();
  if (!NAMES[lang] || ACCEPTED[lang]?.includes(said)) return undefined;
  const key = Object.keys(HEARD).find((k) => HEARD[k].includes(said));
  const own = key && NAMES[lang][key];
  return own && own.toLowerCase() !== said ? own : undefined;
}
