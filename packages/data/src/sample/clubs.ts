import type { SkillId } from "@moonrise/engine"

export interface CoachTerm {
  readonly name: string
  readonly skill: SkillId | null
}

export interface Club {
  readonly name: string
  readonly short: string
  readonly region: string
  readonly nicknames: readonly string[]
  /** One term per season in which the club plays, first season first. */
  readonly coaches: readonly CoachTerm[]
}

const words = (list: string): string[] => list.trim().split(/\s+/)
const term = (name: string, skill: SkillId | null): CoachTerm => ({ name, skill })

export const LEAGUE_CLUBS: readonly Club[] = [
  {
    name: "Badai Selatan",
    short: "BSL",
    region: "Indonesia",
    nicknames: words(
      "Gluduk Lesus Rintik Mendungz Pancaroba Halilin Sliwer Bediding Deruu Kabut Gerimis Awanku Barat7 Pusaran Lembab Mangsa Udan Kilap",
    ),
    coaches: [
      term("Bang Tigor", "fast_start"),
      term("Bang Tigor", "fast_start"),
      term("Daeng Rala", "world_stage"),
      term("Mas Prapto", "steady_hand"),
    ],
  },
  {
    name: "Gerbong Utara",
    short: "GRU",
    region: "Indonesia",
    nicknames: words(
      "Masinis Peron3 Relku Langsir Kondektur Bantalan Palang Sinyall Depoo Karcis Wesel Sepurz Klakson Jurusan Loket Gandeng Semboyan Ambarawa",
    ),
    coaches: [
      term("Pakde Harjo", "closer"),
      term("Pakde Harjo", "closer"),
      term("Pakde Harjo", "closer"),
      term("Om Baskoro", "playoff_mode"),
    ],
  },
  {
    name: "Bengkel Juara",
    short: "BKJ",
    region: "Indonesia",
    nicknames: words(
      "Obeng8 Kunci12 Busii Karbu Dongkrak Tambal Olakan Murbaut Rantaii Amplas Koplingz Sekrup Spooring Tangki Velg Ragum Platina Kikir1",
    ),
    coaches: [
      term("Cak Sukri", "giant_slayer"),
      term("Bli Kompiang", null),
      term("Bang Tigor", "fast_start"),
      term("Bang Tigor", "fast_start"),
    ],
  },
  {
    name: "Arus Kapuas",
    short: "AKS",
    region: "Indonesia",
    nicknames: words(
      "Jeram Sampan Riak Dayungz Kelotok Toman Seluang Belida Lanting Tapah Bekantan Enggang Muaraa Pasang Tepian Lubuk Batang Jukung",
    ),
    coaches: [
      term("Om Baskoro", "playoff_mode"),
      term("Om Baskoro", "playoff_mode"),
      term("Kang Dirman", "talent_scout"),
      term("Uda Rustam", "bounce_back"),
    ],
  },
  {
    name: "Regu Subuh",
    short: "RSB",
    region: "Indonesia",
    nicknames: words(
      "Begadang Ronda Kentongan Sarungan Bakwan Cilokk Wedangz Pisgor Cakwe Posko Nyamuk Ketan Serabi Kolak Sandal1 Termos Lampu5 Lincak",
    ),
    coaches: [
      term("Teh Nining", "bounce_back"),
      term("Cak Sukri", "giant_slayer"),
      term("Cak Sukri", "giant_slayer"),
      term("Bu Ratih", null),
    ],
  },
  {
    name: "Layar Samudra",
    short: "LYS",
    region: "Indonesia",
    nicknames: words(
      "Nahkoda Jangkar Kelasi Mercuu Palka Buritan Haluan Cakalang Tenggiri Pelampung Camar Sauh Kemudi Palungz Tambat Geladak Pasut Terumbu",
    ),
    coaches: [
      term("Mbak Lastri", "steady_hand"),
      term("Mbak Lastri", "steady_hand"),
      term("Uda Rustam", null),
      term("Mbak Lastri", "steady_hand"),
    ],
  },
  {
    name: "Rimba Tujuh",
    short: "RTJ",
    region: "Indonesia",
    nicknames: words(
      "Trenggil Kancil Rotan Meranti Luwakz Beruk Ulin Akar9 Binturong Tokek Cendawan Siamang Getah Tapir Landak Kukang Belukar Rusaa",
    ),
    coaches: [
      term("Kang Dirman", "talent_scout"),
      term("Teh Nining", "bounce_back"),
      term("Teh Nining", "bounce_back"),
      term("Pakde Harjo", "closer"),
    ],
  },
  {
    name: "Pasar Malam",
    short: "PSR",
    region: "Indonesia",
    nicknames: words(
      "Bianglala Gulali Balonku Topeng Gasing Kelereng Undian Petasan Lampionz Cepluk Kupluk Harumanis Komidi Terompet Celengan Kaleng3 Wayahe Congklak",
    ),
    coaches: [
      term("Daeng Rala", "world_stage"),
      term("Mpok Yati", null),
      term("Mpok Yati", "talent_scout"),
      term("Mpok Yati", "talent_scout"),
    ],
  },
  {
    name: "Kelas Sore",
    short: "KLS",
    region: "Indonesia",
    nicknames: words(
      "Remedi Piketz Bolpen Penghapus Kantinn Jamkos Raport Seragam Mapel Bangku4 Tipekz Ulangan Wisuda Osiss Kapur Absen",
    ),
    coaches: [term("Bli Kompiang", "world_stage"), term("Bli Kompiang", "world_stage")],
  },
]

const invited = (club: Omit<Club, "coaches">, coach: CoachTerm): Club => ({
  ...club,
  coaches: [coach, coach, coach],
})

export const INVITED_CLUBS: readonly Club[] = [
  invited(
    {
      name: "Talahib Crew",
      short: "TLH",
      region: "Filipina",
      nicknames: words(
        "Pandesal Jeepney Kalamansi Sampayan Banguz Tarsyer Merienda Tinikling Kariton Salakot Tabo Bilao",
      ),
    },
    term("Kuya Dencio", "closer"),
  ),
  invited(
    {
      name: "Teluk Wau",
      short: "TWU",
      region: "Malaysia",
      nicknames: words("Kapcai Tapauu Lejuu Kelisa Cendolz Dikir Congkak5 Wakaf Keropok Mamakk Sepett Gasak"),
    },
    term("Pakcik Din", "steady_hand"),
  ),
  invited(
    {
      name: "Quay Eleven",
      short: "QEL",
      region: "Singapura",
      nicknames: words("Kopisiew Chopeh Hawkrr Tekong Kiasuu Blk52 Voidek Tissue1 Laksaa Ordlo Bumboat Satayy"),
    },
    term("Uncle Seng", "giant_slayer"),
  ),
  invited(
    {
      name: "Inle Herons",
      short: "INH",
      region: "Myanmar",
      nicknames: words("Thanaka Longyi Mohinga Zawgyi Chinlon Bagann Laphet Ywama Hsaung Ngapi Padauk Sittaung"),
    },
    term("U Thiha", "world_stage"),
  ),
  invited(
    {
      name: "Tonle Nine",
      short: "TNL",
      region: "Kamboja",
      nicknames: words("Kampot Numpang Krama Bokor Prahok Remork Koulen Sbek Chapei Romdoul Kdam Samlor"),
    },
    term("Lok Vuthy", "talent_scout"),
  ),
  invited(
    {
      name: "Cerrado Azul",
      short: "CRZ",
      region: "Brasil",
      nicknames: words("Pipoca Cocada Farofaa Jabuti Tucupi Sagui Chinelo Pacoca Fuska7 Garoa Cuica Mutirao"),
    },
    term("Seu Zeca", "fast_start"),
  ),
  invited(
    {
      name: "Quipu Club",
      short: "QPU",
      region: "Peru",
      nicknames: words("Choclo Cuyito Chullo Lucuma Quenaa Huayno Combi Picaron Zampona Chasqui Causaa Pututu"),
    },
    term("Don Eusebio", "playoff_mode"),
  ),
  invited(
    {
      name: "Songthaew Five",
      short: "STW",
      region: "Thailand",
      nicknames: words("Tuktuk9 Somtum Khaosoi Plakat Namtok Larb Chayen Ranat Krapao Wairoon Pathong Makrut"),
    },
    term("Loong Prasit", "bounce_back"),
  ),
]
