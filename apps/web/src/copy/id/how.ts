import { coachSkills } from "./coach.ts"

export interface Table {
  readonly head: readonly [string, string]
  readonly rows: readonly (readonly [string, string])[]
}

export interface Term {
  readonly term: string
  readonly text: string
}

export interface Topic {
  readonly title: string
  readonly text: readonly string[]
  readonly steps?: readonly string[]
  readonly table?: Table
  readonly points?: readonly (string | Term)[]
  readonly after?: readonly string[]
}

const topics: readonly Topic[] = [
  {
    title: "Alur satu musim",
    text: [
      "Ini game menyusun tim esports. Kamu tidak memainkan game\u2011nya, tugasmu menyusun tim.",
      "Pertandingan antara dua tim disebut seri, dan satu seri berisi beberapa game.",
    ],
    steps: [
      "Susun tim: lima pemain inti, satu cadangan, dan satu pelatih.",
      "Isi lima peran inti: EXP Lane, Jungler, Mid Lane, Gold Lane, dan Roamer.",
      "Ikut liga bersama timmu.",
      "Kalau lolos, lanjut ke playoff.",
      "Dua finalis playoff tampil di Kejuaraan Purnama.",
    ],
  },
  {
    title: "Tiga mode",
    text: [],
    points: [
      { term: "Normal", text: "rating pemain disembunyikan sampai timmu lengkap." },
      { term: "Sulit", text: "rating terlihat, tapi belanja pemain dibatasi 40 poin." },
      {
        term: "Latihan",
        text: "pilih pemain dan pelatih sebebasnya, tanpa harga. Rating baru terlihat setelah liga dimulai, pelatih boleh kosong, tidak ada tawaran tengah musim, dan hasilnya tidak masuk riwayat.",
      },
    ],
  },
  {
    title: "Menyusun tim (draft)",
    text: ["Di mode Normal dan Sulit, roda memilih satu tim dari semua tim liga di semua musim."],
    points: [
      "Ambil satu pemain dari tim itu, lalu putar lagi sampai lima inti dan satu cadangan terisi.",
      "Setelah itu roda pelatih menawarkan pelatih dari satu tim.",
      "Orang yang sama tidak bisa ada dua kali di timmu, walau dari musim berbeda.",
      "Kamu punya 2 kali putar ulang, dipakai bersama oleh roda pemain dan roda pelatih.",
      "Pilihan pemain terakhir bisa dibatalkan satu langkah, selama roda belum diputar lagi.",
      "Tim yang tidak punya pemain yang bisa kamu ambil dilewati tanpa biaya.",
      "Sebelum liga dimulai, kamu bisa mengganti musim liga dan tim yang digantikan timmu. Awalnya dipakai musim terbaru, dengan tim yang dipilih acak.",
      "Keterangan Lebih ringan, Sedang, atau Lebih berat di pilihan liga membandingkan kekuatan empat tim teratas tiap musim. Tim yang kamu gantikan dan susunan timmu juga ikut menentukan hasilnya.",
    ],
  },
  {
    title: "Rating dan penalti",
    text: [
      "Tiap pemain punya rating, yaitu angka kemampuannya. Kalau ia main di luar perannya, ratingnya dipotong. Potongan ini disebut penalti.",
    ],
    table: {
      head: ["Posisi pemain", "Penalti"],
      rows: [
        ["Peran aslinya", "0"],
        ["Peran cadangannya", "\u22121"],
        ["Peran lain", "\u221210"],
        ["Kursi cadangan tim", "0"],
      ],
    },
    after: [
      "Rating bertanding = rating + penalti + form, ditambah bonus pelatih untuk pemain itu. Paling rendah 40, paling tinggi 99.",
    ],
  },
  {
    title: "Chemistry",
    text: [
      "Pemain inti dari organisasi yang sama lebih padu. Setiap pasangan dari organisasi yang sama bernilai 1 poin, atau 2 poin kalau berasal dari tim dan musim yang sama.",
      "Totalnya paling banyak 6 poin, dan tiap poin menambah 0,5 OVR. Cadangan tidak dihitung.",
    ],
  },
  {
    title: "OVR, kekuatan tim",
    text: [
      "OVR = rata-rata rating bertanding lima pemain inti + 0,5 untuk tiap poin chemistry + bonus keahlian pelatih.",
      "Contoh: rata-rata 80 dengan chemistry 4 poin menghasilkan OVR 82,0.",
      "OVR dasar adalah OVR tanpa form dan tanpa efek pelatih. Angka ini dipakai untuk perkiraan peringkat; kalau sama besar, timmu ditaruh di atas.",
      "Selama rating disembunyikan, OVR tertulis \u201c??\u201d.",
      "Tim lawan selalu memainkan lima pemain intinya, tidak punya efek pelatih, dan mendapat \u201cKekompakan +1,0\u201d sebagai pengganti chemistry. Pemain yang kamu ambil bisa saja tetap bermain di tim lawan.",
    ],
  },
  {
    title: "Peluang menang",
    text: ["Tim dengan OVR lebih tinggi lebih sering menang, tapi kejutan tetap bisa terjadi. Untuk tiap game:"],
    table: {
      head: ["Selisih OVR", "Peluang tim yang unggul"],
      rows: [
        ["0", "50%"],
        ["1", "sekitar 54%"],
        ["2", "sekitar 58%"],
        ["3", "sekitar 62%"],
        ["5", "sekitar 70%"],
        ["10", "sekitar 84%"],
      ],
    },
    after: ["Bo3 artinya siapa lebih dulu menang 2 game. Di Bo5 perlu 3 kemenangan, di Bo7 perlu 4."],
  },
  {
    title: "Form",
    text: [
      "Form adalah kondisi pemain saat ini, dari \u22124 sampai +4, dan langsung ditambahkan ke ratingnya. Semua pemain mulai dari 0.",
      "Tiap tahap (satu pekan liga atau satu babak), form lama dibagi dua dengan pecahan dibuang, lalu ditambah salah satu angka acak ini:",
    ],
    table: {
      head: ["Perubahan", "Peluang"],
      rows: [
        ["\u22123 atau +3", "sekitar 4% masing-masing"],
        ["\u22122 atau +2", "sekitar 11% masing-masing"],
        ["\u22121 atau +1", "sekitar 21% masing-masing"],
        ["0", "sekitar 29%"],
      ],
    },
    after: ["Hasilnya tetap dibatasi antara \u22124 dan +4."],
  },
  {
    title: "Harga dan budget (mode Sulit)",
    text: [
      "Budget 40 poin dipakai untuk enam pemain, termasuk cadangan. Pelatih tidak memakai budget.",
      "Kamu harus menyisakan minimal 1 poin untuk tiap kursi pemain yang masih kosong.",
    ],
    table: {
      head: ["Rating", "Harga"],
      rows: [
        ["78 ke bawah", "1"],
        ["79\u201380", "2"],
        ["81\u201382", "3"],
        ["83\u201384", "4"],
        ["85", "5"],
        ["86", "6"],
        ["87", "7"],
        ["88 ke atas", "9, lalu naik 2 tiap angka (95 = 23)"],
      ],
    },
  },
  {
    title: "Label kekuatan",
    text: [
      "Pemain di data contoh ini rekaan. Karena itu, selama rating disembunyikan di mode Normal dan Latihan, tiap pemain diberi label:",
    ],
    table: {
      head: ["Label", "Rating"],
      rows: [
        ["Unggulan", "86 ke atas"],
        ["Mapan", "81\u201385"],
        ["Pelapis", "80 ke bawah"],
      ],
    },
  },
  {
    title: "Keahlian pelatih",
    text: [
      "Efek pelatih hanya berlaku untuk timmu. Semua pelatih punya \u201cAnak Didik\u201d: pemain inti yang pernah bermain di tim yang dilatihnya mendapat form +1, tetap dengan batas +4.",
      "Sebagian pelatih juga punya satu keahlian, sebagian tidak.",
    ],
    table: {
      head: ["Keahlian", "Efek"],
      rows: Object.values(coachSkills).map(({ name, effect }) => [name, effect]),
    },
  },
  {
    title: "Liga dan batas lolos",
    text: [
      "Timmu menggantikan satu tim di liga. Tiap tim bertemu dua kali, semua seri Bo3. Liga 9 tim berjalan 9 pekan (16 seri untukmu), liga 8 tim 7 pekan (14 seri).",
      "Batas lolos ada di bawah peringkat 6: enam tim teratas masuk playoff. Tim lain berakhir di peringkat klasemennya.",
      "Urutan klasemen dibandingkan bertahap, sampai ada yang unggul:",
    ],
    points: [
      "jumlah seri menang",
      "selisih game menang dan kalah",
      "seri menang di antara tim yang masih sama",
      "selisih game di antara tim yang masih sama",
      "undian",
    ],
  },
  {
    title: "Tukar cadangan",
    text: [
      "Setelah tahap pertama dimainkan, cadangan bisa ditukar dengan pemain inti sebelum tahap berikutnya, asalkan timmu masih bertanding dan si cadangan menguasai peran itu (peran asli atau peran cadangannya).",
      "Tawaran tukar muncul kalau ada pertukaran yang menaikkan OVR.",
    ],
  },
  {
    title: "Tawaran tengah musim",
    text: [
      "Hanya di mode Normal dan Sulit. Kalau setelah pekan ke-5 (liga 9 tim) atau pekan ke-4 (liga 8 tim) timmu di peringkat 7 ke bawah, kamu dapat satu putaran roda tanpa putar ulang.",
      "Kamu boleh mengganti satu kursi mana saja dengan pemain dari tim yang keluar. Tawaran ini juga boleh dilewati, sebelum atau sesudah memutar roda.",
    ],
    points: [
      "Orang yang sudah ada di timmu tidak bisa dipilih.",
      "Di mode Sulit, harga pemain baru paling banyak sisa budget + harga pemain yang diganti.",
    ],
  },
  {
    title: "Angka di siaran dan tabel",
    text: [
      "Saat siaran, skor besar di atas adalah jumlah kill kedua tim di game itu. Pemenangnya tim yang menghancurkan markas lawan, jadi tim dengan kill lebih sedikit tetap bisa menang.",
    ],
    points: [
      "K/D/A: kill, mati, dan assist (membantu kill teman).",
      "MVP game: pemain tim pemenang dengan nilai tertinggi. Nilainya 6 \u00d7 kill + 3 \u00d7 assist \u2212 4 \u00d7 mati.",
      "MVP musim: pemain timmu yang paling sering jadi MVP game.",
      "M\u2013K: seri menang dan kalah. Selisih: game menang dikurangi game kalah.",
      "Sorotan: hanya laga penting yang disiarkan penuh, sisanya langsung tampil hasilnya. Matikan kalau mau menonton semuanya.",
    ],
  },
  {
    title: "Playoff liga",
    text: [
      "Angka #1 sampai #6 adalah peringkat klasemen. Yang kalah di babak 1 langsung tersingkir. Mulai babak 2, tim yang kalah di jalur atas masih dapat satu kesempatan lagi di jalur bawah.",
    ],
    table: {
      head: ["Babak", "Pertandingan"],
      rows: [
        ["1", "#3 lawan #6 dan #4 lawan #5 (Bo5). Yang kalah finis di peringkat 5\u2013\u20606."],
        ["2", "#1 lawan pemenang #4/#5, #2 lawan pemenang #3/#6 (Bo5)."],
        [
          "3",
          "Final atas, dan semifinal bawah antara dua tim yang kalah di babak 2 (Bo5). Kalah di bawah: peringkat 4.",
        ],
        ["4", "Final bawah (Bo7): yang kalah di final atas lawan pemenang semifinal bawah. Yang kalah peringkat 3."],
        ["5", "Grand final (Bo7): menentukan juara dan runner-up."],
      ],
    },
  },
  {
    title: "Kejuaraan Purnama",
    text: [
      "Dua finalis liga bertemu 6 tim undangan. Sistemnya gugur dua kali: sekali kalah turun ke jalur bawah, dua kali kalah tersingkir. Semua seri Bo5, kecuali grand final Bo7.",
      "Juara dan runner-up liga masing-masing melawan tim undangan dulu, di bagan yang berseberangan.",
    ],
    table: {
      head: ["Babak", "Pertandingan"],
      rows: [
        ["1", "Empat perempat final."],
        ["2", "Dua semifinal atas dan dua laga bawah. Kalah di bawah: peringkat 7\u2013\u20608."],
        ["3", "Dua laga bawah melawan tim yang kalah di semifinal atas. Yang kalah: peringkat 5\u2013\u20606."],
        ["4", "Final atas dan semifinal bawah. Kalah di semifinal bawah: peringkat 4."],
        ["5", "Final bawah. Yang kalah peringkat 3."],
        ["6", "Grand final."],
      ],
    },
  },
]

export const how = {
  title: "Cara main",
  intro: "Susun tim, ikuti musimnya, kejar purnama. Di bawah ini arti semua angka yang kamu lihat.",
  topics,
} as const
