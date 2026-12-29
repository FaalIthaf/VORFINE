import { AppInfoData, ChangelogRelease } from "../types";

export const DEFAULT_CHANGELOGS: ChangelogRelease[] = [
  {
    version: "1.0.0",
    date: "Desember 2026",
    isLatest: true,
    sections: [
      {
        id: "features-1.0.0",
        title: "Fitur Utama Rilis Perdana:",
        icon: "🚀",
        items: [
          {
            id: "feat-1.0.0-journal",
            tag: "New",
            description:
              "Jurnal Harian kalender dengan ringkasan Surplus & Defisit per hari serta Arus Kas bulanan.",
          },
          {
            id: "feat-1.0.0-budget",
            tag: "New",
            description:
              "Penganggaran Harian, Bulanan, dan Tahunan dengan reset otomatis setiap ganti hari serta indikator Terkendali, Siaga, dan Waspada!.",
          },
          {
            id: "feat-1.0.0-schedule",
            tag: "New",
            description:
              "Jadwal harian interaktif dengan pemilih waktu gulir (wheel picker), status Selesai, dan pengingat notifikasi lokal.",
          },
          {
            id: "feat-1.0.0-proof",
            tag: "New",
            description:
              "Lampiran bukti transaksi opsional menggunakan Kamera maupun Dokumen (PDF/Gambar).",
          },
          {
            id: "feat-1.0.0-cloud",
            tag: "New",
            description:
              "Multi-profil keuangan, autentikasi akun, dan sinkronisasi data via Supabase Cloud.",
          },
        ],
      },
      {
        id: "improvements-1.0.0",
        title: "Penyempurnaan Antarmuka:",
        icon: "✨",
        items: [
          {
            id: "imp-1.0.0-snackbar",
            tag: "Imp",
            description:
              "Pemberitahuan aplikasi modern menggunakan Snackbar global yang seragam di Android, iOS, dan Web.",
          },
          {
            id: "imp-1.0.0-profile",
            tag: "Imp",
            description:
              "Tampilan modal Akun & Profil yang lega dan nyaman digunakan pada layar ponsel.",
          },
          {
            id: "imp-1.0.0-scroll",
            tag: "Imp",
            description:
              "Daftar jadwal scrollable di Dashboard (maks. 4 tampil) & Halaman Jadwal (maks. 5 tampil), serta pengurutan otomatis jadwal selesai ke bawah.",
          },
        ],
      },
    ],
  },
];

export const DEFAULT_APP_INFO: AppInfoData = {
  appName: "VORFÍNE",
  version: "1.0.0",
  heroSubtitle:
    "Aplikasi pengelola keuangan pribadi dan jadwal aktivitas harian yang terpadu, ringan, dan mudah digunakan.",
  aboutDescription:
    "VORFÍNE membantu kamu memantau arus kas harian, menjaga pengeluaran agar tetap sesuai anggaran, serta menata rutinitas harian dengan pengingat tepat waktu dalam satu aplikasi.",
  advantages: [
    {
      id: "adv-1",
      icon: "✨",
      title: "Keuangan & Jadwal Terpadu",
      description:
        "Pantau pemasukan, pengeluaran, jurnal harian, anggaran, dan jadwal aktivitas dalam satu alur.",
    },
    {
      id: "adv-2",
      icon: "⚡",
      title: "Cepat & Responsif",
      description:
        "Antarmuka ringan dengan pembaruan otomatis real-time serta reset anggaran harian yang akurat.",
    },
    {
      id: "adv-3",
      icon: "🔒",
      title: "Aman & Tersinkronisasi",
      description:
        "Mendukung penyimpanan lokal offline dan sinkronisasi akun aman melalui Supabase Cloud.",
    },
    {
      id: "adv-4",
      icon: "🎨",
      title: "Desain Mobile Intuitif",
      description:
        "Tampilan bersih dengan indikator visual yang jelas, Snackbar modern, dan gestur yang nyaman.",
    },
  ],
  features: [
    {
      id: "feat-journal",
      title: "Jurnal Harian (Surplus & Defisit per hari)",
      icon: "calendar-outline",
    },
    {
      id: "feat-budget",
      title: "Penganggaran Harian, Bulanan & Tahunan (Auto-Reset Harian)",
      icon: "pie-chart-outline",
    },
    {
      id: "feat-alert",
      title: "Indikator Terkendali, Siaga & Waspada! dengan Notifikasi",
      icon: "alert-circle-outline",
    },
    {
      id: "feat-schedule",
      title: "Jadwal Harian & Pengingat Notifikasi Lokal",
      icon: "alarm-outline",
    },
    {
      id: "feat-proof",
      title: "Bukti Transaksi Opsional (Kamera & Dokumen)",
      icon: "document-attach-outline",
    },
    {
      id: "feat-profile",
      title: "Multi-Profil Keuangan & Sinkronisasi Cloud",
      icon: "people-outline",
    },
  ],
  changelogs: DEFAULT_CHANGELOGS,
};
