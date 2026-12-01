export interface MockTorrent {
  name: string;
  fileName: string;
  size: number;
  tracker: string;
  seeders: number;
  leechers: number;
  uploaded: number;
  reportedUploaded: number;
  uploadRate: number;
  active: boolean;
  seeding: boolean;
  completed: boolean;
  lastFailureTransient?: boolean;
  consecutiveFailures: number;
  announceCount: number;
}

export const MOCK_TORRENTS: MockTorrent[] = [
  {
    name: 'Galactic.Plumbers.S02E07.The.Clogged.Nebula.1080p.WEB.h264-WRENCH',
    fileName: 'Galactic.Plumbers.S02E07.1080p.WEB.h264-WRENCH.torrent',
    size: 1_825_361_920,
    tracker: 'https://tracker.bitsoup.yum/announce',
    seeders: 142,
    leechers: 38,
    uploaded: 5_637_144_576,
    reportedUploaded: 5_603_590_144,
    uploadRate: 524_288,
    active: true,
    seeding: true,
    completed: false,
    consecutiveFailures: 0,
    announceCount: 87,
  },
  {
    name: 'Quantum.Cats.2025.2160p.WEB-DL.DDP5.1.Atmos.DV.H.265-MEOW',
    fileName: 'Quantum.Cats.2025.2160p.WEB-DL.DDP5.1.Atmos.DV.H.265-MEOW.torrent',
    size: 18_253_611_008,
    tracker: 'https://tracker.bitsoup.yum/announce',
    seeders: 312,
    leechers: 67,
    uploaded: 36_507_222_016,
    reportedUploaded: 36_507_222_016,
    uploadRate: 0,
    active: false,
    seeding: false,
    completed: true,
    consecutiveFailures: 0,
    announceCount: 423,
  },
  {
    name: 'Murder.Bongos.S01E03.720p.AMZN.WEB-DL.DDP5.1.H.264-BONK',
    fileName: 'Murder.Bongos.S01E03.720p.AMZN.WEB-DL.DDP5.1.H.264-BONK.torrent',
    size: 3_221_225_472,
    tracker: 'https://tracker.bitsoup.yum/announce',
    seeders: 89,
    leechers: 214,
    uploaded: 12_884_901_888,
    reportedUploaded: 12_851_347_456,
    uploadRate: 786_432,
    active: true,
    seeding: true,
    completed: false,
    consecutiveFailures: 0,
    announceCount: 156,
  },
  {
    name: 'Raccoons.in.Space.2024.1080p.BluRay.x264-TRASHPANDA',
    fileName: 'Raccoons.in.Space.2024.1080p.BluRay.x264-TRASHPANDA.torrent',
    size: 9_663_676_416,
    tracker: 'https://tracker.pixeldust.io/announce',
    seeders: 1_847,
    leechers: 523,
    uploaded: 8_589_934_592,
    reportedUploaded: 8_556_380_160,
    uploadRate: 393_216,
    active: true,
    seeding: true,
    completed: false,
    consecutiveFailures: 0,
    announceCount: 312,
  },
  {
    name: 'Invisible.Llamas.S03E01.The.Vanishing.1080p.WEB.h264-SPIT',
    fileName: 'Invisible.Llamas.S03E01.1080p.WEB.h264-SPIT.torrent',
    size: 2_415_919_104,
    tracker: 'https://tracker.pixeldust.io/announce',
    seeders: 45,
    leechers: 0,
    uploaded: 1_207_959_552,
    reportedUploaded: 1_207_959_552,
    uploadRate: 0,
    active: true,
    seeding: true,
    completed: false,
    consecutiveFailures: 0,
    announceCount: 64,
  },
  {
    name: 'Toaster.Revolution.S05E12.Final.720p.WEB-DL.DDP5.1.H.264-CRISPY',
    fileName: 'Toaster.Revolution.S05E12.Final.720p.WEB-DL.DDP5.1.H.264-CRISPY.torrent',
    size: 1_610_612_736,
    tracker: 'https://tracker.pixeldust.io/announce',
    seeders: 0,
    leechers: 0,
    uploaded: 0,
    reportedUploaded: 0,
    uploadRate: 0,
    active: false,
    seeding: false,
    completed: false,
    lastFailureTransient: false,
    consecutiveFailures: 3,
    announceCount: 5,
  },
];
