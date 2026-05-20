const prod2Tracks = [
  ["cykablyat", "СУКА БЛЯТЬ", "2026-05-10T14:11:19Z", 16, "https://i1.sndcdn.com/artworks-z82aoXQv6EEEbKRy-w0cMWw-t500x500.jpg", "https://soundcloud.com/immigreproduction2/cykablyat"],
  ["fxximmigreprod", "FXXK IMMIGRE PROD", "2026-05-10T02:05:38Z", 20, "https://i1.sndcdn.com/artworks-yvqDPpD6EMyWFLMF-peJw0w-t500x500.png", "https://soundcloud.com/immigreproduction2/fxximmigreprod"],
  ["lps2", "LPS 2", "2026-05-07T13:09:08Z", 18, "https://i1.sndcdn.com/artworks-YR2fnmo5Fh9obOtB-PFTOcA-t500x500.jpg", "https://soundcloud.com/immigreproduction2/lps2"],
  ["lofi-aeem-2026-remix-8", "LOFI AEEM (2026 REMIX)", "2026-05-04T23:10:20Z", 10, "https://i1.sndcdn.com/artworks-wEV9Ocu8JlDe0C59-sxhyXg-t500x500.png", "https://soundcloud.com/immigreproduction2/lofi-aeem-2026-remix-8"],
  ["epic-aeem-2026-remix-1", "EPIC AEEM (2026 REMIX)", "2026-05-04T23:10:20Z", 6, "https://i1.sndcdn.com/artworks-KQD4rcbmOMr50N8X-nfZByg-t500x500.jpg", "https://soundcloud.com/immigreproduction2/epic-aeem-2026-remix-1"],
  ["k-kom-kanet-2026-remix-3", "K Kom Kanet (2026 REMIX)", "2026-05-04T23:10:20Z", 3, "https://i1.sndcdn.com/artworks-wEV9Ocu8JlDe0C59-sxhyXg-t500x500.png", "https://soundcloud.com/immigreproduction2/k-kom-kanet-2026-remix-3"],
  ["ouga-ouga-remix-2026-6", "OUGA OUGA (REMIX 2026)", "2026-05-04T23:10:20Z", 2, "https://i1.sndcdn.com/artworks-wEV9Ocu8JlDe0C59-sxhyXg-t500x500.png", "https://soundcloud.com/immigreproduction2/ouga-ouga-remix-2026-6"],
  ["sup_nono-outrun-2026-remix-2", "Sup_NoNo OutRun (2026 REMIX)", "2026-05-04T23:10:20Z", 5, "https://i1.sndcdn.com/artworks-wEV9Ocu8JlDe0C59-sxhyXg-t500x500.png", "https://soundcloud.com/immigreproduction2/sup_nono-outrun-2026-remix-2"],
  ["bande-de-merde-2026-remix-7", "Bande De Merde (2026 REMIX)", "2026-05-04T23:10:20Z", 1, "https://i1.sndcdn.com/artworks-wEV9Ocu8JlDe0C59-sxhyXg-t500x500.png", "https://soundcloud.com/immigreproduction2/bande-de-merde-2026-remix-7"],
  ["lps-2026-remix-10", "LPS (2026 REMIX)", "2026-05-04T23:10:20Z", 0, "https://i1.sndcdn.com/artworks-wEV9Ocu8JlDe0C59-sxhyXg-t500x500.png", "https://soundcloud.com/immigreproduction2/lps-2026-remix-10"],
  ["fafanou-grosse-merde-2026-remix-5", "Fafanou grosse merde (2026 REMIX)", "2026-05-04T23:10:20Z", 2, "https://i1.sndcdn.com/artworks-wEV9Ocu8JlDe0C59-sxhyXg-t500x500.png", "https://soundcloud.com/immigreproduction2/fafanou-grosse-merde-2026-remix-5"],
  ["synthwave-aeem2026-remix-4", "SYNTHWAVE AEEM (2026 REMIX)", "2026-05-04T23:10:20Z", 5, "https://i1.sndcdn.com/artworks-wEV9Ocu8JlDe0C59-sxhyXg-t500x500.png", "https://soundcloud.com/immigreproduction2/synthwave-aeem2026-remix-4"],
  ["le-bar-dansant-2026-remix-9", "Le Bar Dansant (2026 REMIX)", "2026-05-04T23:10:20Z", 4, "https://i1.sndcdn.com/artworks-wEV9Ocu8JlDe0C59-sxhyXg-t500x500.png", "https://soundcloud.com/immigreproduction2/le-bar-dansant-2026-remix-9"],
  ["laissez-nous", "Laissez-nous", "2025-11-16T18:35:25Z", 16, "https://i1.sndcdn.com/artworks-i3Y0GzUfUa88HIAL-LjsRUw-t500x500.png", "https://soundcloud.com/immigreproduction2/laissez-nous"],
  ["ouga-x-revive", "OUGA x REVIVE", "2025-06-08T01:42:00Z", 98, "https://i1.sndcdn.com/artworks-qCiXAVEWyCAe5yp7-7ZQhCg-t500x500.jpg", "https://soundcloud.com/immigreproduction2/ouga-x-revive"],
  ["ne-me-ban-pas-encore-2", "Ne me ban pas encore", "2025-05-13T19:35:18Z", 105, "https://i1.sndcdn.com/artworks-x9qr1g0F4mI48ntj-m3lAGg-t500x500.jpg", "https://soundcloud.com/immigreproduction2/ne-me-ban-pas-encore-2"],
  ["danse-commekafka-4", "Danse Comme Kafka", "2025-05-13T19:35:14Z", 106, "https://i1.sndcdn.com/artworks-x9qr1g0F4mI48ntj-m3lAGg-t500x500.jpg", "https://soundcloud.com/immigreproduction2/danse-commekafka-4"],
  ["boris-5", "Boris", "2025-05-13T19:32:18Z", 90, "https://i1.sndcdn.com/artworks-x9qr1g0F4mI48ntj-m3lAGg-t500x500.jpg", "https://soundcloud.com/immigreproduction2/boris-5"],
  ["cest-la-fin-9", "C'est la fin", "2025-05-13T19:32:14Z", 61, "https://i1.sndcdn.com/artworks-x9qr1g0F4mI48ntj-m3lAGg-t500x500.jpg", "https://soundcloud.com/immigreproduction2/cest-la-fin-9"],
  ["son-envie-de-rager-12", "Son envie de rager", "2025-05-13T19:32:09Z", 77, "https://i1.sndcdn.com/artworks-x9qr1g0F4mI48ntj-m3lAGg-t500x500.jpg", "https://soundcloud.com/immigreproduction2/son-envie-de-rager-12"],
  ["kithmupbuopggo-zhyrxsotzziet-kitzhyrx-ngapzhosotsote-7", "꒒ꂦꀤꈤ ꍟꌗ꓄ ꒒ꍟ ꉣꍏꌗꌗé", "2025-05-13T19:32:04Z", 84, "https://i1.sndcdn.com/artworks-x9qr1g0F4mI48ntj-m3lAGg-t500x500.jpg", "https://soundcloud.com/immigreproduction2/kithmupbuopggo-zhyrxsotzziet-kitzhyrx-ngapzhosotsote-7"],
  ["balance-ton-keur-6", "Balance Ton Keur", "2025-05-13T19:31:59Z", 76, "https://i1.sndcdn.com/artworks-x9qr1g0F4mI48ntj-m3lAGg-t500x500.jpg", "https://soundcloud.com/immigreproduction2/balance-ton-keur-6"],
  ["loiseau-de-nuit-3", "L'oiseau de nuit", "2025-05-13T19:31:55Z", 106, "https://i1.sndcdn.com/artworks-x9qr1g0F4mI48ntj-m3lAGg-t500x500.jpg", "https://soundcloud.com/immigreproduction2/loiseau-de-nuit-3"],
  ["la-commu-de-kafka-11", "La commu de Kafka", "2025-05-13T19:31:50Z", 57, "https://i1.sndcdn.com/artworks-x9qr1g0F4mI48ntj-m3lAGg-t500x500.jpg", "https://soundcloud.com/immigreproduction2/la-commu-de-kafka-11"],
  ["le-prelude-delzen-10", "Le prélude d'Elzen", "2025-05-13T19:31:46Z", 38, "https://i1.sndcdn.com/artworks-x9qr1g0F4mI48ntj-m3lAGg-t500x500.jpg", "https://soundcloud.com/immigreproduction2/le-prelude-delzen-10"],
  ["kithmupbuopggo-zhyrxsotzziet-kitzhyrx-ngapzhosotsote-nzythmupggouopsot-13", "꒒ꂦꀤꈤ ꍟꌗ꓄ ꒒ꍟ ꉣꍏꌗꌗé (ꌃꂦꈤꀎꌗ)", "2025-05-13T19:31:42Z", 61, "https://i1.sndcdn.com/artworks-x9qr1g0F4mI48ntj-m3lAGg-t500x500.jpg", "https://soundcloud.com/immigreproduction2/kithmupbuopggo-zhyrxsotzziet-kitzhyrx-ngapzhosotsote-nzythmupggouopsot-13"],
  ["roulette-all-1", "Roulette All", "2025-05-13T19:31:37Z", 55, "https://i1.sndcdn.com/artworks-x9qr1g0F4mI48ntj-m3lAGg-t500x500.jpg", "https://soundcloud.com/immigreproduction2/roulette-all-1"],
  ["kafka", "Kafka", "2025-05-13T19:31:31Z", 50, "https://i1.sndcdn.com/artworks-x9qr1g0F4mI48ntj-m3lAGg-t500x500.jpg", "https://soundcloud.com/immigreproduction2/kafka"],
].map(([id, title, date, plays, artwork, srcUrl]) => ({
  id,
  title,
  tag: "prod-2",
  account: "Immigré Production 2",
  accountNumber: 2,
  activeUploadAccount: true,
  date,
  plays,
  note: "Upload Immigré Production 2.",
  artwork,
  src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(srcUrl)}&color=%23e4572e&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false`,
}));

const prod1Tracks = [
  ["alerte-k", "Alerte K", "2025-02-28T15:13:41Z", 16, "https://i1.sndcdn.com/artworks-2zVetFPNUMd5DPSV-1mqSTw-t500x500.png", "https://soundcloud.com/immigreproduction/alerte-k"],
  ["team-sexe-speed-lo-fi-beats", "Team SEXE (speed lo-fi beats)", "2025-02-28T15:12:28Z", 12, "https://i1.sndcdn.com/artworks-TjzmLonko8DUxXYc-yuNxHQ-t500x500.jpg", "https://soundcloud.com/immigreproduction/team-sexe-speed-lo-fi-beats"],
  ["k-kom-kanet-chill-lo-fi", "K Kom Kanet (chill lo-fi)", "2025-02-28T14:59:08Z", 11, "https://i1.sndcdn.com/artworks-fSdRfrH6BhhzsMXY-gwtqiw-t500x500.jpg", "https://soundcloud.com/immigreproduction/k-kom-kanet-chill-lo-fi"],
  ["ouga-sexe-chill-beats", "OUGA SEXE (chill beats)", "2025-02-28T14:37:50Z", 6, "https://i1.sndcdn.com/artworks-XNNXTBq2BsHPZpFy-7JCVfg-t500x500.png", "https://soundcloud.com/immigreproduction/ouga-sexe-chill-beats"],
  ["aeem-lo-fi", "AEEM (lo-fi)", "2025-02-28T14:22:01Z", 5, "https://i1.sndcdn.com/artworks-0gp0vv9zYY7dArcb-j227gw-t500x500.jpg", "https://soundcloud.com/immigreproduction/aeem-lo-fi"],
  ["sup_nono-sad-lo-fi", "Sup_NoNo (sad lo-fi)", "2025-02-28T14:20:56Z", 2, "https://i1.sndcdn.com/artworks-WLoNOmQ52Pu1iJnD-X0Vcuw-t500x500.png", "https://soundcloud.com/immigreproduction/sup_nono-sad-lo-fi"],
  ["chabulous-disco-funk", "Chabulous (Disco Funk)", "2025-02-20T15:08:08Z", 4, "https://i1.sndcdn.com/artworks-yxAKB5puOBzUN5eH-InrQaQ-t500x500.jpg", "https://soundcloud.com/immigreproduction/chabulous-disco-funk"],
  ["chabulous-bonus-disco-funk", "Chabulous [BONUS] (Disco Funk)", "2025-02-20T15:07:09Z", 9, "https://i1.sndcdn.com/artworks-1Nd3gxXpeo9C4BZr-OKt0zQ-t500x500.jpg", "https://soundcloud.com/immigreproduction/chabulous-bonus-disco-funk"],
  ["jebaited-cbp-2077", "Jebaited (CBP 2077)", "2025-02-18T21:27:31Z", 7, "https://i1.sndcdn.com/artworks-r8L4mLb91zWtxGWe-Rr9JxQ-t500x500.png", "https://soundcloud.com/immigreproduction/jebaited-cbp-2077"],
  ["les-farlel-boys", "Les Farlel Boys", "2025-01-24T01:10:01Z", 5, "https://i1.sndcdn.com/artworks-YTKPzJtA6RSlQA5a-SqPYzw-t500x500.png", "https://soundcloud.com/immigreproduction/les-farlel-boys"],
  ["farvintage", "Farvintage", "2025-01-21T14:36:44Z", 8, "https://i1.sndcdn.com/artworks-b33WQ6iNzkQE573A-xIL73Q-t500x500.jpg", "https://soundcloud.com/immigreproduction/farvintage"],
  ["immigre-prod-farincroyable", "FarIncroyable", "2025-01-13T07:43:07Z", 13, "https://i1.sndcdn.com/artworks-KczGHaNuu87TNzVD-Nlyzxg-t500x500.png", "https://soundcloud.com/immigreproduction/immigre-prod-farincroyable"],
  ["loui-de-djidji", "Loui De Djidji", "2024-12-18T04:18:19Z", 2, "https://i1.sndcdn.com/artworks-AxzKU3Tn1L8ckrt7-qrWfZQ-t500x500.png", "https://soundcloud.com/immigreproduction/loui-de-djidji"],
  ["faroriginal", "FarOriginal", "2024-12-09T23:52:46Z", 4, "https://i1.sndcdn.com/artworks-lZ9shcCxSWHeHZ6i-7UO04A-t500x500.jpg", "https://soundcloud.com/immigreproduction/faroriginal"],
  ["swoctte3bpy2", "ファファヌーはクソだ", "2024-12-09T23:51:47Z", 7, "https://i1.sndcdn.com/artworks-wGACwHeTczZxziwk-hqJ3PA-t500x500.jpg", "https://soundcloud.com/immigreproduction/swoctte3bpy2"],
  ["fafanou-grosse-merde-pop-punk-bonus", "FaFaNou grosse merde (Pop Punk) [BONUS]", "2024-12-08T01:53:02Z", 11, "https://i1.sndcdn.com/artworks-dBwJ52HGRzwKNjum-YPQCAg-t500x500.png", "https://soundcloud.com/immigreproduction/fafanou-grosse-merde-pop-punk-bonus"],
  ["fafanou-grosse-merde-pop-punk", "FaFaNou Grosse Merde (Pop Punk)", "2024-12-08T01:35:52Z", 9, "https://i1.sndcdn.com/artworks-0GTeT6ywkfh50LXQ-zIgzCQ-t500x500.png", "https://soundcloud.com/immigreproduction/fafanou-grosse-merde-pop-punk"],
  ["aeem-x-k-kom-kanet-metal", "AEEM x K Kom Kanet (Metal)", "2024-12-07T02:20:04Z", 12, "https://i1.sndcdn.com/artworks-6nELYX7h2p6g7E29-lnAevA-t500x500.png", "https://soundcloud.com/immigreproduction/aeem-x-k-kom-kanet-metal"],
  ["louis-de-djidji-dnb", "Louis De Djidji (DnB)", "2024-12-07T01:46:51Z", 10, "https://i1.sndcdn.com/artworks-3rpXjf2LoHrmXpMX-1eLNyQ-t500x500.jpg", "https://soundcloud.com/immigreproduction/louis-de-djidji-dnb"],
  ["sup_nono-bonus-song", "Sup_NoNo [BONUS SONG]", "2024-12-06T03:49:38Z", 19, "https://i1.sndcdn.com/artworks-HsIuSAN1zKHbqudc-gCQn8g-t500x500.png", "https://soundcloud.com/immigreproduction/sup_nono-bonus-song"],
  ["dankeschon", "DANKESCHON", "2024-09-23T06:55:54Z", 10, "https://i1.sndcdn.com/artworks-dg2dW2ceJziPkUNg-oLpJwQ-t500x500.jpg", "https://soundcloud.com/immigreproduction/dankeschon"],
  ["le-bar-dansant-liquid-dnb", "Le Bar Dansant (Liquid DnB)", "2024-09-04T01:43:38Z", 20, "https://i1.sndcdn.com/artworks-kf6iLq9Ep3NGX00L-n7XACg-t500x500.jpg", "https://soundcloud.com/immigreproduction/le-bar-dansant-liquid-dnb"],
  ["k-kom-kanet-vintage-50s", "K Kom Kanet (Vintage 50's)", "2024-09-03T19:22:52Z", 17, "https://i1.sndcdn.com/artworks-UUrEDafrzC5Pelrz-Y8ldtg-t500x500.jpg", "https://soundcloud.com/immigreproduction/k-kom-kanet-vintage-50s"],
  ["sup_nono-concerto", "Sup_NoNo (Concerto)", "2024-09-01T22:41:40Z", 16, "https://i1.sndcdn.com/artworks-0wen3w8NF66Z2h0E-dlxGJg-t500x500.jpg", "https://soundcloud.com/immigreproduction/sup_nono-concerto"],
  ["revive-x-ouga-sexe", "REVIVE x OUGA SEXE", "2024-08-14T23:50:56Z", 12, "https://i1.sndcdn.com/artworks-GxbqyQNsLhY0CMyf-yZo8cQ-t500x500.jpg", "https://soundcloud.com/immigreproduction/revive-x-ouga-sexe"],
  ["lps", "LPS", "2024-07-24T11:46:21Z", 29, "https://i1.sndcdn.com/artworks-MdKFeM8adCkOaUPV-UL3tEw-t500x500.jpg", "https://soundcloud.com/immigreproduction/lps"],
  ["loutre_polimerde", "Loutre_Polimerde", "2024-07-20T17:36:02Z", 21, "https://i1.sndcdn.com/artworks-AqPq0Va1sKreiAia-QGQRuA-t500x500.jpg", "https://soundcloud.com/immigreproduction/loutre_polimerde"],
  ["fafanou-grosse-merde", "FaFaNou grosse merde", "2024-07-20T17:12:12Z", 20, "https://i1.sndcdn.com/artworks-z1ldTlm4BrTVpT0d-VVH62g-t500x500.jpg", "https://soundcloud.com/immigreproduction/fafanou-grosse-merde"],
  ["sup_nono-banjo-bluegrass", "Sup_NoNo (Banjo Bluegrass)", "2024-07-05T11:20:13Z", 15, "https://i1.sndcdn.com/artworks-Iea7dlmMPxXXDojI-yEMBQg-t500x500.jpg", "https://soundcloud.com/immigreproduction/sup_nono-banjo-bluegrass"],
  ["catenbouch1koin", "Catenbouch1koin", "2024-07-02T13:07:20Z", 14, "https://i1.sndcdn.com/artworks-dWQnWnOZqD2aS3uy-SnW18w-t500x500.jpg", "https://soundcloud.com/immigreproduction/catenbouch1koin"],
  ["aeem-x-k-kom-kanet-1", "AEEM x K Kom Kanet", "2024-07-01T14:23:29Z", 11, "https://i1.sndcdn.com/artworks-NeXNp86Zpxk5FjsK-OREeHA-t500x500.jpg", "https://soundcloud.com/immigreproduction/aeem-x-k-kom-kanet-1"],
  ["k-kom-kanet-minimal-techno", "K Kom Kanet (Minimal Techno)", "2024-07-01T13:16:18Z", 16, "https://i1.sndcdn.com/artworks-FQuV6hBSHsfkqDoq-SQ4BAA-t500x500.jpg", "https://soundcloud.com/immigreproduction/k-kom-kanet-minimal-techno"],
  ["pommade-dnb-bonus-song", "Pommade (DnB) [BONUS SONG]", "2024-07-01T12:49:25Z", 29, "https://i1.sndcdn.com/artworks-WjJ3ccOnlczRXVaW-2zZytg-t500x500.jpg", "https://soundcloud.com/immigreproduction/pommade-dnb-bonus-song"],
  ["kieffer-bonus", "Kieffer [BONUS SONG]", "2024-06-29T15:48:31Z", 18, "https://i1.sndcdn.com/artworks-AzCGlryG2U5jmHSi-ZszFug-t500x500.jpg", "https://soundcloud.com/immigreproduction/kieffer-bonus"],
  ["revive", "REVIVE", "2024-06-29T03:18:13Z", 15, "https://i1.sndcdn.com/artworks-oZXD0s9AulS8kXhB-9M5aJg-t500x500.jpg", "https://soundcloud.com/immigreproduction/revive"],
  ["aeem-epic-version", "AEEM (Epic Version)", "2024-06-28T19:23:56Z", 22, "https://i1.sndcdn.com/artworks-Mp9ECulRfzR4tcgh-ZDSNFw-t500x500.jpg", "https://soundcloud.com/immigreproduction/aeem-epic-version"],
  ["bande-de-merdes", "BANDE DE MERDES", "2024-06-28T15:42:28Z", 9, "https://i1.sndcdn.com/artworks-mv7oKvE8tzwojNAz-2zXpvg-t500x500.jpg", "https://soundcloud.com/immigreproduction/bande-de-merdes"],
  ["sky-james", "Sky James", "2024-06-28T15:14:34Z", 11, "https://i1.sndcdn.com/artworks-FQxSWVTQ4zN04Ujn-sMCvzA-t500x500.jpg", "https://soundcloud.com/immigreproduction/sky-james"],
  ["ouga-ouga-saloon", "OUGA OUGA (Saloon)", "2024-06-27T18:23:18Z", 11, "https://i1.sndcdn.com/artworks-1GEFHz12FFgaDuCp-8bbB6Q-t500x500.jpg", "https://soundcloud.com/immigreproduction/ouga-ouga-saloon"],
  ["k-kom-kanet-dubstep", "K Kom Kanet (Dubstep)", "2024-06-27T18:20:49Z", 11, "https://i1.sndcdn.com/artworks-fVdRbEjtYwl1mXda-ZG0J0A-t500x500.jpg", "https://soundcloud.com/immigreproduction/k-kom-kanet-dubstep"],
  ["k-kom-kanet-dubstep-remix", "K Kom Kanet (Dubstep Remix)", "2024-06-27T18:20:19Z", 10, "https://i1.sndcdn.com/artworks-WAW93TPHYyZ28DFD-8MHTZA-t500x500.jpg", "https://soundcloud.com/immigreproduction/k-kom-kanet-dubstep-remix"],
  ["ouga-sexe", "OUGA SEXE", "2024-06-27T18:18:34Z", 14, "https://i1.sndcdn.com/artworks-ey2aVMHDvbWdJgXT-yXzXqA-t500x500.jpg", "https://soundcloud.com/immigreproduction/ouga-sexe"],
  ["le-bar-dansant", "Le Bar Dansant", "2024-06-27T18:12:07Z", 48, "https://i1.sndcdn.com/artworks-wtAZFFB5K39bHVaC-u7jNdw-t500x500.jpg", "https://soundcloud.com/immigreproduction/le-bar-dansant"],
  ["sup_nono-lullaby", "Sup_NoNo (Lullaby)", "2024-06-27T17:55:07Z", 15, "https://i1.sndcdn.com/artworks-WmJcxIbbJ1gaoPHU-gvfezw-t500x500.jpg", "https://soundcloud.com/immigreproduction/sup_nono-lullaby"],
  ["aeem-x-k-kom-kanet", "AEEM x K Kom Kanet", "2024-06-27T17:53:11Z", 22, "https://i1.sndcdn.com/artworks-c1OR0i6WH0wQGfkX-OlvaFQ-t500x500.png", "https://soundcloud.com/immigreproduction/aeem-x-k-kom-kanet"],
  ["sup_nono-outrun", "Sup_NoNo (Outrun)", "2024-06-27T17:32:34Z", 8, "https://i1.sndcdn.com/artworks-qMtTZ4fSrVte8p9z-4o2HTQ-t500x500.jpg", "https://soundcloud.com/immigreproduction/sup_nono-outrun"],
  ["aeem-lo-fi-style", "AEEM (Lo-Fi Style)", "2024-06-27T17:30:48Z", 11, "https://i1.sndcdn.com/artworks-0xudscYs6qQ1NJ3s-oD1jUw-t500x500.jpg", "https://soundcloud.com/immigreproduction/aeem-lo-fi-style"],
  ["kkjdf-dnb", "KKJDF (DnB)", "2024-06-27T17:29:25Z", 7, "https://i1.sndcdn.com/artworks-Ih9qCiI1D8SMGJcm-9MoimA-t500x500.jpg", "https://soundcloud.com/immigreproduction/kkjdf-dnb"],
  ["baltrinke", "BALTRINK (DnB)", "2024-06-27T17:28:37Z", 7, "https://i1.sndcdn.com/artworks-Q4ZaePGqjN74sEDn-pFHbVA-t500x500.jpg", "https://soundcloud.com/immigreproduction/baltrinke"],
  ["k-kom-kanet-synthwave", "K Kom Kanet (Synthwave)", "2024-06-27T17:26:37Z", 11, "https://i1.sndcdn.com/artworks-aXTefyv7KHLqtJCN-2ggwJw-t500x500.jpg", "https://soundcloud.com/immigreproduction/k-kom-kanet-synthwave"],
  ["aeem-new-orlean-jazz", "AEEM (New Orlean Jazz)", "2024-06-27T17:25:50Z", 11, "https://i1.sndcdn.com/artworks-TrRieEz5RNIpTR6E-mXGPxg-t500x500.jpg", "https://soundcloud.com/immigreproduction/aeem-new-orlean-jazz"],
  ["aeem-synthwave", "AEEM (Synthwave)", "2024-06-27T17:25:27Z", 8, "https://i1.sndcdn.com/artworks-1cQt7J1U3fC3XnDF-Mza7fA-t500x500.jpg", "https://soundcloud.com/immigreproduction/aeem-synthwave"],
  ["mellow", "MELLOW", "2024-06-27T17:24:06Z", 10, "https://i1.sndcdn.com/artworks-JTQlLVCwqd25GNG6-RPZZug-t500x500.jpg", "https://soundcloud.com/immigreproduction/mellow"],
  ["team-sexe-gay-lgbt-entiere", "TEAM SEXE Gay Lgbt ENTIERE", "2024-06-27T17:23:38Z", 22, "https://i1.sndcdn.com/artworks-kgAcwYKb1EJuJsIK-0OjrOg-t500x500.jpg", "https://soundcloud.com/immigreproduction/team-sexe-gay-lgbt-entiere"],
].map(([id, title, date, plays, artwork, srcUrl]) => ({
  id,
  title,
  tag: "prod-1",
  account: "Immigré Production",
  accountNumber: 1,
  activeUploadAccount: false,
  date,
  plays,
  note: "Upload Immigré Production 1.",
  artwork,
  src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(srcUrl)}&color=%23e4572e&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false`,
}));

let tracks = [...prod2Tracks, ...prod1Tracks];

const albums = [
  {
    title: "Kronikes Anciennes",
    year: "Album",
    url: "https://soundcloud.com/immigreproduction2/sets/kronikes-anciennes",
    artwork: "https://i1.sndcdn.com/artworks-x9qr1g0F4mI48ntj-m3lAGg-t500x500.jpg",
    description: "Vraie playlist SoundCloud des anciens titres.",
    accent: "green",
    tracks: ["Le prélude d'Elzen", "La commu de Kafka", "Son envie de rager", "Roulette All", "Ne me ban pas encore"],
  },
  {
    title: "Summer Mix 2026",
    year: "2026",
    url: "https://soundcloud.com/immigreproduction2/sets/summer-mix-2026",
    artwork: "https://i1.sndcdn.com/artworks-KQD4rcbmOMr50N8X-nfZByg-t500x500.jpg",
    description: "Vraie playlist SoundCloud pour les remixes 2026 et les sorties estivales.",
    accent: "orange",
    tracks: ["EPIC AEEM (2026 REMIX)", "Sup_NoNo OutRun (2026 REMIX)", "K Kom Kanet (2026 REMIX)", "SYNTHWAVE AEEM (2026 REMIX)", "Fafanou grosse merde (2026 REMIX)"],
  },
];

const defaultProducts = [
  { name: "Kronikes Anciennes album", kind: "Kronikes Anciennes", price: "24,99 EUR", image: "assets/kronikesanciennes/kronikes-1.png", description: "Merch Kronikes Anciennes, quantité limitée exclusive." },
  { name: "Kronikes Anciennes t-shirt", kind: "Kronikes Anciennes", price: "49,99 EUR", image: "assets/kronikesanciennes/kronikes-2.png", description: "Merch Kronikes Anciennes, quantité limitée exclusive." },
  { name: "Kronikes Anciennes hoodie", kind: "Kronikes Anciennes", price: "89,99 EUR", image: "assets/kronikesanciennes/kronikes-3.png", description: "Merch Kronikes Anciennes, quantité limitée exclusive." },
  { name: "Kronikes Anciennes mug", kind: "Kronikes Anciennes", price: "19,99 EUR", image: "assets/kronikesanciennes/kronikes-4.png", description: "Merch Kronikes Anciennes, quantité limitée exclusive." },
  { name: "Kronikes Anciennes édition", kind: "Kronikes Anciennes", price: "34,99 EUR", image: "assets/kronikesanciennes/kronikes-5.png", description: "Merch Kronikes Anciennes, quantité limitée exclusive." },
  { name: "Summer Mix 2026 album", kind: "Album", price: "24,99 EUR", image: "assets/merch/merch-1.png", description: "album immigré prod" },
  { name: "T-shirt Immigré Prod", kind: "Merch", price: "39,99 EUR", image: "assets/merch/merch-2.png", description: "t-shirt immigré prod" },
  { name: "Hoodie Immigré Prod", kind: "Merch", price: "79,99 EUR", image: "assets/merch/merch-3.png", description: "hoodie immigré prod" },
  { name: "Mug Immigré Prod", kind: "Merch", price: "14,99 EUR", image: "assets/merch/merch-4.png", description: "mug immigré prod" },
  { name: "T-shirt Immigré Prod", kind: "Merch", price: "39,99 EUR", image: "assets/merch/merch-5.png", description: "t-shirt immigré prod" },
  { name: "Hoodie Immigré Prod", kind: "Merch", price: "79,99 EUR", image: "assets/merch/merch-6.png", description: "hoodie immigré prod" },
  { name: "Mug Immigré Prod", kind: "Merch", price: "14,99 EUR", image: "assets/merch/merch-7.png", description: "mug immigré prod" },
  { name: "T-shirt Immigré Prod", kind: "Merch", price: "39,99 EUR", image: "assets/merch/merch-8.png", description: "t-shirt immigré prod" },
  { name: "Hoodie Immigré Prod", kind: "Merch", price: "79,99 EUR", image: "assets/merch/merch-9.png", description: "hoodie immigré prod" },
  { name: "Mug Immigré Prod", kind: "Merch", price: "14,99 EUR", image: "assets/merch/merch-10.png", description: "mug immigré prod" },
  { name: "T-shirt Immigré Prod", kind: "Merch", price: "39,99 EUR", image: "assets/merch/merch-11.png", description: "t-shirt immigré prod" },
];

let products = structuredClone(defaultProducts);
let adminUsername = sessionStorage.getItem("immigre-admin-user") || "";
let adminPassword = sessionStorage.getItem("immigre-admin-password") || "";

const pages = document.querySelectorAll(".page-view");
const navButtons = document.querySelectorAll("[data-page]");
const navLinks = document.querySelectorAll(".nav-link");
const trackGrid = document.querySelector("#trackGrid");
const albumGrid = document.querySelector("#albumGrid");
const newTracksGrid = document.querySelector("#newTracksGrid");
const randomTrack = document.querySelector("#randomTrack");
const randomButton = document.querySelector("#randomButton");
const shuffleCover = document.querySelector("#shuffleCover");
const shuffleCount = document.querySelector("#shuffleCount");
const heroTrackCount = document.querySelector("#heroTrackCount");
const heroAlbumCount = document.querySelector("#heroAlbumCount");
const heroClipCount = document.querySelector("#heroClipCount");
const catalogTitle = document.querySelector("#catalogTitle");
const catalogTabs = document.querySelectorAll(".catalog-tab");
const catalogViews = document.querySelectorAll(".catalog-view");
const sortSelect = document.querySelector("#sortSelect");
const radioNow = document.querySelector("#radioNow");
const radioRandomPlay = document.querySelector("#radioRandomPlay");
const radioRandomPrev = document.querySelector("#radioRandomPrev");
const radioRandomNext = document.querySelector("#radioRandomNext");
const radioRandomPlayer = document.querySelector("#radioRandomPlayer");
const radioVolume = document.querySelector("#radioVolume");
const radioRequestForm = document.querySelector("#radioRequestForm");
const radioPseudo = document.querySelector("#radioPseudo");
const radioUrl = document.querySelector("#radioUrl");
const radioQueueActivate = document.querySelector("#radioQueueActivate");
const radioQueueNext = document.querySelector("#radioQueueNext");
const radioQueuePlayer = document.querySelector("#radioQueuePlayer");
const radioQueue = document.querySelector("#radioQueue");
const obsRadioTitle = document.querySelector("#obsRadioTitle");
const obsRadioRequester = document.querySelector("#obsRadioRequester");
const obsRadioList = document.querySelector("#obsRadioList");
const obsRadioAudio = document.querySelector("#obsRadioAudio");
const productGrid = document.querySelector("#productGrid");
const cartCount = document.querySelector("#cartCount");
const emptyCart = document.querySelector("#emptyCart");
const clipSlots = document.querySelectorAll(".clip-slot");
const themeToggle = document.querySelector("#themeToggle");
const themeLabel = document.querySelector("#themeLabel");
const checkoutForm = document.querySelector("#checkoutForm");
const paymentForm = document.querySelector("#paymentForm");
const checkoutResult = document.querySelector("#checkoutResult");
const paymentFailVideo = document.querySelector("#paymentFailVideo");
const cartItems = document.querySelector("#cartItems");
const cartSubtotal = document.querySelector("#cartSubtotal");
const cartTotal = document.querySelector("#cartTotal");
const paymentItems = document.querySelector("#paymentItems");
const paymentTotal = document.querySelector("#paymentTotal");
const cardPaymentFields = document.querySelector("#cardPaymentFields");
const lpsPaymentFields = document.querySelector("#lpsPaymentFields");
const paymentMethods = document.querySelectorAll("[name='paymentMethod']");
const cardNumber = document.querySelector("#cardNumber");
const cardExpiry = document.querySelector("#cardExpiry");
const cardCvv = document.querySelector("#cardCvv");
const checkNumber = document.querySelector("#checkNumber");
const checkExpiry = document.querySelector("#checkExpiry");
const checkCvv = document.querySelector("#checkCvv");
const contactForm = document.querySelector("#contactForm");
const contactResult = document.querySelector("#contactResult");
const adminLogin = document.querySelector("#adminLogin");
const adminPanel = document.querySelector("#adminPanel");
const adminUser = document.querySelector("#adminUser");
const adminPass = document.querySelector("#adminPass");
const adminEnter = document.querySelector("#adminEnter");
const adminError = document.querySelector("#adminError");
const adminProductList = document.querySelector("#adminProductList");
const adminSave = document.querySelector("#adminSave");
const adminReset = document.querySelector("#adminReset");
const adminScoreboardList = document.querySelector("#adminScoreboardList");
const adminScoreRefresh = document.querySelector("#adminScoreRefresh");
const adminScoreResetAll = document.querySelector("#adminScoreResetAll");
const adminScoreResetOne = document.querySelector("#adminScoreResetOne");
const adminScorePseudo = document.querySelector("#adminScorePseudo");
const adminScoreGame = document.querySelector("#adminScoreGame");
const publicScoreboardList = document.querySelector("#publicScoreboardList");
const publicScoreboardTitle = document.querySelector("#publicScoreboardTitle");
const scoreboardRefresh = document.querySelector("#scoreboardRefresh");
const gameModeTabs = document.querySelectorAll("[data-game-mode]");
const gameBoard = document.querySelector("#gameBoard");
const gameTarget = document.querySelector("#gameTarget");
const gameStart = document.querySelector("#gameStart");
const gameFullscreen = document.querySelector("#gameFullscreen");
const gameHud = document.querySelector(".game-hud");
const gameScore = document.querySelector("#gameScore");
const gameTime = document.querySelector("#gameTime");
const gameOverlay = document.querySelector("#gameOverlay");
const gameStartSound = document.querySelector("#gameStartSound");
const gameSniperSound = document.querySelector("#gameSniperSound");
const gameDunkSound = document.querySelector("#gameDunkSound");
const bonusTargets = document.querySelectorAll("[data-game-target].bonus");
const runnerGame = document.querySelector("#runnerGame");
const runnerCanvas = document.querySelector("#runnerCanvas");
const runnerScore = document.querySelector("#runnerScore");
const runnerTime = document.querySelector("#runnerTime");
const runnerCombo = document.querySelector("#runnerCombo");
const runnerLivesText = document.querySelector("#runnerLives");
const runnerOverlay = document.querySelector("#runnerOverlay");
const runnerStart = document.querySelector("#runnerStart");
const runnerMusicPlayer = document.querySelector("#runnerMusicPlayer");

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

const paymentFailVideos = [
  "assets/payment-fail/nouveauso.mp4",
  "assets/payment-fail/fail-01.mp4",
  "assets/payment-fail/fail-02.mp4",
  "assets/payment-fail/fail-03.mp4",
  "assets/payment-fail/fail-04.mp4",
  "assets/payment-fail/sokafkalino.mp4",
  "assets/payment-fail/kafappel.mp4",
];

let cart = [];
let currentRandomIndex = 0;
let shuffleTotal = 0;
let activePlayer = null;
let activeButton = null;
let activeClipSlot = null;
let clipObserver = null;
let clipTitleTimer = null;
let clipSoundEnabled = true;
let clipVolume = 0.85;
let soundCloudVolume = 80;
let currentRadioTrack = null;
let radioPlaylist = [];
let radioPlaylistIndex = -1;
let radioIsPlaying = false;
let radioAdvanceLocked = false;
let radioEndWatchTimer = null;
let currentQueue = [];
let radioQueueSignature = "";
let radioQueueCurrentId = "";
let radioQueuePoll = null;
let radioQueueActive = false;
let queueYouTubePlayer = null;
let queueYouTubeApiReady = null;
const queueTitleCache = new Map();
let gameActive = false;
let gameTimer = null;
let gameBonusTimer = null;
let gameCountdownTimer = null;
let gameRemaining = 30;
let gamePoints = 0;
let gameStarting = false;
let gameEnded = false;
let scoreboard = [];
let currentGameMode = "target";
let activeScoreboardGame = "";
let lastGameScore = 0;
let gameBonusHits = 0;
let gameMalusHits = 0;
let lastGameBonusHits = 0;
let lastGameMalusHits = 0;
let runnerActive = false;
let runnerEnded = false;
let runnerAnimation = null;
let runnerLastTime = 0;
let runnerElapsed = 0;
let runnerScoreValue = 0;
let runnerComboValue = 1;
let runnerLives = 3;
let runnerObjects = [];
let runnerSpawnTimer = 0;
let runnerSpeed = 360;
let runnerGround = 360;
let runnerPlayer = { x: 120, y: 0, width: 52, height: 72, vy: 0, sliding: false, grounded: true };
let runnerMusicWidget = null;
let runnerTrack = null;

function isMobilePortraitGame() {
  return window.matchMedia("(max-width: 760px) and (orientation: portrait)").matches;
}

function updateGameScore(delta) {
  gamePoints = Math.max(0, gamePoints + delta);
  gameScore.textContent = String(gamePoints);
  gameScore.classList.toggle("penalty", delta < 0);
  if (delta < 0) {
    window.setTimeout(() => gameScore.classList.remove("penalty"), 180);
  }
}

function isCompactClipViewport() {
  return window.matchMedia("(max-width: 760px)").matches;
}

function clipSourceForViewport(src) {
  if (!isCompactClipViewport()) {
    return src;
  }

  return src.replace("/video/upload/", "/video/upload/f_auto,q_auto:eco,w_960/");
}

function loadClipVideo(video) {
  if (!video?.dataset.clipSrc) {
    return;
  }

  const nextSrc = clipSourceForViewport(video.dataset.clipSrc);
  if (video.getAttribute("src") !== nextSrc) {
    video.src = nextSrc;
    video.load();
  }
}

function unloadClipVideo(video) {
  if (!video) {
    return;
  }

  video.pause();
  video.removeAttribute("src");
  video.load();
}

function applyClipVolume(video) {
  if (!video) {
    return;
  }

  video.volume = clipVolume;
  video.muted = clipVolume === 0 || !clipSoundEnabled;
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("immigre-theme", theme);
  themeLabel.textContent = theme === "dark" ? "Clair" : "Sombre";
}

function setPage(pageName) {
  const knownPage = [...pages].some((page) => page.dataset.view === pageName);
  const nextPage = knownPage ? pageName : "404";

  pages.forEach((page) => {
    page.classList.toggle("active", page.dataset.view === nextPage);
  });

  document.body.dataset.page = nextPage;

  navLinks.forEach((link) => {
    link.classList.toggle("active", link.dataset.page === nextPage);
  });

  window.scrollTo({ top: 0, behavior: "smooth" });

  if (nextPage === "clips") {
    window.setTimeout(updateActiveClips, 180);
  } else {
    stopAllClips();
  }

  if (nextPage === "music") {
    hydrateIframes(".soundcloud-panel iframe");
  } else {
    stopAllMusic();
  }

  if (nextPage === "radio" || nextPage === "obs-radio") {
    startRadioQueuePolling();
    renderRadioNow();
  } else {
    stopRadioQueuePolling();
    stopRadio();
  }

  if (nextPage !== "game") {
    stopGame();
    stopRunnerGame();
  } else {
    window.setTimeout(refreshGameStartOverlay, 120);
  }

  const route = nextPage === "home" ? "/" : `/${nextPage}`;
  if (window.location.pathname !== route && nextPage !== "404") {
    history.pushState({ page: nextPage }, "", route);
  }
}

function radioQueuePageActive() {
  return document.body.dataset.page === "radio" || document.body.dataset.page === "obs-radio";
}

function hydrateIframe(iframe, onReady) {
  if (!iframe) {
    return;
  }

  if (iframe.getAttribute("src")) {
    onReady?.();
    return;
  }

  if (iframe.dataset.src) {
    iframe.addEventListener("load", () => {
      setSoundCloudWidgetVolume(iframe);
      onReady?.();
    }, { once: true });
    iframe.src = iframe.dataset.src;
  }
}

function hydrateIframes(selector) {
  document.querySelectorAll(selector).forEach((iframe) => hydrateIframe(iframe));
}

function setSoundCloudWidgetVolume(iframe) {
  if (!window.SC?.Widget || !iframe?.getAttribute("src")) {
    return;
  }

  window.SC.Widget(iframe).setVolume(soundCloudVolume);
}

function applySoundCloudVolume() {
  document.querySelectorAll("[data-soundcloud-volume], #radioVolume").forEach((input) => {
    input.value = String(soundCloudVolume);
  });

  document.querySelectorAll(".mini-player[src], .album-player[src], .soundcloud-panel iframe[src], #radioRandomPlayer[src]").forEach(setSoundCloudWidgetVolume);
  localStorage.setItem("immigre-radio-volume", String(soundCloudVolume));
}

function updateSoundCloudVolumeFromInput(input) {
  soundCloudVolume = Number(input.value);
  applySoundCloudVolume();
}

function stopAllMusic() {
  if (!window.SC?.Widget) {
    return;
  }

  document.querySelectorAll(".mini-player[src], .album-player[src], .soundcloud-panel iframe[src]").forEach((iframe) => {
    window.SC.Widget(iframe).pause();
  });
}

function stopRadio() {
  if (window.SC?.Widget && radioRandomPlayer?.getAttribute("src")) {
    window.SC.Widget(radioRandomPlayer).pause();
  }

  stopRadioEndWatcher();
  queueYouTubePlayer?.destroy?.();
  queueYouTubePlayer = null;
  radioIsPlaying = false;
  updateRadioPlayButton();

  if (radioQueuePlayer) {
    radioQueuePlayer.innerHTML = "";
  }

  if (obsRadioAudio) {
    obsRadioAudio.innerHTML = "";
  }
}

function stopRadioQueuePolling() {
  if (radioQueuePoll) {
    window.clearInterval(radioQueuePoll);
    radioQueuePoll = null;
  }
}

function startRadioQueuePolling() {
  loadRadioQueue({ forceRender: true });

  if (radioQueuePoll) {
    return;
  }

  radioQueuePoll = window.setInterval(() => {
    if (radioQueuePageActive()) {
      loadRadioQueue();
    }
  }, 3500);
}

function renderRadioNow() {
  if (!radioNow) {
    return;
  }

  if (!currentRadioTrack) {
    radioNow.innerHTML = `
      <div class="radio-idle-art">IP</div>
      <div>
        <span>En attente</span>
        <strong>Choisis une station pour lancer la radio.</strong>
      </div>
    `;
    return;
  }

  radioNow.innerHTML = `
    <img src="${escapeHtml(currentRadioTrack.artwork)}" alt="" />
    <div>
      <span>${escapeHtml(currentRadioTrack.account)}</span>
      <strong>${escapeHtml(currentRadioTrack.title)}</strong>
    </div>
  `;
}

function shuffleRadioPlaylist() {
  radioPlaylist = [...tracks]
    .sort(() => Math.random() - 0.5)
    .map((track) => track.id);
  radioPlaylistIndex = -1;
}

function getRadioTrackAt(index) {
  return tracks.find((track) => track.id === radioPlaylist[index]);
}

function playRadioTrack(track) {
  currentRadioTrack = track;
  radioIsPlaying = true;
  radioAdvanceLocked = false;
  stopRadioEndWatcher();

  radioRandomPlayer.addEventListener("load", bindRadioAutoNext, { once: true });
  radioRandomPlayer.src = track.src.replace("auto_play=true", "auto_play=false");
  updateRadioPlayButton();
  renderRadioNow();
}

function playNextRadioTrack({ reshuffleAtEnd = true } = {}) {
  if (!radioPlaylist.length) {
    shuffleRadioPlaylist();
  }

  radioPlaylistIndex += 1;
  if (radioPlaylistIndex >= radioPlaylist.length) {
    if (reshuffleAtEnd) {
      const previousTrackId = currentRadioTrack?.id;
      shuffleRadioPlaylist();
      if (radioPlaylist[0] === previousTrackId && radioPlaylist.length > 1) {
        radioPlaylist.push(radioPlaylist.shift());
      }
      radioPlaylistIndex = 0;
    } else {
      radioPlaylistIndex = radioPlaylist.length - 1;
    }
  }

  const nextTrack = getRadioTrackAt(radioPlaylistIndex);
  if (nextTrack) {
    playRadioTrack(nextTrack);
  }
}

function startRadioShuffle() {
  if (!radioPlaylist.length || radioPlaylistIndex < 0) {
    shuffleRadioPlaylist();
  }

  playNextRadioTrack();
}

function updateRadioPlayButton() {
  if (!radioRandomPlay) {
    return;
  }

  radioRandomPlay.textContent = radioIsPlaying ? "⏸" : "▶";
  radioRandomPlay.setAttribute("aria-label", radioIsPlaying ? "Pause" : "Lecture");
  radioRandomPlay.title = radioIsPlaying ? "Pause" : "Lecture";
  radioRandomPlay.classList.toggle("is-playing", radioIsPlaying);
}

function toggleRadioPlayback() {
  if (!currentRadioTrack || !radioRandomPlayer?.getAttribute("src")) {
    startRadioShuffle();
    return;
  }

  if (!window.SC?.Widget) {
    startRadioShuffle();
    return;
  }

  const widget = window.SC.Widget(radioRandomPlayer);
  widget.isPaused((isPaused) => {
    if (isPaused) {
      widget.setVolume(soundCloudVolume);
      window.setTimeout(() => {
        widget.setVolume(soundCloudVolume);
        widget.play();
      }, 80);
      radioIsPlaying = true;
    } else {
      widget.pause();
      radioIsPlaying = false;
    }

    updateRadioPlayButton();
  });
}

function playPreviousRadioTrack() {
  if (radioPlaylistIndex <= 0) {
    return;
  }

  radioPlaylistIndex -= 1;
  const previousTrack = getRadioTrackAt(radioPlaylistIndex);
  if (previousTrack) {
    playRadioTrack(previousTrack);
  }
}

function bindRadioAutoNext() {
  if (!window.SC?.Widget || !radioRandomPlayer?.getAttribute("src")) {
    return;
  }

  const widget = window.SC.Widget(radioRandomPlayer);
  const advanceRadio = () => {
    if (radioAdvanceLocked) {
      return;
    }

    radioAdvanceLocked = true;
    playNextRadioTrack();
  };

  widget.unbind(window.SC.Widget.Events.FINISH);
  widget.unbind(window.SC.Widget.Events.PLAY_PROGRESS);
  widget.bind(window.SC.Widget.Events.FINISH, advanceRadio);
  widget.bind(window.SC.Widget.Events.PLAY_PROGRESS, (progress) => {
    if (progress?.relativePosition >= 0.995) {
      advanceRadio();
    }
  });
  widget.bind(window.SC.Widget.Events.PLAY, () => {
    radioIsPlaying = true;
    updateRadioPlayButton();
  });
  widget.bind(window.SC.Widget.Events.PAUSE, () => {
    radioIsPlaying = false;
    updateRadioPlayButton();
  });
  widget.bind(window.SC.Widget.Events.READY, () => {
    widget.setVolume(soundCloudVolume);
    window.setTimeout(() => {
      widget.setVolume(soundCloudVolume);
      widget.play();
      startRadioEndWatcher(widget, advanceRadio);
    }, 250);
  });
}

function stopRadioEndWatcher() {
  if (radioEndWatchTimer) {
    window.clearInterval(radioEndWatchTimer);
    radioEndWatchTimer = null;
  }
}

function startRadioEndWatcher(widget, advanceRadio) {
  stopRadioEndWatcher();
  radioEndWatchTimer = window.setInterval(() => {
    widget.getDuration((duration) => {
      if (!duration || radioAdvanceLocked) {
        return;
      }

      widget.getPosition((position) => {
        if (duration - position <= 900) {
          advanceRadio();
        }
      });
    });
  }, 1000);
}

function parseYouTubeUrl(url) {
  let parsedUrl;
  try {
    parsedUrl = new URL(url);
  } catch {
    return null;
  }

  const host = parsedUrl.hostname.replace(/^www\./, "");
  if (!host.includes("youtube.com") && !host.includes("youtu.be")) {
    return null;
  }

  return {
    id: host.includes("youtu.be") ? parsedUrl.pathname.slice(1) : parsedUrl.searchParams.get("v"),
    playlistId: parsedUrl.searchParams.get("list"),
  };
}

function embedForUrl(url) {
  let parsedUrl;
  try {
    parsedUrl = new URL(url);
  } catch {
    return `<a class="radio-external-link" href="${escapeHtml(url)}" target="_blank" rel="noreferrer">Ouvrir le lien</a>`;
  }

  const host = parsedUrl.hostname.replace(/^www\./, "");
  if (host.includes("soundcloud.com")) {
    return `
      <iframe class="radio-player" id="radioQueueSoundCloudPlayer" title="Titre demandé" scrolling="no" frameborder="no" allow="autoplay"
        src="https://w.soundcloud.com/player/?url=${encodeURIComponent(url)}&color=%23e4572e&auto_play=true&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false&visual=false">
      </iframe>
    `;
  }

  const youtube = parseYouTubeUrl(url);
  if (youtube) {
    const { id, playlistId } = youtube;

    if (id) {
      return `<div class="radio-video-player" id="radioQueueYouTubePlayer" data-video-id="${escapeHtml(id)}" data-list-id="${escapeHtml(playlistId || "")}"></div>`;
    }

    if (playlistId) {
      return `<div class="radio-video-player" id="radioQueueYouTubePlayer" data-list-id="${escapeHtml(playlistId)}"></div>`;
    }
  }

  return `<a class="radio-external-link" href="${escapeHtml(url)}" target="_blank" rel="noreferrer">Ouvrir le lien demandé</a>`;
}

function loadYouTubeApi() {
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }

  if (queueYouTubeApiReady) {
    return queueYouTubeApiReady;
  }

  queueYouTubeApiReady = new Promise((resolve) => {
    const previousReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previousReady?.();
      resolve(window.YT);
    };

    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    document.head.append(script);
  });

  return queueYouTubeApiReady;
}

async function bindQueueYouTubeAutoNext() {
  const target = document.querySelector("#radioQueueYouTubePlayer");
  if (!target) {
    return;
  }

  const videoId = target.dataset.videoId;
  const listId = target.dataset.listId;
  const YT = await loadYouTubeApi();

  queueYouTubePlayer?.destroy?.();
  queueYouTubePlayer = new YT.Player(target, {
    width: "100%",
    height: "100%",
    videoId: videoId || undefined,
    playerVars: {
      autoplay: 1,
      playsinline: 1,
      controls: 0,
      listType: listId && !videoId ? "playlist" : undefined,
      list: listId || undefined,
    },
    events: {
      onReady: (event) => {
        event.target.playVideo();
        window.setTimeout(() => event.target.playVideo(), 600);
        window.setTimeout(() => event.target.playVideo(), 1500);
      },
      onStateChange: (event) => {
        if (event.data === YT.PlayerState.ENDED) {
          skipRadioRequest();
        }
      },
    },
  });
}

function bindQueuePlayerAutoNext() {
  const soundCloudPlayer = document.querySelector("#radioQueueSoundCloudPlayer");
  if (window.SC?.Widget && soundCloudPlayer) {
    const widget = window.SC.Widget(soundCloudPlayer);
    widget.bind(window.SC.Widget.Events.FINISH, skipRadioRequest);
    widget.bind(window.SC.Widget.Events.READY, () => {
      widget.play();
      window.setTimeout(() => widget.play(), 650);
      window.setTimeout(() => widget.play(), 1500);
    });
  }

  bindQueueYouTubeAutoNext();
}

function fallbackTitle(url) {
  const youtube = parseYouTubeUrl(url);
  if (youtube?.playlistId && !youtube.id) {
    return "Playlist YouTube";
  }
  if (youtube) {
    return "Vidéo YouTube";
  }

  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (host.includes("soundcloud.com")) {
      const parts = new URL(url).pathname.split("/").filter(Boolean);
      return parts.at(-1)?.replaceAll("-", " ") || "Titre SoundCloud";
    }
    return host;
  } catch {
    return "Lien demandé";
  }
}

async function resolveQueueTitle(url) {
  if (queueTitleCache.has(url)) {
    return queueTitleCache.get(url);
  }

  const fallback = fallbackTitle(url);
  queueTitleCache.set(url, fallback);

  try {
    const endpoint = `https://noembed.com/embed?url=${encodeURIComponent(url)}`;
    const response = await fetch(endpoint);
    if (response.ok) {
      const data = await response.json();
      if (data.title) {
        queueTitleCache.set(url, data.title);
        return data.title;
      }
    }
  } catch {
    return fallback;
  }

  return fallback;
}

function hydrateQueueTitles() {
  document.querySelectorAll("[data-queue-title-url]").forEach(async (element) => {
    const title = await resolveQueueTitle(element.dataset.queueTitleUrl);
    element.textContent = title;
  });
}

function renderObsRadio() {
  const current = currentQueue[0];

  if (obsRadioTitle) {
    obsRadioTitle.textContent = current ? fallbackTitle(current.url) : "Twitch Queue";
    if (current) {
      resolveQueueTitle(current.url).then((title) => {
        if (currentQueue[0]?.url === current.url) {
          obsRadioTitle.textContent = title;
        }
      });
    }
  }

  if (obsRadioRequester) {
    obsRadioRequester.textContent = current ? `Demandé par ${current.pseudo}` : "En attente";
  }

  if (obsRadioList) {
    obsRadioList.innerHTML = currentQueue.length
      ? currentQueue
        .slice(0, 5)
        .map((item, index) => `<div><span>${index + 1}</span><strong>${escapeHtml(item.pseudo)}</strong><em data-queue-title-url="${escapeHtml(item.url)}">${escapeHtml(fallbackTitle(item.url))}</em></div>`)
        .join("")
      : `<p>Aucun titre en attente.</p>`;
  }
}

function renderRadioQueue({ keepPlayer = false } = {}) {
  renderObsRadio();

  if (obsRadioAudio && document.body.dataset.page === "obs-radio" && !keepPlayer) {
    queueYouTubePlayer?.destroy?.();
    queueYouTubePlayer = null;
    const current = currentQueue[0];
    obsRadioAudio.innerHTML = current ? embedForUrl(current.url) : "";
    window.setTimeout(bindQueuePlayerAutoNext, 250);
  }

  if (!radioQueue || !radioQueuePlayer) {
    return;
  }

  const current = currentQueue[0];
  if (!keepPlayer) {
    queueYouTubePlayer?.destroy?.();
    queueYouTubePlayer = null;
    radioQueuePlayer.innerHTML = current && radioQueueActive
      ? embedForUrl(current.url)
      : `<div class="radio-empty-player">${current ? "Active la station interactive pour lancer la lecture." : "Aucun titre dans la queue."}</div>`;

    window.setTimeout(bindQueuePlayerAutoNext, 250);
  }

  radioQueue.innerHTML = currentQueue.length
    ? `
      <ol>
        ${currentQueue
          .map(
            (item, index) => `
              <li>
                <span>${index + 1}</span>
                <strong data-queue-title-url="${escapeHtml(item.url)}">${escapeHtml(fallbackTitle(item.url))}</strong>
                <em>${escapeHtml(item.pseudo)}</em>
              </li>
            `
          )
          .join("")}
      </ol>
    `
    : `<p class="empty-cart-note">La queue est vide.</p>`;

  hydrateQueueTitles();
}

function queueSignature(items) {
  return items.map((item) => `${item.id}:${item.url}`).join("|");
}

function queueCurrentId(items) {
  const current = items[0];
  return current ? `${current.id}:${current.url}` : "";
}

async function loadRadioQueue({ forceRender = false } = {}) {
  try {
    const response = await fetch("/api/radio-queue", { headers: { Accept: "application/json" } });
    if (!response.ok) {
      throw new Error("Queue unavailable");
    }
    const data = await response.json();
    const nextQueue = Array.isArray(data.queue) ? data.queue : [];
    const nextSignature = queueSignature(nextQueue);
    const nextCurrentId = queueCurrentId(nextQueue);
    const keepPlayer = !forceRender && nextCurrentId === radioQueueCurrentId;
    currentQueue = nextQueue;
    radioQueueSignature = nextSignature;
    radioQueueCurrentId = nextCurrentId;
    renderRadioQueue({ keepPlayer });
    return;
  } catch {
    currentQueue = [];
  }

  radioQueueSignature = "";
  radioQueueCurrentId = "";
  renderRadioQueue({ keepPlayer: false });
}

async function addRadioRequest(pseudo, url) {
  const response = await fetch("/api/radio-queue", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ pseudo, url }),
  });

  if (!response.ok) {
    throw new Error("Request failed");
  }

  const data = await response.json();
  currentQueue = Array.isArray(data.queue) ? data.queue : [];
  radioQueueSignature = queueSignature(currentQueue);
  radioQueueCurrentId = queueCurrentId(currentQueue);
  renderRadioQueue({ keepPlayer: false });
}

async function skipRadioRequest() {
  const response = await fetch("/api/radio-queue", {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ mode: "first" }),
  });

  if (!response.ok) {
    throw new Error("Skip failed");
  }

  const data = await response.json();
  currentQueue = Array.isArray(data.queue) ? data.queue : [];
  radioQueueSignature = queueSignature(currentQueue);
  radioQueueCurrentId = queueCurrentId(currentQueue);
  renderRadioQueue({ keepPlayer: false });
}

function activateRadioQueue() {
  radioQueueActive = true;
  localStorage.setItem("immigre-radio-queue-active", "true");
  radioQueueActivate.textContent = "Activée";
  radioQueueActivate.disabled = true;
  renderRadioQueue({ keepPlayer: false });
}

function setCatalogTab(tabName) {
  catalogTabs.forEach((item) => item.classList.toggle("active", item.dataset.catalogTab === tabName));
  catalogViews.forEach((view) => view.classList.toggle("active", view.dataset.catalogView === tabName));
  catalogTitle.textContent = tabName === "albums" ? "Albums" : "Tous les titres";
  sortSelect.disabled = tabName === "albums";

  if (tabName === "albums") {
    hydrateIframes("#albumsCatalog iframe");
  }
}

function formatDate(value) {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function sortTracks(items, sortMode) {
  const sorted = [...items];

  if (sortMode === "oldest") {
    sorted.sort((a, b) => a.accountNumber - b.accountNumber || new Date(a.date) - new Date(b.date));
  } else if (sortMode === "mostPlayed") {
    sorted.sort((a, b) => b.plays - a.plays);
  } else if (sortMode === "leastPlayed") {
    sorted.sort((a, b) => a.plays - b.plays);
  } else if (sortMode === "az") {
    sorted.sort((a, b) => a.title.localeCompare(b.title));
  } else {
    sorted.sort((a, b) => b.accountNumber - a.accountNumber || new Date(b.date) - new Date(a.date));
  }

  return sorted;
}

function trackTemplate(track, mode = "full") {
  return `
    <article class="track-card ${mode === "small" ? "small-card" : ""}" data-tag="${track.tag}">
      <button class="art-button" type="button" data-play-track="${track.id}" aria-label="Lire ${track.title}">
        <img class="track-art" src="${track.artwork}" alt="Pochette ${track.title}" loading="lazy" />
        <span class="play-badge">Lire</span>
      </button>
      <div class="track-body">
        <div class="track-meta">
          <span>${track.tag}</span>
          <span>${track.plays.toLocaleString("fr-FR")} écoutes</span>
        </div>
        <h3>${track.title}</h3>
        <p>${track.note}</p>
        <small>${track.account} / ${formatDate(track.date)}</small>
        <label class="soundcloud-volume">Volume<input type="range" min="0" max="100" value="${soundCloudVolume}" data-soundcloud-volume /></label>
        <iframe
          class="mini-player"
          data-track-player="${track.id}"
          title="${track.title}"
          scrolling="no"
          frameborder="no"
          allow="autoplay"
          loading="lazy"
          data-src="${track.src}">
        </iframe>
      </div>
    </article>
  `;
}

function albumTemplate(album) {
  const list = album.tracks
    .map((title) => `<li>${title}</li>`)
    .join("");

  return `
    <article class="album-card ${album.accent}">
      <a class="album-cover-link" href="${album.url}" target="_blank" rel="noreferrer" aria-label="Ouvrir ${album.title} sur SoundCloud">
        <img src="${album.artwork}" alt="Pochette ${album.title}" loading="lazy" />
        <span>Ouvrir l'album</span>
      </a>
      <div class="album-body">
        <p class="eyebrow">${album.year}</p>
        <h3>${album.title}</h3>
        <p>${album.description}</p>
        <ol>${list}</ol>
        <span>${album.tracks.length} titres</span>
        <label class="soundcloud-volume">Volume<input type="range" min="0" max="100" value="${soundCloudVolume}" data-soundcloud-volume /></label>
        <iframe
          class="album-player"
          title="${album.title}"
          scrolling="no"
          frameborder="no"
          allow="autoplay"
          loading="lazy"
          data-src="https://w.soundcloud.com/player/?url=${encodeURIComponent(album.url)}&color=%23e4572e&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false">
        </iframe>
      </div>
    </article>
  `;
}

function playTrackFromButton(playButton) {
  if (!window.SC?.Widget) {
    return;
  }

  const card = playButton.closest(".track-card");
  const targetPlayer = card?.querySelector(".mini-player");

  if (!targetPlayer) {
    return;
  }

  hydrateIframe(targetPlayer, () => playTrackFromButton(playButton));

  if (!targetPlayer.getAttribute("src")) {
    return;
  }

  const widget = window.SC.Widget(targetPlayer);
  widget.setVolume(soundCloudVolume);
  widget.isPaused((isPaused) => {
    if (!isPaused && activePlayer === targetPlayer) {
      widget.pause();
      playButton.classList.remove("is-playing");
      playButton.querySelector(".play-badge").textContent = "Lire";
      activePlayer = null;
      activeButton = null;
      return;
    }

    document.querySelectorAll(".mini-player[src]").forEach((iframe) => {
      if (iframe !== targetPlayer) {
        window.SC.Widget(iframe).pause();
      }
    });

    document.querySelectorAll(".art-button.is-playing").forEach((button) => {
      button.classList.remove("is-playing");
      button.querySelector(".play-badge").textContent = "Lire";
    });

    widget.play();
    playButton.classList.add("is-playing");
    playButton.querySelector(".play-badge").textContent = "Pause";
    activePlayer = targetPlayer;
    activeButton = playButton;
  });
}

function renderCatalog() {
  const sortedTracks = sortTracks(tracks, sortSelect.value);

  trackGrid.classList.remove("catalog-pop");
  window.requestAnimationFrame(() => trackGrid.classList.add("catalog-pop"));
  trackGrid.innerHTML = sortedTracks.map((track) => trackTemplate(track)).join("");
}

function updateHeroStats() {
  if (heroTrackCount) {
    heroTrackCount.textContent = tracks.length.toLocaleString("fr-FR");
  }
  if (heroAlbumCount) {
    heroAlbumCount.textContent = albums.length.toLocaleString("fr-FR");
  }
  if (heroClipCount) {
    heroClipCount.textContent = String(clipSlots.length || 5);
  }
}

function normalizeDynamicTrack(track) {
  return {
    ...track,
    plays: Number(track.plays || 0),
    date: track.date || new Date().toISOString(),
    artwork: track.artwork || "assets/logos/logo-gold.png",
    src: track.src || `https://w.soundcloud.com/player/?url=${encodeURIComponent(track.srcUrl)}&color=%23e4572e&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false`,
  };
}

function rerenderMusicSurface() {
  currentRandomIndex = Math.min(currentRandomIndex, Math.max(tracks.length - 1, 0));
  radioPlaylist = [];
  radioPlaylistIndex = -1;
  renderCatalog();
  renderNewTracks();
  renderRandomTrack();
  updateHeroStats();
}

async function loadDynamicTracks() {
  try {
    const response = await fetch("/api/tracks", { headers: { Accept: "application/json" } });
    if (!response.ok) {
      throw new Error("Tracks unavailable");
    }

    const data = await response.json();
    if (Array.isArray(data.tracks) && data.tracks.length) {
      tracks = data.tracks.map(normalizeDynamicTrack);
      rerenderMusicSurface();
    }
  } catch (error) {
    console.warn("Impossible de charger les titres dynamiques SoundCloud.", error);
  }
}

function renderAlbums() {
  albumGrid.innerHTML = albums.map((album) => albumTemplate(album)).join("");
}

function renderNewTracks() {
  const activeUploads = tracks.filter((track) => track.activeUploadAccount);
  const newest = sortTracks(activeUploads, "newest").slice(0, 3);

  if (newest.length === 0) {
    newTracksGrid.innerHTML = `
      <article class="empty-state">
        <p class="eyebrow">Immigré Production 2</p>
        <h3>En attente des prochains uploads</h3>
        <p>Les nouveautés apparaîtront ici dès qu'on ajoute les titres du compte actif.</p>
      </article>
    `;
    return;
  }

  newTracksGrid.innerHTML = newest.map((track) => trackTemplate(track, "small")).join("");
}

function renderRandomTrack() {
  if (!tracks.length) {
    randomTrack.innerHTML = "";
    return;
  }

  randomTrack.innerHTML = trackTemplate(tracks[currentRandomIndex], "small");
}

function pickRandomTrack() {
  if (!tracks.length) {
    return;
  }

  shuffleCover.classList.remove("hidden");
  randomButton.classList.add("spinning");
  shuffleCover.classList.add("revealing");
  randomTrack.classList.add("is-changing");

  const nextIndex = Math.floor(Math.random() * tracks.length);
  currentRandomIndex = nextIndex === currentRandomIndex ? (nextIndex + 1) % tracks.length : nextIndex;
  shuffleTotal += 1;
  shuffleCount.textContent = String(shuffleTotal).padStart(2, "0");

  window.setTimeout(() => {
    renderRandomTrack();
    shuffleCover.classList.add("hidden");
    shuffleCover.classList.remove("revealing");
    randomButton.classList.remove("spinning");
    randomTrack.classList.remove("is-changing");
  }, 260);
}

function renderProducts() {
  productGrid.innerHTML = products
    .map(
      (product, index) => `
        <article class="product-card">
          <img class="product-art" src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" loading="lazy" />
          <div class="product-body">
            <p class="eyebrow">${escapeHtml(product.kind)}</p>
            <h3>${escapeHtml(product.name)}</h3>
            <p>${escapeHtml(product.description)}</p>
            <strong class="price">${escapeHtml(product.price)}</strong>
            <button class="fake-buy" type="button" data-product-index="${index}">Commander</button>
          </div>
        </article>
      `
    )
    .join("");
}

function renderAdminProducts() {
  adminProductList.innerHTML = products
    .map(
      (product, index) => `
        <article class="admin-product" data-product-index="${index}">
          <img src="${escapeHtml(product.image)}" alt="" />
          <div class="admin-fields">
            <label>Nom<input data-field="name" value="${escapeHtml(product.name)}" /></label>
            <label>Catégorie<input data-field="kind" value="${escapeHtml(product.kind)}" /></label>
            <label>Prix<input data-field="price" value="${escapeHtml(product.price)}" /></label>
            <label>Description<input data-field="description" value="${escapeHtml(product.description)}" /></label>
            <label>Image<input data-field="image" value="${escapeHtml(product.image)}" /></label>
          </div>
        </article>
      `
    )
    .join("");
}

function collectAdminProducts() {
  products = [...document.querySelectorAll(".admin-product")].map((item) => {
    const current = products[Number(item.dataset.productIndex)];
    const next = { ...current };
    item.querySelectorAll("[data-field]").forEach((field) => {
      next[field.dataset.field] = field.value.trim();
    });
    return next;
  });
}

function unlockAdmin() {
  adminLogin.hidden = true;
  adminPanel.hidden = false;
  renderAdminProducts();
  loadScoreboard();
}

async function loadProducts() {
  try {
    const response = await fetch("/api/products", {
      headers: {
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      throw new Error("Products unavailable");
    }

    const data = await response.json();
    if (Array.isArray(data.products) && data.products.length) {
      products = data.products;
    }
  } catch {
    products = structuredClone(defaultProducts);
  }

  renderProducts();
  renderAdminProducts();
  updateCart();
}

async function saveProducts() {
  const response = await fetch("/api/products", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      username: adminUsername,
      password: adminPassword,
      products,
    }),
  });

  if (!response.ok) {
    throw new Error("Save failed");
  }
}

async function resetProducts() {
  const response = await fetch("/api/products", {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      username: adminUsername,
      password: adminPassword,
    }),
  });

  if (!response.ok) {
    throw new Error("Reset failed");
  }
}

function scoreboardRows(scores) {
  if (!scores.length) {
    return `<p class="empty-cart-note">Aucun score pour le moment.</p>`;
  }

  return `
    <ol class="scoreboard-rows">
      ${scores
        .map(
          (entry, index) => `
            <li>
              <span>${index + 1}</span>
              <strong>${escapeHtml(entry.pseudo)}</strong>
              <em>${Number(entry.score).toLocaleString("fr-FR")}</em>
            </li>
          `
        )
        .join("")}
    </ol>
  `;
}

function renderAdminScoreboard() {
  if (!adminScoreboardList) {
    return;
  }

  adminScoreboardList.innerHTML = scoreboardRows(scoreboard);
}

function renderPublicScoreboard() {
  if (!publicScoreboardList) {
    return;
  }

  publicScoreboardList.innerHTML = scoreboardRows(scoreboard.slice(0, 12));
}

async function loadScoreboard() {
  try {
    const suffix = activeScoreboardGame ? `?game=${encodeURIComponent(activeScoreboardGame)}` : "";
    const response = await fetch(`/api/scoreboard${suffix}`, {
      headers: {
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      throw new Error("Scoreboard unavailable");
    }

    const data = await response.json();
    scoreboard = Array.isArray(data.scores) ? data.scores : [];
  } catch {
    scoreboard = [];
  }

  renderAdminScoreboard();
  renderPublicScoreboard();
  return scoreboard;
}

async function submitScore(pseudo, score) {
  const response = await fetch("/api/scoreboard", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ pseudo, score, game: activeScoreboardGame }),
  });

  if (!response.ok) {
    throw new Error("Score submit failed");
  }

  const data = await response.json();
  scoreboard = Array.isArray(data.scores) ? data.scores : scoreboard;
  renderAdminScoreboard();
  renderPublicScoreboard();
  return data;
}

async function resetScoreboard(pseudo = "") {
  const response = await fetch("/api/scoreboard", {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      username: adminUsername,
      password: adminPassword,
      pseudo,
      game: activeScoreboardGame,
    }),
  });

  if (!response.ok) {
    throw new Error("Score reset failed");
  }

  const data = await response.json();
  scoreboard = Array.isArray(data.scores) ? data.scores : [];
  renderAdminScoreboard();
  renderPublicScoreboard();
  return data;
}

function renderGameOver() {
  const previous = scoreboard.find((entry) => entry.pseudo.toLowerCase() === (localStorage.getItem("immigre-score-pseudo") || "").toLowerCase());
  gameOverlay.hidden = false;
  gameOverlay.innerHTML = `
    <h2>${lastGameScore} cible${lastGameScore > 1 ? "s" : ""}</h2>
    <div class="game-end-stats">
      <span>Bonus touchés <strong>${lastGameBonusHits}</strong></span>
      <span>Malus <strong>${lastGameMalusHits}</strong></span>
    </div>
    <p>Entre ton pseudo si ce score améliore ton classement.</p>
    <form class="score-submit-form" id="scoreSubmitForm">
      <input id="scorePseudo" type="text" maxlength="24" placeholder="Pseudo" value="${escapeHtml(localStorage.getItem("immigre-score-pseudo") || "")}" required />
      <button class="game-start-button" type="submit">Envoyer le score</button>
    </form>
    <p class="score-submit-note">${previous ? `Ton meilleur score actuel : ${previous.score}` : "Premier score avec ce pseudo."}</p>
    <div class="scoreboard-list">${scoreboardRows(scoreboard)}</div>
    <button class="button secondary game-restart-button" type="button" id="gameStart">Relancer</button>
  `;
}

function setGameMode(mode) {
  const runnerMode = mode === "runner";
  stopGame();
  stopRunnerGame();
  currentGameMode = runnerMode ? "runner" : "target";
  if (gameBoard) {
    gameBoard.hidden = runnerMode;
  }
  if (runnerGame) {
    runnerGame.hidden = !runnerMode;
  }
  activeScoreboardGame = runnerMode ? "runner" : "";
  if (publicScoreboardTitle) {
    publicScoreboardTitle.textContent = runnerMode ? "Immigré Runner Scoreboard" : "Al Marj Scoreboard";
  }
  if (adminScoreGame) {
    adminScoreGame.value = activeScoreboardGame;
  }
  gameModeTabs.forEach((tab) => tab.classList.toggle("active", tab.dataset.gameMode === mode));
  if (runnerMode) {
    window.setTimeout(() => {
      resizeRunnerCanvas();
      drawRunner();
    }, 30);
  }
  loadScoreboard();
}

function resizeRunnerCanvas() {
  if (!runnerCanvas) {
    return;
  }

  const ratio = window.devicePixelRatio || 1;
  const rect = runnerCanvas.getBoundingClientRect();
  runnerCanvas.width = Math.max(720, Math.floor(rect.width * ratio));
  runnerCanvas.height = Math.max(320, Math.floor(rect.height * ratio));
  runnerGround = runnerCanvas.height * 0.78;
}

function pickRunnerMusic() {
  if (!tracks.length || !runnerMusicPlayer) {
    return;
  }

  runnerTrack = tracks[Math.floor(Math.random() * tracks.length)];
  runnerMusicPlayer.addEventListener("load", () => {
    if (!window.SC?.Widget) {
      return;
    }
    runnerMusicWidget = window.SC.Widget(runnerMusicPlayer);
    runnerMusicWidget.bind(window.SC.Widget.Events.READY, () => {
      runnerMusicWidget.setVolume(Math.min(soundCloudVolume, 55));
      runnerMusicWidget.play();
    });
  }, { once: true });
  runnerMusicPlayer.src = runnerTrack.src.replace("auto_play=true", "auto_play=false");
}

function stopRunnerMusic() {
  if (runnerMusicWidget) {
    runnerMusicWidget.pause();
  }
  runnerMusicWidget = null;
}

function drawRunner() {
  const ctx = runnerCanvas.getContext("2d");
  const w = runnerCanvas.width;
  const h = runnerCanvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#11100e";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(228,87,46,0.18)";
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 56) {
    ctx.beginPath();
    ctx.moveTo(x - (runnerElapsed * 80) % 56, 0);
    ctx.lineTo(x - (runnerElapsed * 80) % 56, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 56) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  ctx.fillStyle = "#ff6138";
  ctx.fillRect(0, runnerGround + 6, w, 8);
  const bodyGradient = ctx.createLinearGradient(runnerPlayer.x, runnerPlayer.y, runnerPlayer.x + runnerPlayer.width, runnerPlayer.y + runnerPlayer.height);
  bodyGradient.addColorStop(0, "#ff6138");
  bodyGradient.addColorStop(1, "#f5c66b");
  ctx.fillStyle = bodyGradient;
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(runnerPlayer.x, runnerPlayer.y, runnerPlayer.width, runnerPlayer.height, 14);
  } else {
    ctx.rect(runnerPlayer.x, runnerPlayer.y, runnerPlayer.width, runnerPlayer.height);
  }
  ctx.fill();
  ctx.fillStyle = "#11100e";
  ctx.font = `900 ${Math.floor(w * 0.021)}px Arial`;
  ctx.fillText("IP", runnerPlayer.x + runnerPlayer.width * 0.22, runnerPlayer.y + runnerPlayer.height * 0.62);

  runnerObjects.forEach((item) => {
    const itemGradient = ctx.createLinearGradient(item.x, item.y, item.x + item.width, item.y + item.height);
    itemGradient.addColorStop(0, item.type === "bonus" ? "#36c47b" : "#e4572e");
    itemGradient.addColorStop(1, item.type === "bonus" ? "#1c6d49" : "#8f2f1b");
    ctx.fillStyle = itemGradient;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(item.x, item.y, item.width, item.height, 10);
    } else {
      ctx.rect(item.x, item.y, item.width, item.height);
    }
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = `800 ${Math.floor(w * 0.018)}px Arial`;
    ctx.fillText(item.label, item.x + 8, item.y + item.height / 2 + 6);
  });
}

function rectsHit(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function spawnRunnerObject() {
  const bonus = Math.random() < 0.28;
  const labels = bonus ? ["Banger", "Cloudinary", "Merch", "Radio"] : ["Quota 100%", "OBS crash", "Copyright", "Lag", "Spam chat"];
  const height = bonus ? 42 : 58;
  const width = bonus ? 108 : 138;
  const low = Math.random() > 0.5;
  runnerObjects.push({
    type: bonus ? "bonus" : "obstacle",
    label: labels[Math.floor(Math.random() * labels.length)],
    x: runnerCanvas.width + 40,
    y: low ? runnerGround - height : runnerGround - height - 44,
    width,
    height,
    hit: false,
  });
}

function updateRunner(delta) {
  runnerElapsed += delta;
  runnerSpawnTimer -= delta;
  runnerSpeed = 360 + runnerElapsed * 12;
  runnerPlayer.vy += 1600 * delta;
  runnerPlayer.y += runnerPlayer.vy * delta;
  const playerHeight = runnerPlayer.sliding ? 42 : 72;
  runnerPlayer.height = playerHeight;
  if (runnerPlayer.y + runnerPlayer.height >= runnerGround) {
    runnerPlayer.y = runnerGround - runnerPlayer.height;
    runnerPlayer.vy = 0;
    runnerPlayer.grounded = true;
  }

  if (runnerSpawnTimer <= 0) {
    spawnRunnerObject();
    runnerSpawnTimer = Math.max(0.55, 1.35 - runnerElapsed * 0.012);
  }

  runnerObjects.forEach((item) => {
    item.x -= runnerSpeed * delta;
    if (!item.hit && rectsHit(runnerPlayer, item)) {
      item.hit = true;
      if (item.type === "bonus") {
        runnerComboValue = Math.min(8, runnerComboValue + 1);
        runnerScoreValue += 250 * runnerComboValue;
      } else {
        runnerLives -= 1;
        runnerComboValue = 1;
        if (runnerLives <= 0) {
          endRunnerGame();
        }
      }
    }
  });
  runnerObjects = runnerObjects.filter((item) => item.x + item.width > -20 && !item.hit);
  runnerScoreValue += Math.floor(delta * 70 * runnerComboValue);
  runnerScore.textContent = Math.floor(runnerScoreValue).toLocaleString("fr-FR");
  runnerTime.textContent = String(Math.max(0, 60 - Math.floor(runnerElapsed)));
  runnerCombo.textContent = `x${runnerComboValue}`;
  if (runnerLivesText) {
    runnerLivesText.textContent = String(runnerLives);
  }
  if (runnerElapsed >= 60) {
    endRunnerGame();
  }
}

function runnerLoop(time) {
  if (!runnerActive) {
    return;
  }
  const delta = Math.min(0.033, (time - runnerLastTime) / 1000 || 0.016);
  runnerLastTime = time;
  updateRunner(delta);
  if (!runnerActive) {
    return;
  }
  drawRunner();
  runnerAnimation = window.requestAnimationFrame(runnerLoop);
}

function startRunnerGame() {
  if (isMobilePortraitGame()) {
    runnerOverlay.hidden = false;
    runnerOverlay.innerHTML = `
      <h2>Tourne ton téléphone</h2>
      <p>Mets ton téléphone en paysage pour lancer la course.</p>
      <button class="game-start-button" type="button" id="runnerStart">Je suis prêt</button>
    `;
    return;
  }

  resizeRunnerCanvas();
  runnerActive = true;
  runnerEnded = false;
  runnerElapsed = 0;
  runnerScoreValue = 0;
  runnerComboValue = 1;
  runnerLives = 3;
  runnerObjects = [];
  runnerSpawnTimer = 0.8;
  runnerPlayer = { x: runnerCanvas.width * 0.12, y: runnerGround - 72, width: 52, height: 72, vy: 0, sliding: false, grounded: true };
  runnerOverlay.hidden = true;
  runnerScore.textContent = "0";
  runnerTime.textContent = "60";
  runnerCombo.textContent = "x1";
  if (runnerLivesText) {
    runnerLivesText.textContent = "3";
  }
  pickRunnerMusic();
  runnerLastTime = performance.now();
  runnerAnimation = window.requestAnimationFrame(runnerLoop);
}

function stopRunnerGame() {
  runnerActive = false;
  if (runnerAnimation) {
    window.cancelAnimationFrame(runnerAnimation);
    runnerAnimation = null;
  }
  stopRunnerMusic();
}

function endRunnerGame() {
  if (!runnerActive) {
    return;
  }
  const finalScore = Math.floor(runnerScoreValue);
  stopRunnerGame();
  runnerEnded = true;
  activeScoreboardGame = "runner";
  loadScoreboard().then(() => {
    const previous = scoreboard.find((entry) => entry.pseudo.toLowerCase() === (localStorage.getItem("immigre-score-pseudo") || "").toLowerCase());
    runnerOverlay.hidden = false;
    runnerOverlay.innerHTML = `
      <h2>${finalScore.toLocaleString("fr-FR")} points</h2>
      <p>${runnerTrack ? `Course sur ${escapeHtml(runnerTrack.title)}` : "Course terminée."}</p>
      <form class="score-submit-form" id="scoreSubmitForm">
        <input id="scorePseudo" type="text" maxlength="24" placeholder="Pseudo" value="${escapeHtml(localStorage.getItem("immigre-score-pseudo") || "")}" required />
        <button class="game-start-button" type="submit" data-runner-score="${finalScore}">Envoyer le score</button>
      </form>
      <p class="score-submit-note">${previous ? `Ton meilleur score actuel : ${previous.score}` : "Premier score avec ce pseudo."}</p>
      <button class="button secondary game-restart-button" type="button" id="runnerStart">Relancer</button>
    `;
  });
}

function runnerJump() {
  if (!runnerActive || !runnerPlayer.grounded) {
    return;
  }
  runnerPlayer.vy = -720;
  runnerPlayer.grounded = false;
}

function playGameSound(audio) {
  if (!audio) {
    return;
  }

  audio.currentTime = 0;
  audio.play().catch(() => {});
}

function placeTarget(target = gameTarget) {
  if (!gameBoard || !target) {
    return;
  }

  const isBonus = target.classList.contains("bonus");
  const boardRect = gameBoard.getBoundingClientRect();
  const targetSize = isBonus
    ? Math.min(Math.max(boardRect.width * 0.1, 62), 112)
    : Math.min(Math.max(boardRect.width * 0.08, 54), 96);
  const maxX = Math.max(boardRect.width - targetSize - 20, 20);
  const maxY = Math.max(boardRect.height - targetSize - 20, 20);
  const hudRect = gameHud.getBoundingClientRect();
  const safeTop = Math.max(10, hudRect.bottom - boardRect.top + 14);
  const x = 10 + Math.random() * (maxX - 10);
  const yMin = document.fullscreenElement === gameBoard || window.matchMedia("(max-width: 980px) and (orientation: landscape)").matches ? safeTop : 10;
  const y = yMin + Math.random() * Math.max(maxY - yMin, 10);

  target.style.width = `${targetSize}px`;
  target.style.height = `${targetSize}px`;
  target.style.left = `${x}px`;
  target.style.top = `${y}px`;
}

function hideBonusTargets() {
  bonusTargets.forEach((target) => target.classList.remove("active"));
}

function scheduleBonusTarget() {
  if (!gameActive) {
    return;
  }

  const nextDelay = 2800 + Math.random() * 4700;
  gameBonusTimer = window.setTimeout(() => {
    if (!gameActive || Math.random() > 0.72) {
      scheduleBonusTarget();
      return;
    }

    const target = Math.random() > 0.5
      ? document.querySelector('[data-game-target="sniper"]')
      : document.querySelector('[data-game-target="dunk"]');

    hideBonusTargets();
    placeTarget(target);
    target.classList.add("active");

    window.setTimeout(() => {
      target.classList.remove("active");
    }, target.dataset.gameTarget === "sniper" ? 1000 : 2000);

    scheduleBonusTarget();
  }, nextDelay);
}

function stopGame() {
  if (gameTimer) {
    window.clearInterval(gameTimer);
    gameTimer = null;
  }
  if (gameBonusTimer) {
    window.clearTimeout(gameBonusTimer);
    gameBonusTimer = null;
  }
  if (gameCountdownTimer) {
    window.clearInterval(gameCountdownTimer);
    gameCountdownTimer = null;
  }
  gameActive = false;
  gameStarting = false;
  gameFullscreen.hidden = false;
  gameTarget?.classList.remove("active");
  hideBonusTargets();
}

function endGame() {
  lastGameScore = gamePoints;
  lastGameBonusHits = gameBonusHits;
  lastGameMalusHits = gameMalusHits;
  stopGame();
  gameEnded = true;
  loadScoreboard().then(renderGameOver);
}

function cancelGameForPortrait() {
  stopGame();
  gameEnded = false;
  gameOverlay.hidden = false;
  gameOverlay.innerHTML = `
    <h2>Partie annulée</h2>
    <p>Mets ton téléphone en paysage pour relancer la partie.</p>
    <button class="game-start-button" type="button" id="gameStart">Je suis prêt</button>
  `;
}

function runGame() {
  gamePoints = 0;
  gameBonusHits = 0;
  gameMalusHits = 0;
  gameRemaining = 30;
  gameActive = true;
  gameStarting = false;
  gameEnded = false;
  gameScore.textContent = "0";
  gameTime.textContent = "30";
  gameOverlay.hidden = true;
  gameFullscreen.hidden = true;
  gameTarget.classList.add("active");
  placeTarget();
  scheduleBonusTarget();

  playGameSound(gameStartSound);

  if (gameTimer) {
    window.clearInterval(gameTimer);
  }

  gameTimer = window.setInterval(() => {
    gameRemaining -= 1;
    gameTime.textContent = String(gameRemaining);
    if (gameRemaining <= 0) {
      endGame();
    }
  }, 1000);
}

function startGame() {
  if (gameStarting || gameActive) {
    return;
  }

  gameEnded = false;

  if (isMobilePortraitGame()) {
    gameOverlay.hidden = false;
    gameOverlay.innerHTML = `
      <h2>Tourne ton téléphone</h2>
      <p>Mets ton téléphone en paysage pour lancer la partie.</p>
      <button class="game-start-button" type="button" id="gameStart">Je suis prêt</button>
    `;
    return;
  }

  gameStarting = true;
  let countdown = 3;
  gameOverlay.hidden = false;
  gameOverlay.innerHTML = `
    <h2>${countdown}</h2>
    <p>Prépare ta souris.</p>
  `;

  gameCountdownTimer = window.setInterval(() => {
    countdown -= 1;
    if (countdown > 0) {
      gameOverlay.querySelector("h2").textContent = String(countdown);
      return;
    }

    window.clearInterval(gameCountdownTimer);
    gameCountdownTimer = null;
    runGame();
  }, 1000);
}

function toggleGameFullscreen() {
  if (!gameBoard || gameActive || gameStarting) {
    return;
  }

  if (!gameBoard.requestFullscreen) {
    gameOverlay.hidden = false;
    gameOverlay.innerHTML = `
      <h2>Safari bloque le plein écran</h2>
      <p>Sur iPhone Safari, le plein écran n'est pas disponible pour ce type de jeu. Passe en paysage pour jouer.</p>
      <button class="game-start-button" type="button" id="gameStart">Lancer la partie</button>
    `;
    return;
  }

  if (document.fullscreenElement === gameBoard) {
    document.exitFullscreen().catch(() => {});
    return;
  }

  gameBoard.requestFullscreen?.().catch(() => {});
}

function refreshGameStartOverlay() {
  if (document.body.dataset.page !== "game") {
    return;
  }

  if (currentGameMode === "runner") {
    if (runnerActive || runnerEnded) {
      return;
    }

    runnerOverlay.hidden = false;
    runnerOverlay.innerHTML = isMobilePortraitGame()
      ? `
        <h2>Tourne ton téléphone</h2>
        <p>Mets ton téléphone en paysage pour lancer la course.</p>
        <button class="game-start-button" type="button" id="runnerStart">Je suis prêt</button>
      `
      : `
        <h2>Immigré Runner</h2>
        <p>Saute les galères, glisse sous les dramas, ramasse la hype.</p>
        <button class="game-start-button" type="button" id="runnerStart">Lancer la course</button>
      `;
    resizeRunnerCanvas();
    drawRunner();
    return;
  }

  if (gameActive || gameStarting || gameEnded) {
    return;
  }

  gameOverlay.hidden = false;
  gameOverlay.innerHTML = isMobilePortraitGame()
    ? `
      <h2>Tourne ton téléphone</h2>
      <p>Mets ton téléphone en paysage pour lancer la partie.</p>
      <button class="game-start-button" type="button" id="gameStart">Je suis prêt</button>
    `
    : `
      <h2>Prêt ?</h2>
      <p>30 secondes pour toucher le plus de cibles possible.</p>
      <button class="game-start-button" type="button" id="gameStart">Lancer la partie</button>
    `;
}

function updateCart() {
  cartCount.textContent = `${cart.length} article${cart.length > 1 ? "s" : ""}`;
  renderCart();
}

function parsePrice(value) {
  return Number(value.replace(" EUR", "").replace(",", ".")) || 0;
}

function formatPrice(value) {
  return `${value.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EUR`;
}

function renderCart() {
  if (!cartItems || !cartSubtotal || !cartTotal) {
    return;
  }

  if (cart.length === 0) {
    cartItems.innerHTML = `<p class="empty-cart-note">Ton panier est vide.</p>`;
  } else {
    cartItems.innerHTML = cart
      .map(
        (item) => `
          <article class="cart-item">
            <img src="${item.image}" alt="" />
            <div>
              <strong>${item.name}</strong>
              <span>${item.price}</span>
            </div>
          </article>
        `
      )
      .join("");
  }

  const subtotal = cart.reduce((total, item) => total + parsePrice(item.price), 0);
  const delivery = cart.length > 0 ? 4.99 : 0;
  cartSubtotal.textContent = formatPrice(subtotal);
  cartTotal.textContent = formatPrice(subtotal + delivery);
  renderPaymentSummary();
}

function cartGrandTotal() {
  const subtotal = cart.reduce((total, item) => total + parsePrice(item.price), 0);
  return subtotal + (cart.length > 0 ? 4.99 : 0);
}

function renderPaymentSummary() {
  if (!paymentItems || !paymentTotal) {
    return;
  }

  paymentItems.innerHTML = cart.length
    ? cart
        .map(
          (item) => `
            <article class="cart-item">
              <img src="${item.image}" alt="" />
              <div>
                <strong>${item.name}</strong>
                <span>${item.price}</span>
              </div>
            </article>
          `
        )
        .join("")
    : `<p class="empty-cart-note">Aucun article à payer.</p>`;
  paymentTotal.textContent = formatPrice(cartGrandTotal());
}

function updatePaymentMethod() {
  const selected = document.querySelector("[name='paymentMethod']:checked")?.value || "card";
  const isCard = selected === "card";

  cardPaymentFields.hidden = !isCard;
  lpsPaymentFields.hidden = isCard;
  document.querySelectorAll(".payment-method").forEach((method) => {
    method.classList.toggle("active", method.querySelector("input").checked);
  });

  cardPaymentFields.querySelectorAll("input").forEach((input) => {
    input.required = isCard;
  });
  lpsPaymentFields.querySelector("input").required = !isCard;
}

function updatePaymentChecks() {
  const digits = cardNumber.value.replace(/\D/g, "");
  const expiryOk = /^(0[1-9]|1[0-2])\/\d{2}$/.test(cardExpiry.value);
  const cvvOk = /^\d{3,4}$/.test(cardCvv.value);

  cardNumber.value = digits.replace(/(\d{4})(?=\d)/g, "$1 ").slice(0, 19);
  checkNumber.textContent = digits.length >= 12 ? "Numéro accepté" : "Numéro trop court";
  checkExpiry.textContent = expiryOk ? "Date valide" : "Date attendue : MM/AA";
  checkCvv.textContent = cvvOk ? "CVV valide" : "CVV invalide";

  checkNumber.classList.toggle("valid", digits.length >= 12);
  checkExpiry.classList.toggle("valid", expiryOk);
  checkCvv.classList.toggle("valid", cvvOk);
}

navButtons.forEach((button) => {
  button.addEventListener("click", () => {
    setPage(button.dataset.page);
    if (button.dataset.catalogJump) {
      window.setTimeout(() => setCatalogTab(button.dataset.catalogJump), 120);
    }
    if (button.dataset.scrollTarget) {
      window.setTimeout(() => document.querySelector(`#${button.dataset.scrollTarget}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 180);
    }
  });
});

themeToggle.addEventListener("click", () => {
  const currentTheme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  setTheme(currentTheme === "dark" ? "light" : "dark");
});

catalogTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    setCatalogTab(tab.dataset.catalogTab);
  });
});

sortSelect.addEventListener("change", renderCatalog);
randomButton.addEventListener("click", pickRandomTrack);
shuffleCover.addEventListener("click", pickRandomTrack);

radioRandomPlay?.addEventListener("click", toggleRadioPlayback);
radioRandomPrev?.addEventListener("click", playPreviousRadioTrack);
radioRandomNext?.addEventListener("click", () => playNextRadioTrack());

["input", "change", "pointerup", "touchend"].forEach((eventName) => {
  radioVolume?.addEventListener(eventName, () => updateSoundCloudVolumeFromInput(radioVolume));
});

radioRequestForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = radioRequestForm.querySelector("button[type='submit']");
  submitButton.disabled = true;
  submitButton.textContent = "Ajout...";

  try {
    await addRadioRequest(radioPseudo.value.trim(), radioUrl.value.trim());
    localStorage.setItem("immigre-radio-pseudo", radioPseudo.value.trim());
    radioUrl.value = "";
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Ajouter";
  }
});

radioQueueActivate?.addEventListener("click", activateRadioQueue);
radioQueueNext?.addEventListener("click", skipRadioRequest);

gameModeTabs.forEach((tab) => {
  tab.addEventListener("click", () => setGameMode(tab.dataset.gameMode));
});

runnerStart?.addEventListener("click", startRunnerGame);

window.addEventListener("keydown", (event) => {
  if (!runnerActive || document.body.dataset.page !== "game") {
    return;
  }

  if (event.code === "Space" || event.code === "ArrowUp") {
    event.preventDefault();
    runnerJump();
  }

  if (event.code === "ArrowDown") {
    event.preventDefault();
    runnerPlayer.sliding = true;
  }
});

window.addEventListener("keyup", (event) => {
  if (event.code === "ArrowDown") {
    runnerPlayer.sliding = false;
  }
});

let runnerTouchStartY = 0;
runnerCanvas?.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  runnerTouchStartY = event.clientY;
  runnerJump();
});
runnerCanvas?.addEventListener("pointerup", (event) => {
  event.preventDefault();
  if (event.clientY - runnerTouchStartY > 28) {
    runnerPlayer.sliding = true;
    window.setTimeout(() => {
      runnerPlayer.sliding = false;
    }, 450);
  }
});

productGrid.addEventListener("click", (event) => {
  if (!event.target.matches(".fake-buy")) {
    return;
  }

  const product = products[Number(event.target.dataset.productIndex)];
  if (product) {
    cart.push({ ...product });
  }
  updateCart();
  event.target.textContent = "Ajouté";
});

checkoutForm.addEventListener("submit", (event) => {
  event.preventDefault();
  setPage("payment");
});

paymentMethods.forEach((method) => {
  method.addEventListener("change", updatePaymentMethod);
});

[cardNumber, cardExpiry, cardCvv].forEach((input) => {
  input.addEventListener("input", updatePaymentChecks);
});

paymentForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const randomFailVideo = paymentFailVideos[Math.floor(Math.random() * paymentFailVideos.length)];
  paymentFailVideo.src = randomFailVideo;
  paymentFailVideo.load();
  paymentFailVideo.play().catch(() => {});
  checkoutResult.hidden = false;
  checkoutResult.scrollIntoView({ behavior: "smooth", block: "center" });
});

contactForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = contactForm.querySelector("button[type='submit']");
  const formData = new FormData(contactForm);

  contactResult.hidden = true;
  submitButton.disabled = true;
  submitButton.textContent = "Envoi en cours...";

  try {
    const response = await fetch(contactForm.action, {
      method: "POST",
      body: formData,
      headers: {
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      throw new Error("Erreur d'envoi");
    }

    contactForm.reset();
    contactResult.hidden = false;
    contactResult.className = "form-result success";
    contactResult.innerHTML = `
      <h2>Message envoyé</h2>
      <p>Merci, ton message a bien été transmis à Immigré Production.</p>
      <button class="button secondary nav-button" type="button" data-page="home">Retour à l'accueil</button>
    `;
  } catch {
    contactResult.hidden = false;
    contactResult.className = "form-result error";
    contactResult.innerHTML = `
      <h2>Envoi impossible</h2>
      <p>Le message n'a pas pu partir. Réessaie dans un instant ou écris à immigreproduction@gmail.com.</p>
    `;
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Envoyer le message";
  }
});

adminEnter.addEventListener("click", async () => {
  adminEnter.disabled = true;
  adminEnter.textContent = "Connexion...";
  adminUsername = adminUser.value.trim();
  adminPassword = adminPass.value;

  try {
    const response = await fetch("/api/products", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        username: adminUsername,
        password: adminPassword,
        products,
        dryRun: true,
      }),
    });

    if (response.ok) {
      sessionStorage.setItem("immigre-admin", "true");
      sessionStorage.setItem("immigre-admin-user", adminUsername);
      sessionStorage.setItem("immigre-admin-password", adminPassword);
      adminError.textContent = "";
      unlockAdmin();
      return;
    }

    adminError.textContent = "Identifiant ou mot de passe incorrect.";
  } catch {
    adminError.textContent = "Connexion admin impossible pour le moment.";
  } finally {
    adminEnter.disabled = false;
    adminEnter.textContent = "Entrer";
  }
});

adminSave.addEventListener("click", async () => {
  collectAdminProducts();
  adminSave.disabled = true;
  adminSave.textContent = "Sauvegarde...";

  try {
    await saveProducts();
    renderProducts();
    renderAdminProducts();
    adminSave.textContent = "Sauvegardé";
    window.setTimeout(() => {
      adminSave.textContent = "Sauvegarder";
    }, 1100);
  } catch {
    adminSave.textContent = "Erreur";
    adminError.textContent = "Sauvegarde impossible. Vérifie le mot de passe ou la configuration Cloudflare.";
  } finally {
    window.setTimeout(() => {
      adminSave.disabled = false;
      adminSave.textContent = "Sauvegarder";
    }, 1200);
  }
});

adminReset.addEventListener("click", async () => {
  products = structuredClone(defaultProducts);
  adminReset.disabled = true;

  try {
    await resetProducts();
    renderProducts();
    renderAdminProducts();
  } catch {
    adminError.textContent = "Reset impossible. Vérifie le mot de passe ou la configuration Cloudflare.";
  } finally {
    adminReset.disabled = false;
  }
});

adminScoreRefresh.addEventListener("click", () => {
  loadScoreboard();
});

adminScoreGame?.addEventListener("change", () => {
  activeScoreboardGame = adminScoreGame.value;
  loadScoreboard();
});

scoreboardRefresh.addEventListener("click", () => {
  loadScoreboard();
});

adminScoreResetAll.addEventListener("click", async () => {
  adminScoreResetAll.disabled = true;
  try {
    await resetScoreboard();
  } catch {
    adminError.textContent = "Reset scoreboard impossible.";
  } finally {
    adminScoreResetAll.disabled = false;
  }
});

adminScoreResetOne.addEventListener("click", async () => {
  const pseudo = adminScorePseudo.value.trim();
  if (!pseudo) {
    adminError.textContent = "Entre un pseudo à reset.";
    return;
  }

  adminScoreResetOne.disabled = true;
  try {
    await resetScoreboard(pseudo);
    adminScorePseudo.value = "";
  } catch {
    adminError.textContent = "Reset du pseudo impossible.";
  } finally {
    adminScoreResetOne.disabled = false;
  }
});

document.addEventListener("click", (event) => {
  const playButton = event.target.closest("[data-play-track]");

  if (playButton) {
    playTrackFromButton(playButton);
  }

  const toggleButton = event.target.closest("[data-clip-toggle]");
  if (toggleButton) {
    const video = toggleButton.closest(".clip-slot")?.querySelector(".clip-player");
    if (video?.paused) {
      video.play().catch(() => {});
      toggleButton.textContent = "Pause";
    } else if (video) {
      video.pause();
      toggleButton.textContent = "Play";
    }
  }

  const soundButton = event.target.closest("[data-clip-sound]");
  if (soundButton) {
    const video = soundButton.closest(".clip-slot")?.querySelector(".clip-player");
    if (video) {
      video.muted = !video.muted;
      clipSoundEnabled = !video.muted;
      soundButton.textContent = video.muted ? "Son" : "Muet";
    }
  }

  if (event.target.closest("#gameStart")) {
    startGame();
    return;
  }

  if (event.target.closest("#runnerStart")) {
    startRunnerGame();
    return;
  }

  if (event.target.closest("#gameFullscreen")) {
    toggleGameFullscreen();
    return;
  }

  const targetButton = event.target.closest("[data-game-target]");
  if (targetButton && gameActive) {
    const targetType = targetButton.dataset.gameTarget;
    const points = targetType === "sniper" ? 3 : targetType === "dunk" ? 2 : 1;
    updateGameScore(points);
    if (targetType === "sniper") {
      gameBonusHits += 1;
      playGameSound(gameSniperSound);
      targetButton.classList.remove("active");
    } else if (targetType === "dunk") {
      gameBonusHits += 1;
      playGameSound(gameDunkSound);
      targetButton.classList.remove("active");
    } else {
      placeTarget(gameTarget);
    }
    return;
  }

  if (gameActive && event.target.closest("#gameBoard")) {
    gameMalusHits += 1;
    updateGameScore(-1);
  }
});

document.addEventListener("input", (event) => {
  const clipVolumeInput = event.target.closest("[data-clip-volume]");
  if (clipVolumeInput) {
    clipVolume = Number(clipVolumeInput.value) / 100;
    clipSoundEnabled = clipVolume > 0;
    document.querySelectorAll("[data-clip-volume]").forEach((input) => {
      input.value = clipVolumeInput.value;
    });
    document.querySelectorAll(".clip-player").forEach(applyClipVolume);
    document.querySelectorAll("[data-clip-sound]").forEach((button) => {
      button.textContent = clipSoundEnabled ? "Muet" : "Son";
    });
  }

  const soundCloudInput = event.target.closest("[data-soundcloud-volume]");
  if (soundCloudInput) {
    updateSoundCloudVolumeFromInput(soundCloudInput);
  }
});

document.addEventListener("submit", async (event) => {
  if (!event.target.matches("#scoreSubmitForm")) {
    return;
  }

  event.preventDefault();
  const pseudoInput = event.target.querySelector("#scorePseudo");
  const submitButton = event.target.querySelector("button[type='submit']");
  const pseudo = pseudoInput.value.trim();
  const runnerScoreValue = Number(submitButton.dataset.runnerScore || 0);
  const scoreToSubmit = runnerScoreValue || lastGameScore;
  const isRunnerScore = Boolean(runnerScoreValue);

  submitButton.disabled = true;
  submitButton.textContent = "Envoi...";

  try {
    activeScoreboardGame = isRunnerScore ? "runner" : "";
    const result = await submitScore(pseudo, scoreToSubmit);
    localStorage.setItem("immigre-score-pseudo", pseudo);
    const note = event.target.closest(".game-overlay, .runner-overlay")?.querySelector(".score-submit-note");
    if (note) {
      note.textContent = result.accepted
        ? "Score enregistré."
        : `Score non enregistré : ton meilleur score avec ce pseudo est ${result.previous.score}.`;
    }
  } catch {
    submitButton.disabled = false;
    submitButton.textContent = "Envoyer le score";
    const note = event.target.closest(".game-overlay, .runner-overlay")?.querySelector(".score-submit-note");
    if (note) {
      note.textContent = "Impossible d'envoyer le score pour le moment.";
    }
    return;
  }

  submitButton.textContent = "Score envoyé";
});

emptyCart.addEventListener("click", () => {
  cart = [];
  updateCart();
  document.querySelectorAll(".fake-buy").forEach((button) => {
    button.textContent = "Commander";
  });
});

function showClipTitle(slot) {
  window.clearTimeout(clipTitleTimer);
  slot.classList.add("show-copy");
  clipTitleTimer = window.setTimeout(() => {
    slot.classList.remove("show-copy");
  }, 1400);
}

function stopAllClips() {
  clipSlots.forEach((slot) => {
    const video = slot.querySelector(".clip-player");
    slot.classList.remove("active", "show-copy");
    if (video) {
      unloadClipVideo(video);
    }
  });
  activeClipSlot = null;
}

function activateClip(slot) {
  if (!slot || activeClipSlot === slot) {
    return;
  }

  clipSlots.forEach((item) => {
    const video = item.querySelector(".clip-player");
    const active = item === slot;

    if (active) {
      item.classList.add("active");
      loadClipVideo(video);
      if (video) {
        applyClipVolume(video);
        video.play().catch(() => {
          video.muted = true;
          video.play().catch(() => {});
          item.querySelector("[data-clip-sound]").textContent = "Son";
        });
      }
      item.querySelector("[data-clip-toggle]").textContent = "Pause";
      item.querySelector("[data-clip-sound]").textContent = clipSoundEnabled ? "Muet" : "Son";
      item.querySelector("[data-clip-volume]").value = Math.round(clipVolume * 100);
    } else {
      item.classList.remove("active", "show-copy");
      if (video) {
        if (isCompactClipViewport()) {
          unloadClipVideo(video);
        } else {
          video.pause();
          video.currentTime = 0;
        }
      }
    }
  });

  activeClipSlot = slot;
  showClipTitle(slot);
}

function updateActiveClips() {
  if (!document.querySelector("#clipsPage.active")) {
    return;
  }

  let closestSlot = null;
  let closestDistance = Number.POSITIVE_INFINITY;
  const middle = window.innerHeight / 2;

  clipSlots.forEach((slot) => {
    const rect = slot.getBoundingClientRect();
    const distance = Math.abs(rect.top + rect.height / 2 - middle);
    if (distance < closestDistance) {
      closestDistance = distance;
      closestSlot = slot;
    }
  });

  activateClip(closestSlot);
}

function setupClipObserver() {
  if (clipObserver || !("IntersectionObserver" in window)) {
    return;
  }

  clipObserver = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

      if (visible) {
        activateClip(visible.target);
      }
    },
    {
      threshold: [0.55, 0.7],
    }
  );

  clipSlots.forEach((slot) => clipObserver.observe(slot));
}

setupClipObserver();
window.addEventListener("popstate", () => {
  const page = window.location.pathname.replace("/", "") || "home";
  setPage(page);
});

function handleGameOrientationChange() {
  window.setTimeout(() => {
    if (currentGameMode === "runner") {
      if (runnerActive && isMobilePortraitGame()) {
        stopRunnerGame();
        runnerEnded = false;
      }
      refreshGameStartOverlay();
      return;
    }

    if (gameEnded) {
      return;
    }

    if ((gameActive || gameStarting) && isMobilePortraitGame()) {
      cancelGameForPortrait();
      return;
    }

    refreshGameStartOverlay();
  }, 250);
}

window.addEventListener("orientationchange", handleGameOrientationChange);
window.addEventListener("resize", handleGameOrientationChange);

setTheme(localStorage.getItem("immigre-theme") || "dark");
if (sessionStorage.getItem("immigre-admin") === "true") {
  unlockAdmin();
}
renderCatalog();
renderAlbums();
renderNewTracks();
renderRandomTrack();
updateHeroStats();
loadDynamicTracks();
updatePaymentMethod();
updatePaymentChecks();
loadProducts();
loadScoreboard();
if (radioVolume) {
  soundCloudVolume = Number(localStorage.getItem("immigre-radio-volume") || soundCloudVolume);
  applySoundCloudVolume();
}
if (radioQueueActivate) {
  radioQueueActive = localStorage.getItem("immigre-radio-queue-active") === "true";
  if (radioQueueActive) {
    radioQueueActivate.textContent = "Activée";
    radioQueueActivate.disabled = true;
  }
}
if (radioPseudo) {
  radioPseudo.value = localStorage.getItem("immigre-radio-pseudo") || "";
}

const initialPage = window.location.pathname.replace("/", "") || "home";
setPage(initialPage);


