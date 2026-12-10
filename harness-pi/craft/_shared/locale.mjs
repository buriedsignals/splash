// The ONE place a beat's language is chosen (R14). A kit or worked example never names a language tag: it asks
// localeOf(import.meta.dirname) and formats with what comes back. The order is the story's STORYBOARD.md
// `language:`, then the newsroom's first `languages:` in NEWSROOM.md, then the page's own language the caller names
// (a worked example in place, with no story around it), then English.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const frontOf = (file) => (existsSync(file) ? (readFileSync(file, "utf8").split("---")[1] ?? "") : "");

const readable = (tag) => {
  if (!tag) return null;
  try {
    return Intl.getCanonicalLocales(tag)[0] ? tag : null;
  } catch {
    return null;
  }
};

/** STORYBOARD.md's `language:` (the page's <html lang>), or null when the storyboard is absent. */
export function storyLanguage(here) {
  if (!here) return null;
  return frontOf(join(here, "..", "..", "STORYBOARD.md")).match(/^language:\s*"?([A-Za-z_-]+)"?\s*$/m)?.[1] ?? null;
}

/** NEWSROOM.md's first `languages:` entry (the run root sits four folders above a beat), or null. */
export function newsroomLanguage(here) {
  if (!here) return null;
  const line = frontOf(join(here, "..", "..", "..", "..", "NEWSROOM.md")).match(/^languages?:\s*\[?\s*"?([A-Za-z_-]+)/m);
  return line?.[1] ?? null;
}

/** The language this beat prints numbers, dates and names in. `fallback` is the page's own language, if any. */
export function localeOf(here, fallback) {
  return readable(storyLanguage(here)) ?? readable(newsroomLanguage(here)) ?? readable(fallback) ?? "en";
}

export const formatNumber = (here, value, opts) => Number(value).toLocaleString(localeOf(here), opts);

export const formatDate = (here, date, opts) => new Intl.DateTimeFormat(localeOf(here), opts).format(date);

/** Press forms that win over Intl's own region names ("Congo - Kinshasa" is no headline's word). */
export const PRESS_NAMES = {
  en: { CD: "DR Congo", CG: "Republic of the Congo", MM: "Myanmar", BA: "Bosnia and Herzegovina", PS: "Palestine" },
  fr: { CD: "RD Congo", CG: "Congo", MM: "Birmanie", PS: "Palestine" },
  de: { CD: "DR Kongo", CG: "Republik Kongo", PS: "Palästina" },
};

/** A country's name from its two-letter code, in the beat's language: the press form, else Intl's. */
export const countryName = (here, alpha2) => {
  const locale = localeOf(here);
  return PRESS_NAMES[locale.toLowerCase().split(/[-_]/)[0]]?.[alpha2] ?? new Intl.DisplayNames([locale], { type: "region" }).of(alpha2);
};

// ISO alpha-3 → alpha-2 (alpha-3 then alpha-2, five letters a pair; Kosovo as XKX and Natural Earth's -99), generated
// from Intl's English region names joined to shapes.geojson and the map kits' aliases, withdrawn codes (DD, SU, YU…)
// left out. Inline, no import: this file is copied alone into places that hold nothing else.
const ALPHA2 = new Map(
  (
    "-99XK ABWAW AFGAF AGOAO AIAAI ALAAX ALBAL ANDAD AREAE ARGAR ARMAM ASMAS ATAAQ ATFTF ATGAG AUSAU AUTAT AZEAZ " +
    "BDIBI BELBE BENBJ BFABF BGDBD BGRBG BHRBH BHSBS BIHBA BLMBL BLRBY BLZBZ BMUBM BOLBO BRABR BRBBB BRNBN BTNBT " +
    "BWABW CAFCF CANCA CHECH CHLCL CHNCN CIVCI CMRCM CODCD COGCG COKCK COLCO COMKM CPVCV CRICR CUBCU CUWCW CYMKY " +
    "CYPCY CZECZ DEUDE DJIDJ DMADM DNKDK DOMDO DZADZ ECUEC EGYEG ERIER ESHEH ESPES ESTEE ETHET FINFI FJIFJ FLKFK " +
    "FRAFR FROFO FSMFM GABGA GBRGB GEOGE GGYGG GHAGH GINGN GMBGM GNBGW GNQGQ GRCGR GRDGD GRLGL GTMGT GUMGU GUYGY " +
    "HKGHK HMDHM HNDHN HRVHR HTIHT HUNHU IDNID IMNIM INDIN IOTIO IRLIE IRNIR IRQIQ ISLIS ISRIL ITAIT JAMJM JEYJE " +
    "JORJO JPNJP KAZKZ KENKE KGZKG KHMKH KIRKI KNAKN KORKR KWTKW LAOLA LBNLB LBRLR LBYLY LCALC LIELI LKALK LSOLS " +
    "LTULT LUXLU LVALV MACMO MAFMF MARMA MCOMC MDAMD MDGMG MDVMV MEXMX MHLMH MKDMK MLIML MLTMT MMRMM MNEME MNGMN " +
    "MNPMP MOZMZ MRTMR MSRMS MUSMU MWIMW MYSMY NAMNA NCLNC NERNE NFKNF NGANG NICNI NIUNU NLDNL NORNO NPLNP NRUNR " +
    "NZLNZ OMNOM PAKPK PANPA PCNPN PERPE PHLPH PLWPW PNGPG POLPL PRIPR PRKKP PRTPT PRYPY PSEPS PYFPF QATQA ROURO " +
    "RUSRU RWARW SAUSA SDNSD SENSN SGPSG SGSGS SHNSH SLBSB SLESL SLVSV SMRSM SOMSO SPMPM SRBRS SSDSS STPST SURSR " +
    "SVKSK SVNSI SWESE SWZSZ SXMSX SYCSC SYRSY TCATC TCDTD TGOTG THATH TJKTJ TKMTM TLSTL TONTO TTOTT TUNTN TURTR " +
    "TUVTV TWNTW TZATZ UGAUG UKRUA URYUY USAUS UZBUZ VATVA VCTVC VENVE VGBVG VIRVI VNMVN VUTVU WLFWF WSMWS XKXXK " +
    "YEMYE ZAFZA ZMBZM ZWEZW "
  )
    .trim()
    .split(/\s+/)
    .map((p) => [p.slice(0, -2), p.slice(-2)]),
);
const alpha2Of = (iso3) => ALPHA2.get(String(iso3).toUpperCase());

/** A country's name from its ISO alpha-3 code, in the beat's language; undefined for a code that is no country. A
 *  worked example named countries from a closed table that threw on any code it lacked, and a beat copied it without
 *  Sudan (sealed6-syria-refugees-flow, Qwen3.5-9B, 2026-12-10). */
export const countryNameOf = (here, iso3) => {
  const two = alpha2Of(iso3);
  return two ? countryName(here, two) : undefined;
};

/** The month's name, `month` counted from 0 (January) as Date counts it. */
export const monthName = (here, month, style = "long") =>
  new Intl.DateTimeFormat(localeOf(here), { month: style, timeZone: "UTC" }).format(new Date(Date.UTC(2000, month, 15)));
