import fs from "node:fs";
import path from "node:path";

const OUTPUT_FILE = process.env.OUTPUT_FILE || "nernur.txt";
const INITIAL_CURSORS = Array.from({ length: 150 }, (_, i) => i * 100);
const USE_TR_GROUPS = ["1", "true", "yes"].includes(
  String(process.env.USE_TR_GROUPS || "false").toLowerCase()
);

const COUNTRIES = {
  1: ["Turkey", "Türkiye"],
  2: ["Germany", "Almanya"],
  3: ["France", "Fransa"],
  4: ["France Sport", "Fransa Sport"],
  5: ["Spain", "İspanya"],
  6: ["Italy", "İtalya"],
  7: ["Netherlands", "Hollanda"],
  8: ["United Kingdom", "Birleşik Krallık"],
  9: ["Portugal", "Portekiz"],
  10: ["Russia", "Rusya"],
  11: ["Poland", "Polonya"],
  12: ["Romania", "Romanya"],
  13: ["Balkans", "Balkanlar"],
  14: ["Albania", "Arnavutluk"],
  15: ["Bulgaria", "Bulgaristan"],
  16: ["Arabia", "Arabistan"],
};

const CATEGORY_PRIORITY = {
  "TR Spor": 1,
  "TR Ulusal": 2,
  "TR Film": 3,
  "TR Haber": 4,
  "TR Yaşam": 5,
  "TR Yerel": 6,
  "TR Radyo": 7,
  "TR Müzik": 8,
  "TR Belgesel": 9,
  "TR Çocuk": 10,
  "TR Dini": 11,
  "TR Diğer": 12,
};

function cleanChannelName(name) {
  if (!name) return "Bilinmeyen Kanal";

  let s = String(name);
  s = s.replace(/^\s*(?:4K\s*)?TR\s*:\s*/i, "");
  s = s.replace(/\s*\.[bcs]\b/gi, "");
  s = s.replace(
    /\s+(?:4K|UHD|FHD|HD\+|HD|SD|HEVC|RAW|H265|H\.265|FEED)(?=\s|$)/gi,
    ""
  );
  s = s.replace(/S\s*[\x00-\x1F\x7F-\xFF?\s]*NEMA/gi, "SINEMA");
  s = s.replace(/DREAM\s*T\s*R\s*K/gi, "DREAM TURK");
  s = s.replace(/MINICA/gi, "MINIKA");
  s = s.replace(/TRT\s*M\s*Z\s*K/gi, "TRT MUZIK");
  s = s.replace(/\s+/g, " ");

  return s.trim();
}

function normalizeForCategory(name) {
  let s = cleanChannelName(name);

  const charMap = {
    Ç: "C", ç: "c",
    Ğ: "G", ğ: "g",
    İ: "I", I: "I", ı: "i",
    Ö: "O", ö: "o",
    Ş: "S", ş: "s",
    Ü: "U", ü: "u",
    Â: "A", â: "a",
    Î: "I", î: "i",
    Û: "U", û: "u",
  };
  s = s.replace(/[ÇçĞğİIıÖöŞşÜüÂâÎîÛû]/g, (ch) => charMap[ch] ?? ch);

  const replacements = [
    [/\bT RK\b/gi, "TURK"],
    [/\bT RKIYEM\b/gi, "TURKIYEM"],
    [/\bBENG\b/gi, "BENGU"],
    [/\bBENGT\b/gi, "BENGUT"],
    [/\bAK T\b/gi, "AKIT"],
    [/\bS\s*NEMA\b/gi, "SINEMA"],
    [/\bM N KA\b/gi, "MINIKA"],
    [/\bOCUK\b/gi, "COCUK"],
    [/\bM\s*Z\s*K\b/gi, "MUZIK"],
    [/\bS ZC\b/gi, "SOZCU"],
    [/\bSZC\b/gi, "SOZCU"],
    [/\bLKE\b/gi, "ULKE"],
    [/\bYE IL AM\b/gi, "YESILCAM"],
    [/\bYE IL[ ]?CAM\b/gi, "YESILCAM"],
    [/\bT[ÜU]RK\b/gi, "TURK"],
    [/\bCI\s*EVERSE\b/gi, "CINEVERSE"],
    [/\bBARIS\s*MANCO\b/gi, "BARIS MANCO"],
    [/\bRUMEL\b/gi, "RUMELI"],
    [/\bLALEGUL\b/gi, "LALEGUL"],
  ];

  for (const [pattern, rep] of replacements) {
    s = s.replace(pattern, rep);
  }

  return s;
}

const SPORT_REGEX =
  /BEIN SPO[RT]{0,3}S?|BEIN\s*1|S[- ]?SPORTS?|\bS SPORT\b|SPOR SMART|EUROSPORT|\bNBA\b|TJK TV|TIVIBU ?SPOR|TIVIBUSPOR|TRT SPOR|TABII SPOR|EXXEN SPO[RT]?|\bHT SPOR\b|EKOL SPOR|SPORTS TV|IDMAN TV|GALATASARAY TV|\bFB TV\b|\bGS TV\b|SARAN SPORT|SMART SPOR|SPOR|SPORT/i;

function hasSportKeyword(name) {
  return SPORT_REGEX.test(normalizeForCategory(name));
}

const CATEGORY_RULES = {
  "TR Spor": SPORT_REGEX,
  "TR Radyo": /\b(RADIO|RADYO)\b|\b(FM|MBAT FM|EFKAR FM|FMTV|F ?M)\b(?!\s*TV)|POWERTURK|POWER FM|SHOW RADYO|ALEM (?:FM|RADYO)|BABA RADYO|KRAL POP RADYO|PAL STATION|X NOSTALJI|RADIO ROCK|STANBUL FM/i,
  "TR Çocuk": /CARTOON|BOOMERANG|DISNEY|NICK(?:ELODEON|TOONS|JR|JUNIOR|\b)|BABY ?TV|BABYTV|MINIKA|MINICA|POKEMON|ANIMATION|ANIMASYON|TRT ?COCUK|COCUK HD|\bCOCUK\b|ANKA|BEN ?10|ANGRY BIRDS|CAILLOU|PEPPA|PEPE|HEIDI|SIRINLER|TOM & JERRY|SUNGER|SUNGER\s*BOB|SPIDERMAN|BARBIE|PIJAMA|PIRIL|RAFADAN|KELOGLAN|KUKULI|KUKILI|KOSTEBEK|CHICKY|BOOBA|WAKFU|GABBY|TAYO|NILOYA|PISI|LEYLEK|MASAL|CANIM KARDESIM|ADIBESA|MOMO|ALVIN|VIKINGLER|TRANSFORMERS|TROL AVCILARI|SMART\s*COCUK|COCUK\s*SMART|ILAHI COCUK|CILGIN ORMAN|KRAL SAKIR|SERCE KUS|ITFAYECI SAM|MUFFETIS|MAYMUNLAR|ELIF VE|ELIFIN|MIMOCAN|HAPSUU|RUYA TRENI|MASA KOCAAYI|PAK PIRPIR|LIMON ZEYTIN|GONCA TV|NASREDDIN|SEKER HOCA|SEVIMLI DOSTLAR|PAW PETROL|OSCAR COLLERDE|SL NILOYA|CBEEBIES|DUCK TV|JIM ?JAM|ENGLISH CLUB TV|EBA TV|TAVSAN|PATRON BEBEK|DIYARI|BAHA\b|SEF ROKKA|BULMACA KULESI|AKILLI TAVSAN|AKLILI|DA VINC KIDS|DA VINCI KIDS|DINAMIK ANIMASYON|BEST ANIMASYON|YILDIZ KIZ|KONUSAN TOM|JURASSIC WORLD|MONTAG|64\s*KARE/i,
  "TR Belgesel": /DISCOVERY|NATIONAL GEOGRAPHIC|NAT ?GEO|\bHISTORY\b|ANIMAL PLANET|DA VINCI(?! KIDS)|VIASAT|BBC EARTH|LOVE NATURE|TRT BELGESEL|EPIC DRAMA|TARIH TV|TARIM TV|TGRT BELGESEL|INVESTIGATION|DMAX|DOCUBOX|DOCU SCREEN|SCIENCE|\bIZ TV\b|YABAN|OUTDOOR|CHASSE|ANIMAUX|AGRO TV|CIFTCI TV|REDBULL TV|\bTLC\b/i,
  "TR Yaşam": /24 KITCHEN|GURME|BEIN GURME|LIFESTYLE|\bLIFE TV\b|FASHION|WM TV|EGE ILE GAGA|24 RAW|\bTVEM\b|\bTV EM\b|AUTOMOTO|LINE TV|BILGILENDIRME|WOMAN|TELEGRAM/i,
  "TR Haber": /(?:^|\b)24(?:\s*TV|\s*HABER)?(?:\b|$)|\bTV\s*24\b|HABER|\bNEWS\b|BLOOMBERG|\bCNN\b|EKOTURK|\bEKO ?TURK\b|\bEKOL\b|A ?PARA|APARA|PARANIN|HALK TV|TELE ?1|SOZCU|\bSZC\b|BENGU|BENGUTURK|TRT WORLD|TRT HABER|\bDHA\b|LIDER HABER|FLASH|FLASH HABER|MEDYA HABER|GLOBAL HABER|TRABZON HABER|BEIN SPORTS HABER|TURKHABER|HABERTURK|\bARTI TV\b|\bAKIT\b|TVNET|TV NET|MELTEM|A HABER|ULKE|A NEWS|KRT|ULUSAL/i,
  "TR Film": /CINEVERSE|CI\s*EVERSE|DREAM|DINAMIK\s*TURK|SINEMA|CINEMA|CINEMALAR|GLOBALLER|SINEMAX|SINEVIZYON|\bMOVIES?\b|MOVIEMAX|MOVIESMART|BEIN MOVIES|BEIN BOX|BOX OFFICE|\bFX\b|FX HD|YESILCAM|GLOBAL BOX|PROTURK|FIX CINEMA|KINGBOX|ARENA BOX|SHOWMAX|SHOW MAX|REAL BOX|SMART BOX|BEST (?:AKSIYON|BILIMKURGU|DRAM|HABABAM|IMBD|KOMEDI|KORKU|LOCA|NETFLIX|SALON|SAVAS|TURK|WESTERN|YESILCAM)|MAX|\bLOCA\b|\bSALON\b|\bVIZYON\b|AKSIYON|KOMEDI|\bKORKU\b|\bDRAM\b|WESTERN|BILIM ?KURGU|\bSAVAS\b|\bIMBD\b|\bIMDB\b|\bFILM\b|FILMBOX|HORROR|OSCAR|KEMAL SUNAL|KEMAL SUNA|\b007\b|\bCINE ?1\b|SIFIR TV|SON C BOOM|\bYERLI\b|SPIDERMAN(?! TV)|ARENA BOX|MOVIE SMART|\bMTURK TV\b|SERIES|\bDIZI\b|BEIN SERIES|DIZISMART/i,
  "TR Müzik": /TRT\s*MZK|TRT\s*MUZIK|90LAR|90\s*LAR|BARIS\s*MANCO|ROCK|TEMPO|RUMEL|POP|MUZIK|M\s*Z\s*K|POWER TURK|POWER ?TV|POWERTURK|POWER (?:DANCE|LOVE|HD)|\bPOWER\b|KRAL POP|KRAL ?TV|\bKRAL\b|NR ?1|NUMBER ?1|NUMBER ONE|DAMAR|ARABESK|AKUSTIK|AHMET KAYA|IBRAHIM ERKAL|IBRAHIM TATLISES|\bTATLISES\b|ZERRIN OZER|SEZEN AKSU|TARKAN|SELDA BAGCAN|CENGIZ KURTOGLU|MAHSUN KIRMIZIGUL|MUSLUM GURSES|YILDIZ TILBE|FERDI TAYFUR|\bFERDI\b|DURSUN AL|MTV LIVE|VINTAGE MUSIC|RETRO TURK|TURKCE POP|TURKCE KLASIK|SLOW KARADENIZ|\bSLOW\b|\bZARA\b|\bSONER ARICA\b|\bFM TV\b|\bFMTV\b|REDBOX/i,
  "TR Dini": /LALEGUL|DIYANET|MEHTAP|HILAL|KUDUS|SEMERKAND|MERCAN TV|VUSLAT|KARDELEN|DIYAR TV|\bDOST TV\b|\bYOL TV\b|HAYAT|HAYIRLI|HZ MERYEM|HZ OMER|HZ YUSUF|MAM EBU|ASHABI KEHF|HASAN VE HUSEYIN|SAT ?7 TURK|TRT DIYANET|\bTV ?5\b|\bTV5\b|REHBER|ILAHI|ILKE TV|MESAJ TV|SURELER|TURKCE MEAL|DURSUN AL ERZINCANLI|YUNUS EMRE|CEM TV|BARBAROS TV|ASLAN TV|TYT TURK|SATRANC|FASIL/i,
  "TR Ulusal": /\bTRT\b|\bTRT 1\b|\bTRT ?2\b|TRT2|\bTRT 3\b|TRT AVAZ|TRT TURK|TRT KURDI|TRT 4K|TRT EBA|\bKANAL D\b|\bATV\b|ATV AVRUPA|ATV EUROPA|STAR TV|\bSTAR\b|STAR HD|SHOW TV|SHOW TURK|\bSHOW\b|\bFOX\b|NOW ?TV|\bNOW\b|TV ?8|TV8[.,]5|BEYAZ TV|BEYAZ HD|\bBEYAZ\b|\b360\b|\bA2\b|TV ?100|TV ?4|TEVE ?2|TEVE2|CNN TURK|\bBRT ?[0-9]|\bBRTV\b|EURO ?D|EURO ?STAR|\bNTV\b|EXXEN TV|TIVITURK|TABII|OLAY TURK|KANAL AVRUPA|\bKANAL 7\b|KANAL 7 (?:AVRUPA|EUROPA)|EURO D|EURO STAR|SHOW TV EUROPA|TGRT EU|DUGUN TV|\bTBMM\b|\bTV 1\b|TVO TV|BEIN IZ/i,
  "TR Yerel": /TVDEN|TV DEN|ADANA|ADIYAMAN|AFYON|AKSARAY|ALANYA|ANAKKALE|\bANKARA\b|ANKA TV|ANKARA TURKIYEM|SANLIURFA|ANTALYA|\bBURSA\b|ELAZIG|ERCIS|ERZURUM|ESKISEHIR|\bES TV\b|\bER TV\b|ETV KAYSERI|ETV MANISA|GAZIANTEP|\bICEL\b|KAHRAMANMARAS|KAYSERI|KOCAELI|KON TV|KONYA|MALATYA|MERSIN|ORDU|ALTAS TV|SIVAS|TRABZON|TUNCELI|DERSIM|\bURFA\b|IZMIR TV|TON TV|KIBRIS|EDIRNE|DENIZLI|\bKAY TV\b|KENT TURK|HUNAT|\bOBB\b|KANAL 12|KANAL 15|KANAL 23|KANAL 24|KANAL 26|KANAL 3\b|KANAL 32|KANAL 33|KANAL 34|KANAL 360|KANAL 42|KANAL 58|KANAL 68|KANAL FIRAT|KANAL URFA|KANAL V\b|\bKANAL Z\b|KANAL T\b|KANAL HAYAT|GUNEYDOGU|\bEGE\b|TEK RUMELI|YENI KOCAELI|OLAY TV|\bGRT\b|SUN RTV|SUN TV|\bKOY TV\b|IZMIR|TIVI 6|TV 41|TV 42|TV 52|TV 264|KOZA TV|MC EU|MERCAN|KADIRGA|\bFANATIK\b|AS TV|ISVI|GURBET24|T.A.Y|TAY TV|\bTAY\b|\bTMB\b|AV TV|MAVI KARADENIZ|EGE ILE GAGA|GAZIANTEP GRT|VIYANA TV|LUYS|EDESSA|BIR TV|ANADOLU|DIYAR|ERTV|HRT|VIZYON 58|ADA TV|CAN TV|DEHA|SIFIR|EKIN TURK|AFROTURK|ARAS|ARKADAG|VATAN|DORU|AKSU TV|KARE TV|ON 4|ON 6|PAMUKKALE|UCANKUS|DENIZ POSTASI/i,
};

function categorizeChannel(name) {
  const s = normalizeForCategory(name);
  if (/KARADENIZ\s*BRT/i.test(s)) return "TR Diğer";

  for (const [cat, regex] of Object.entries(CATEGORY_RULES)) {
    if (regex.test(s)) return cat;
  }
  return "TR Diğer";
}

function getSortKey(ch, countryOrder) {
  const group = ch.group;
  if (Object.hasOwn(CATEGORY_PRIORITY, group)) {
    return [CATEGORY_PRIORITY[group], group.toLowerCase(), ch.name.toLowerCase()];
  }
  return [100 + countryOrder, group.toLowerCase(), ch.name.toLowerCase()];
}

async function fetchJsonWithTimeout(url, headers, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchGroup(engName, trName, useTrGroupTitle) {
  const channels = [];
  const seenEntries = new Set();
  const visitedCursors = new Set();
  const cursorQueue = [...INITIAL_CURSORS];
  let idx = 0;
  let consecutiveEmpty = 0;

  const headers = {
    Accept: "application/json",
    Referer: "https://geil.to/",
    "User-Agent": "AirTV-STB/1.0.0",
  };

  while (idx < cursorQueue.length) {
    const cursor = cursorQueue[idx++];
    if (visitedCursors.has(cursor)) continue;
    visitedCursors.add(cursor);

    const params = new URLSearchParams({
      region: "TR",
      language: "tr",
      sort: "name",
      "filter[group]": engName,
      cursor: String(cursor),
    });
    const url = `https://geil.to/live/catalog/live/channels.json?${params.toString()}`;

    try {
      const payload = await fetchJsonWithTimeout(url, headers);
      let items = [];
      let nextCursor = null;

      if (Array.isArray(payload)) {
        items = payload;
      } else if (payload && typeof payload === "object") {
        items = Array.isArray(payload.items) ? payload.items : [];
        nextCursor = payload.next_cursor ?? payload.cursor_next ?? null;
      }

      if (typeof nextCursor === "number" && nextCursor > cursor && !visitedCursors.has(nextCursor)) {
        cursorQueue.push(nextCursor);
      }

      if (!items.length) {
        consecutiveEmpty++;
        if (consecutiveEmpty >= 3 && cursor > 1000) break;
        continue;
      }

      consecutiveEmpty = 0;
      let newAddedInPage = 0;

      for (const item of items) {
        if (!item || typeof item !== "object") continue;
        const chId = String(item.id ?? "").trim();
        const rawName = String(item.name ?? "").trim();
        const tvgId = String(item.tvg_id ?? "").trim();
        if (!chId || !rawName) continue;

        const cleanedName = cleanChannelName(rawName);
        let targetGroups;

        if (engName === "Turkey") {
          const primaryGroup = categorizeChannel(rawName);
          targetGroups = [primaryGroup];
          if (hasSportKeyword(rawName) && !targetGroups.includes("TR Spor")) {
            targetGroups.push("TR Spor");
          }
        } else {
          targetGroups = [useTrGroupTitle ? trName : engName];
        }

        for (const groupLabel of targetGroups) {
          const entryKey = `${chId}\0${groupLabel}`;
          if (seenEntries.has(entryKey)) continue;
          seenEntries.add(entryKey);
          channels.push({ id: chId, name: cleanedName, group: groupLabel, tvg_id: tvgId });
          newAddedInPage++;
        }
      }

      if (items.length >= 50 && newAddedInPage > 0) {
        const nextGuess = cursor + items.length;
        if (!visitedCursors.has(nextGuess) && !cursorQueue.includes(nextGuess)) {
          cursorQueue.push(nextGuess);
        }
      }
    } catch (err) {
      console.error(`[Uyarı] ${engName} (cursor=${cursor}) alınırken hata: ${err.message}`);
    }
  }

  return channels;
}

function buildM3uContent(channels) {
  const lines = ["#EXTM3U"];
  for (const ch of channels) {
    const safeName = ch.name.replace(/[\r\n]+/g, " ");
    lines.push(`#EXTINF:-1 tvg-id="${ch.tvg_id}" group-title="${ch.group}",${safeName}`);
    lines.push(`http://vavoo.net/live2/play3/${ch.id}.m3u8`);
  }
  return `${lines.join("\n")}\n`;
}

function printGroupSummary(channels, orderMap) {
  const counts = {};
  for (const ch of channels) {
    counts[ch.group] = (counts[ch.group] || 0) + 1;
  }

  const sortedEntries = Object.entries(counts).sort(([a], [b]) => {
    const oa = orderMap[a] ?? 999;
    const ob = orderMap[b] ?? 999;
    if (oa !== ob) return oa - ob;
    return a.localeCompare(b, "tr", { sensitivity: "base" });
  });

  console.log("\nGrup / Kategori Dağılımı (Sıralı):");
  for (const [groupName, count] of sortedEntries) {
    console.log(`  - ${groupName}: ${count} kanal`);
  }
}

async function main() {
  const allChannels = [];

  for (const [orderStr, [engName, trName]] of Object.entries(COUNTRIES)) {
    const countryOrder = Number(orderStr);
    const groupChannels = await fetchGroup(engName, trName, USE_TR_GROUPS);
    console.log(`${trName} (${engName}): ${groupChannels.length} kanal kaydı oluşturuldu.`);
    for (const ch of groupChannels) {
      allChannels.push([countryOrder, ch]);
    }
  }

  allChannels.sort(([orderA, chA], [orderB, chB]) => {
    const [pA, gA, nA] = getSortKey(chA, orderA);
    const [pB, gB, nB] = getSortKey(chB, orderB);
    if (pA !== pB) return pA - pB;
    const gCmp = gA.localeCompare(gB, "tr", { sensitivity: "base" });
    if (gCmp !== 0) return gCmp;
    return nA.localeCompare(nB, "tr", { sensitivity: "base" });
  });

  const sortedChannels = allChannels.map(([, ch]) => ch);
  const groupOrderMap = {};
  for (const [countryOrder, ch] of allChannels) {
    if (!Object.hasOwn(groupOrderMap, ch.group)) {
      groupOrderMap[ch.group] = getSortKey(ch, countryOrder)[0];
    }
  }

  const m3uContent = buildM3uContent(sortedChannels);
  const outDir = path.dirname(OUTPUT_FILE);
  if (outDir && outDir !== ".") {
    fs.mkdirSync(outDir, { recursive: true });
  }

  fs.writeFileSync(OUTPUT_FILE, m3uContent, "utf8");
  printGroupSummary(sortedChannels, groupOrderMap);
  console.log(`Başarılı! ${allChannels.length} kanal işlendi ve '${OUTPUT_FILE}' dosyasına kaydedildi.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
