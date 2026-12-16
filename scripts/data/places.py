"""Which countries and territories a cable lands in, and where it appears when the cables are shown region by region.

Countries and territories
    Every landing is given the ISO 3166-1 alpha-2 code of the last part of its place name.
    A country here is a state that governs itself: the members of the United Nations, and
    Taiwan, which governs itself but is no member. Everything else with a code of its own is a
    territory: overseas and dependent areas, special administrative regions, and places whose
    status is disputed. A territory is listed apart and never counted as a country, nor does it
    count for the state it belongs to: a cable between Réunion and Mauritius lands in one
    country (MU) and one territory (RE). Parts of a state without a code, such as Hawaii or the
    Canary Islands, are that state.

Regions
    Each landing lies in a zone, by its country; a few countries reach into two and are split
    by longitude or latitude. The first rule that fits the zones of a cable decides:
      trans-pacific    the Americas, and Asia, Oceania or Hawaii
      trans-atlantic   the Americas, and Europe or Africa
      indian-ocean     the Indian Ocean (East Africa, Red Sea, Gulf, South Asia) alone, or with
                       Asia or Oceania, or with Europe if the cable goes on to South Asia
      europe-africa    Europe, the Mediterranean and Atlantic Africa, also where a cable goes
                       on around Africa or into the Red Sea
      americas         the Americas alone
      oceania          Australia, New Zealand and the Pacific islands, alone or with Asia
      west-pacific     Japan, Korea, China, Taiwan, Guam and the Russian Far East, also with
                       South-East Asia
      asia             South-East Asia alone
"""

CODES = {
    "Albania": "AL", "Algeria": "DZ", "American Samoa": "AS", "Angola": "AO", "Anguilla": "AI", "Antigua and Barbuda": "AG",
    "Argentina": "AR", "Aruba": "AW", "Australia": "AU", "Bahrain": "BH", "Bangladesh": "BD", "Barbados": "BB", "Belgium": "BE",
    "Belize": "BZ", "Benin": "BJ", "Bermuda": "BM", "Brazil": "BR", "British Indian Ocean Territory": "IO", "British Virgin Islands": "VG",
    "Brunei": "BN", "Bulgaria": "BG", "Cambodia": "KH", "Cameroon": "CM", "Canada": "CA", "Cape Verde": "CV", "Caribbean Netherlands": "BQ",
    "Cayman Islands": "KY", "Chile": "CL", "China": "CN", "Christmas Island": "CX", "Cocos (Keeling) Islands": "CC", "Colombia": "CO",
    "Comoros": "KM", "Cook Islands": "CK", "Costa Rica": "CR", "Côte d'Ivoire": "CI", "Croatia": "HR", "Cuba": "CU", "Curaçao": "CW",
    "Cyprus": "CY", "Democratic Republic of the Congo": "CD", "Denmark": "DK", "Djibouti": "DJ", "Dominica": "DM", "Dominican Republic": "DO",
    "Ecuador": "EC", "Egypt": "EG", "El Salvador": "SV", "Equatorial Guinea": "GQ", "Eritrea": "ER", "Estonia": "EE", "Falkland Islands": "FK",
    "Faroe Islands": "FO", "Fiji": "FJ", "Finland": "FI", "France": "FR", "French Guiana": "GF", "French Polynesia": "PF", "Gabon": "GA",
    "Gambia": "GM", "Georgia": "GE", "Germany": "DE", "Ghana": "GH", "Gibraltar": "GI", "Greece": "GR", "Greenland": "GL", "Grenada": "GD",
    "Guadeloupe": "GP", "Guam": "GU", "Guatemala": "GT", "Guernsey": "GG", "Guinea": "GN", "Guinea-Bissau": "GW", "Guyana": "GY", "Haiti": "HT",
    "Honduras": "HN", "Hong Kong": "HK", "Iceland": "IS", "India": "IN", "Indonesia": "ID", "Iran": "IR", "Iraq": "IQ", "Ireland": "IE",
    "Isle of Man": "IM", "Israel": "IL", "Italy": "IT", "Jamaica": "JM", "Japan": "JP", "Jersey": "JE", "Jordan": "JO", "Kenya": "KE",
    "Kiribati": "KI", "Kuwait": "KW", "Latvia": "LV", "Lebanon": "LB", "Liberia": "LR", "Libya": "LY", "Lithuania": "LT", "Macau": "MO",
    "Madagascar": "MG", "Malaysia": "MY", "Maldives": "MV", "Malta": "MT", "Marshall Islands": "MH", "Martinique": "MQ", "Mauritania": "MR",
    "Mauritius": "MU", "Mayotte": "YT", "Mexico": "MX", "Micronesia": "FM", "Monaco": "MC", "Montenegro": "ME", "Montserrat": "MS",
    "Morocco": "MA", "Mozambique": "MZ", "Myanmar": "MM", "Namibia": "NA", "Nauru": "NR", "Netherlands": "NL", "New Caledonia": "NC",
    "New Zealand": "NZ", "Nicaragua": "NI", "Nigeria": "NG", "Niue": "NU", "Norfolk Island": "NF", "North Korea": "KP",
    "Northern Mariana Islands": "MP", "Norway": "NO", "Oman": "OM", "Pakistan": "PK", "Palau": "PW", "Palestine": "PS", "Panama": "PA",
    "Papua New Guinea": "PG", "Peru": "PE", "Philippines": "PH", "Poland": "PL", "Portugal": "PT", "Puerto Rico": "PR", "Qatar": "QA",
    "Republic of the Congo": "CG", "Réunion": "RE", "Romania": "RO", "Russia": "RU", "Saint Barthélemy": "BL", "Saint Helena": "SH",
    "Saint Kitts and Nevis": "KN", "Saint Lucia": "LC", "Saint Martin": "MF", "Saint Pierre and Miquelon": "PM",
    "Saint Vincent and the Grenadines": "VC", "Samoa": "WS", "São Tomé and Príncipe": "ST", "Saudi Arabia": "SA", "Senegal": "SN",
    "Seychelles": "SC", "Sierra Leone": "SL", "Singapore": "SG", "Sint Maarten": "SX", "Slovenia": "SI", "Solomon Islands": "SB", "Somalia": "SO",
    "South Africa": "ZA", "South Korea": "KR", "Spain": "ES", "Sri Lanka": "LK", "Sudan": "SD", "Suriname": "SR", "Svalbard": "SJ", "Sweden": "SE",
    "Syria": "SY", "Taiwan": "TW", "Tanzania": "TZ", "Thailand": "TH", "The Bahamas": "BS", "Timor-Leste": "TL", "Togo": "TG", "Tokelau": "TK",
    "Tonga": "TO", "Trinidad and Tobago": "TT", "Tunisia": "TN", "Turkey": "TR", "Turks and Caicos Islands": "TC", "Tuvalu": "TV",
    "U.S. Virgin Islands": "VI", "Ukraine": "UA", "United Arab Emirates": "AE", "United Kingdom": "GB", "United States": "US", "Uruguay": "UY",
    "Vanuatu": "VU", "Venezuela": "VE", "Vietnam": "VN", "Wallis and Futuna": "WF", "Western Sahara": "EH", "Yemen": "YE", "Åland": "AX",
}
# The Cook Islands and Niue govern themselves in free association with New Zealand; they are no members and count as territories.
TERRITORIES = set("AI AS AW AX BL BM BQ CC CK CW CX EH FK FO GF GG GI GL GP GU HK IM IO JE KY MF MO MP MQ MS NC NF NU PF PM PR PS RE SH SJ SX TC TK VG VI WF YT".split())

ZONES = {
    "america": "AG AI AR AW BB BL BM BQ BR BS BZ CA CL CO CR CU CW DM DO EC FK GD GF GL GP GT GY HN HT JM KN KY LC MF MQ MS MX NI PA PE PM PR SR SV SX TC TT US UY VC VE VG VI",
    "europe": "AL AX BE BG CY DE DK EE ES FI FO FR GB GE GG GI GR HR IE IM IS IT JE LB LT LV MC ME MT NL NO PL PT RO SE SI SJ SY TR UA",
    "africa": "AO BJ CD CG CI CM CV DZ EH GA GH GM GN GQ GW LR LY MA MR NA NG SH SL SN ST TG TN",
    "indian": "AE BD BH CC CX DJ ER IN IO IQ IR JO KE KM KW LK MG MU MV MZ OM PK QA RE SA SC SD SO TZ YE YT",
    "east": "CN GU HK JP KP KR MO MP TW",
    "southeast": "BN ID KH MM MY PH SG TH TL VN",
    "oceania": "AS AU CK FJ FM KI MH NC NF NR NU NZ PF PG PW SB TK TO TV VU WF WS",
}
ZONE = {code: zone for zone, codes in ZONES.items() for code in codes.split()}


def code(place):
    """The code of a landing, from the last part of its name; unknown names stop the build."""
    country = place["place"].rpartition(", ")[2]
    if country not in CODES:
        raise SystemExit(f"places.py has no code for {country!r} ({place['place']})")
    return CODES[country]


def zone(place):
    c, lat, lon = code(place), place["lat"], place["lon"]
    if c == "US" and lon < -154 and lat < 30:
        return "oceania"  # Hawaii
    if c == "RU":
        return "east" if lon > 100 or lon < -100 else "europe"
    if c == "ZA":
        return "indian" if lon > 20 else "africa"
    if c == "EG":
        return "indian" if lat < 30.2 and lon > 32 else "africa"  # the Red Sea and the Mediterranean
    if c == "IL" or c == "PS":
        return "indian" if lat < 30 else "europe"
    return ZONE[c]


def countries(landings):
    """The distinct countries and, apart from them, the territories of some landings, as sorted codes."""
    found = {code(p) for p in landings}
    return sorted(found - TERRITORIES), sorted(found & TERRITORIES)


def region(landings):
    """The region in which a cable appears; the rules are those at the top of this file."""
    zones = {zone(p) for p in landings}
    east_of_gulf = any(zone(p) == "indian" and p["lon"] > 60 for p in landings)
    if "america" in zones:
        if zones & {"east", "southeast", "oceania"}:
            return "trans-pacific"
        return "trans-atlantic" if zones & {"europe", "africa"} else "americas"
    if zones & {"europe", "africa"}:
        return "indian-ocean" if east_of_gulf or zones & {"east", "southeast", "oceania"} else "europe-africa"
    if "indian" in zones:
        return "indian-ocean"
    if "oceania" in zones:
        return "oceania"
    return "west-pacific" if "east" in zones else "asia"
