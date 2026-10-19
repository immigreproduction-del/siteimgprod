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
  srcUrl,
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
  srcUrl,
  artwork,
  src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(srcUrl)}&color=%23e4572e&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false`,
}));

const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent)
  || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isAndroidDevice = /Android/i.test(navigator.userAgent);
document.documentElement.classList.toggle("is-ios", isIOSDevice);

function setupHomeInstallChoices() {
  const iosLinks = [...document.querySelectorAll("[data-home-ios-install]")];
  const androidLinks = [...document.querySelectorAll("[data-home-android-install]")];
  if (!iosLinks.length || !androidLinks.length) {
    return;
  }

  if (isAndroidDevice) {
    iosLinks.forEach((link) => {
      link.hidden = true;
      link.addEventListener("click", (event) => {
        event.preventDefault();
        androidLinks[0]?.click();
      });
    });
    androidLinks.forEach((link) => { link.hidden = false; });
    return;
  }

  if (isIOSDevice) {
    androidLinks.forEach((link) => { link.hidden = true; });
    iosLinks.forEach((link) => { link.hidden = false; });
  }
}

let tracks = [...prod2Tracks, ...prod1Tracks];

const albums = [
  {
    id: "kronikes-anciennes",
    title: "Kronikes Anciennes",
    year: "Album",
    url: "https://soundcloud.com/immigreproduction2/sets/kronikes-anciennes",
    artwork: "https://i1.sndcdn.com/artworks-x9qr1g0F4mI48ntj-m3lAGg-t500x500.jpg",
    description: "Vraie playlist SoundCloud des anciens titres.",
    accent: "green",
    tracks: ["Le prélude d'Elzen", "La commu de Kafka", "Son envie de rager", "Roulette All", "Ne me ban pas encore"],
  },
  {
    id: "summer-mix-2026",
    title: "Summer Mix 2026",
    year: "2026",
    url: "https://soundcloud.com/immigreproduction2/sets/summer-mix-2026",
    artwork: "https://i1.sndcdn.com/artworks-KQD4rcbmOMr50N8X-nfZByg-t500x500.jpg",
    description: "Vraie playlist SoundCloud pour les remixes 2026 et les sorties estivales.",
    accent: "orange",
    tracks: ["EPIC AEEM (2026 REMIX)", "Sup_NoNo OutRun (2026 REMIX)", "K Kom Kanet (2026 REMIX)", "SYNTHWAVE AEEM (2026 REMIX)", "Fafanou grosse merde (2026 REMIX)"],
  },
];
let albumsReady = false;
let albumsLoading = false;
let albumsLoadError = "";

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
let adminUsername = "";
let adminPassword = "";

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
const globalMusicPlayer = document.querySelector("#globalMusicPlayer");
const globalPlayerArtwork = document.querySelector("#globalPlayerArtwork");
const globalPlayerTitle = document.querySelector("#globalPlayerTitle");
const globalPlayerToggle = document.querySelector("#globalPlayerToggle");
const globalPlayerShuffle = document.querySelector("#globalPlayerShuffle");
const globalPlayerPrevious = document.querySelector("#globalPlayerPrevious");
const globalPlayerNext = document.querySelector("#globalPlayerNext");
const globalPlayerRepeat = document.querySelector("#globalPlayerRepeat");
const globalPlayerQueueToggle = document.querySelector("#globalPlayerQueueToggle");
const globalPlayerQueueCount = document.querySelector("#globalPlayerQueueCount");
const globalPlayerQueue = document.querySelector("#globalPlayerQueue");
const globalPlayerQueueList = document.querySelector("#globalPlayerQueueList");
const globalPlayerQueueClear = document.querySelector("#globalPlayerQueueClear");
const globalPlayerProgress = document.querySelector("#globalPlayerProgress");
const globalPlayerCurrentTime = document.querySelector("#globalPlayerCurrentTime");
const globalPlayerDuration = document.querySelector("#globalPlayerDuration");
const globalPlayerVolume = document.querySelector("#globalPlayerVolume");
const globalPlayerIframe = document.querySelector("#globalPlayerIframe");
const globalPlayerClose = document.querySelector("#globalPlayerClose");
const globalPlayerReopen = document.querySelector("#globalPlayerReopen");
const heroTrackCount = document.querySelector("#heroTrackCount");
const heroAlbumCount = document.querySelector("#heroAlbumCount");
const heroClipCount = document.querySelector("#heroClipCount");
const catalogTitle = document.querySelector("#catalogTitle");
const catalogTabs = document.querySelectorAll(".catalog-tab");
const catalogViews = document.querySelectorAll(".catalog-view");
const sortSelect = document.querySelector("#sortSelect");
const communityAccountActions = document.querySelector("#communityAccountActions");
const communityLoginButton = document.querySelector("#communityLoginButton");
const communityRegisterButton = document.querySelector("#communityRegisterButton");
const communityAuthPanel = document.querySelector("#communityAuthPanel");
const communityAuthForm = document.querySelector("#communityAuthForm");
const communityAuthEyebrow = document.querySelector("#communityAuthEyebrow");
const communityAuthTitle = document.querySelector("#communityAuthTitle");
const communityAuthClose = document.querySelector("#communityAuthClose");
const communityUsername = document.querySelector("#communityUsername");
const communityPassword = document.querySelector("#communityPassword");
const communityAuthSubmit = document.querySelector("#communityAuthSubmit");
const communityAuthSwitch = document.querySelector("#communityAuthSwitch");
const communityAuthError = document.querySelector("#communityAuthError");
const communityPasswordWarning = document.querySelector("#communityPasswordWarning");
const communityUserPanel = document.querySelector("#communityUserPanel");
const communityCurrentUser = document.querySelector("#communityCurrentUser");
const communityCreatePlaylist = document.querySelector("#communityCreatePlaylist");
const communityLogout = document.querySelector("#communityLogout");
const communityCreateForm = document.querySelector("#communityCreateForm");
const communityPlaylistName = document.querySelector("#communityPlaylistName");
const communityCreateCover = document.querySelector("#communityCreateCover");
const communityCreateCoverPreview = document.querySelector("#communityCreateCoverPreview");
const communityPlaylistGrid = document.querySelector("#communityPlaylistGrid");
const accountPlaylistGrid = document.querySelector("#accountPlaylistGrid");
const favoritePlaylistGrid = document.querySelector("#favoritePlaylistGrid");
const communityPlaylistEditor = document.querySelector("#communityPlaylistEditor");
const communityPlaylistPicker = document.querySelector("#communityPlaylistPicker");
const playlistDetail = document.querySelector("#playlistDetail");
const profileDetail = document.querySelector("#profileDetail");
const wrappedContent = document.querySelector("#wrappedContent");
const communityProfileForm = document.querySelector("#communityProfileForm");
const communityProfileDisplayName = document.querySelector("#communityProfileDisplayName");
const communityProfileBio = document.querySelector("#communityProfileBio");
const communityProfileAvatar = document.querySelector("#communityProfileAvatar");
const communityProfilePreview = document.querySelector("#communityProfilePreview");
const communityProfileFrame = document.querySelector("#communityProfileFrame");
const communityProfileHeading = document.querySelector("#communityProfileHeading");
const communityProfileHandle = document.querySelector("#communityProfileHandle");
const communityProfileMemberSince = document.querySelector("#communityProfileMemberSince");
const communityProfileError = document.querySelector("#communityProfileError");
const communityProfilePlaylistCount = document.querySelector("#communityProfilePlaylistCount");
const communityProfileTrackCount = document.querySelector("#communityProfileTrackCount");
const communityProfileLikeCount = document.querySelector("#communityProfileLikeCount");
const communityProfileFavoriteCount = document.querySelector("#communityProfileFavoriteCount");
const communityPasswordForm = document.querySelector("#communityPasswordForm");
const communityCurrentPassword = document.querySelector("#communityCurrentPassword");
const communityNewPassword = document.querySelector("#communityNewPassword");
const communityConfirmPassword = document.querySelector("#communityConfirmPassword");
const communityPasswordSubmit = document.querySelector("#communityPasswordSubmit");
const communityPasswordStatus = document.querySelector("#communityPasswordStatus");
const communityCloseSessions = document.querySelector("#communityCloseSessions");
const communityActivityToggle = document.querySelector("#communityActivityToggle");
const communityExportAccount = document.querySelector("#communityExportAccount");
const communityDeleteAccount = document.querySelector("#communityDeleteAccount");
const accountRecentTracks = document.querySelector("#accountRecentTracks");
const accountNavButton = document.querySelector("#accountNavButton");
const accountPageTitle = document.querySelector("#accountPageTitle");
const accountGuestView = document.querySelector("#accountGuestView");
const accountGuestCard = document.querySelector("#accountGuestCard");
const accountPageAuthPanel = document.querySelector("#accountPageAuthPanel");
const accountPageAuthForm = document.querySelector("#accountPageAuthForm");
const accountPageAuthEyebrow = document.querySelector("#accountPageAuthEyebrow");
const accountPageAuthTitle = document.querySelector("#accountPageAuthTitle");
const accountPageAuthClose = document.querySelector("#accountPageAuthClose");
const accountPageUsername = document.querySelector("#accountPageUsername");
const accountPagePassword = document.querySelector("#accountPagePassword");
const accountPagePasswordWarning = document.querySelector("#accountPagePasswordWarning");
const accountPageAuthSubmit = document.querySelector("#accountPageAuthSubmit");
const accountPageAuthError = document.querySelector("#accountPageAuthError");
const accountMemberView = document.querySelector("#accountMemberView");
const accountPageLogin = document.querySelector("#accountPageLogin");
const accountPageRegister = document.querySelector("#accountPageRegister");
const accountWelcomeModal = document.querySelector("#accountWelcomeModal");
const accountModalIntro = document.querySelector("#accountModalIntro");
const welcomeLoginButton = document.querySelector("#welcomeLoginButton");
const welcomeRegisterButton = document.querySelector("#welcomeRegisterButton");
const activityConsentModal = document.querySelector("#activityConsentModal");
const activityConsentAccept = document.querySelector("#activityConsentAccept");
const activityConsentDecline = document.querySelector("#activityConsentDecline");
const dailyVoteCard = document.querySelector("#dailyVoteCard");
const dailyVoteDate = document.querySelector("#dailyVoteDate");
const dailyVoteCardKeur = document.querySelector("#dailyVoteCardKeur");
const dailyVoteCardOuin = document.querySelector("#dailyVoteCardOuin");
const dailyVoteCardStatus = document.querySelector("#dailyVoteCardStatus");
const dailyVoteModal = document.querySelector("#dailyVoteModal");
const dailyVotePrompt = document.querySelector("#dailyVotePrompt");
const dailyVoteResults = document.querySelector("#dailyVoteResults");
const dailyVoteResultsTitle = document.querySelector("#dailyVoteResultsTitle");
const dailyVoteResultsKeur = document.querySelector("#dailyVoteResultsKeur");
const dailyVoteResultsOuin = document.querySelector("#dailyVoteResultsOuin");
const dailyVoteBarKeur = document.querySelector("#dailyVoteBarKeur");
const dailyVoteBarOuin = document.querySelector("#dailyVoteBarOuin");
const dailyVoteYourChoice = document.querySelector("#dailyVoteYourChoice");
const dailyVoteVoters = document.querySelector("#dailyVoteVoters");
const dailyVoteGuestNote = document.querySelector("#dailyVoteGuestNote");
const dailyVoteRankingKeur = document.querySelector("#dailyVoteRankingKeur");
const dailyVoteRankingOuin = document.querySelector("#dailyVoteRankingOuin");
const dailyVoteRankingTie = document.querySelector("#dailyVoteRankingTie");
const dailyVoteHistory = document.querySelector("#dailyVoteHistory");
const dailyVoteClose = document.querySelector("#dailyVoteClose");
const socialFeed = document.querySelector("#socialFeed");
const socialComposer = document.querySelector("#socialComposer");
const socialComposerCard = document.querySelector("#socialComposerCard");
const socialComposerGuest = document.querySelector("#socialComposerGuest");
const socialPostBody = document.querySelector("#socialPostBody");
const socialComposerCount = document.querySelector("#socialComposerCount");
const socialMediaUpload = document.querySelector("#socialMediaUpload");
const socialMediaPreview = document.querySelector("#socialMediaPreview");
const socialMediaRemove = document.querySelector("#socialMediaRemove");
const socialShareCurrent = document.querySelector("#socialShareCurrent");
const socialComposerStatus = document.querySelector("#socialComposerStatus");
const socialPostSubmit = document.querySelector("#socialPostSubmit");
const socialGuestLogin = document.querySelector("#socialGuestLogin");
const socialRefresh = document.querySelector("#socialRefresh");
const socialUploadDialog = document.querySelector("#socialUploadDialog");
const socialMediaFile = document.querySelector("#socialMediaFile");
const socialUploadProgress = document.querySelector("#socialUploadProgress");
const socialUploadProgressBar = document.querySelector("#socialUploadProgressBar");
const socialUploadProgressLabel = document.querySelector("#socialUploadProgressLabel");
const socialUploadStatus = document.querySelector("#socialUploadStatus");
const socialUploadDropzone = document.querySelector(".social-upload-dropzone");
const socialNotificationsButton = document.querySelector("#socialNotificationsButton");
const socialNotificationsBadge = document.querySelector("#socialNotificationsBadge");
const socialNotificationsPanel = document.querySelector("#socialNotificationsPanel");
const socialNotificationsList = document.querySelector("#socialNotificationsList");
const socialNotificationsSummary = document.querySelector("#socialNotificationsSummary");
const socialNotificationsRead = document.querySelector("#socialNotificationsRead");
const socialNotificationsClose = document.querySelector("#socialNotificationsClose");
const socialSidebarNotifications = document.querySelector("#socialSidebarNotifications");
const socialSidebarBadge = document.querySelector("#socialSidebarBadge");
const socialSidebarCompose = document.querySelector("#socialSidebarCompose");
const socialSidebarAccountAvatar = document.querySelector("#socialSidebarAccountAvatar");
const socialSidebarAccountName = document.querySelector("#socialSidebarAccountName");
const socialSidebarAccountHandle = document.querySelector("#socialSidebarAccountHandle");
const socialSurfaceTabs = document.querySelectorAll("[data-social-surface]");
const socialTimelineSurface = document.querySelector("#socialTimelineSurface");
const socialRightSidebar = document.querySelector(".social-right-sidebar");
const socialComposerAvatar = document.querySelector("#socialComposerAvatar");
const socialActiveMemberCount = document.querySelector("#socialActiveMemberCount");
const socialRecentMembers = document.querySelector("#socialRecentMembers");
const socialTrendingList = document.querySelector("#socialTrendingList");
const webKommuCenter = document.querySelector("#webKommuCenter");
const webKommuOnline = document.querySelector("#webKommuOnline");
const webKommuPosts = document.querySelector("#webKommuPosts");
const webKommuComments = document.querySelector("#webKommuComments");
const webKommuListens = document.querySelector("#webKommuListens");
const webKommuActivity = document.querySelector("#webKommuActivity");
const webKommuPopular = document.querySelector("#webKommuPopular");
const webKommuRefresh = document.querySelector("#webKommuRefresh");
const webKommuCompose = document.querySelector("#webKommuCompose");
const socialThemeToggle = document.querySelector("#socialThemeToggle");
const socialNotificationToast = document.querySelector("#socialNotificationToast");
const socialNotificationToastOpen = document.querySelector("#socialNotificationToastOpen");
const socialNotificationToastClose = document.querySelector("#socialNotificationToastClose");
const socialNotificationToastAvatar = document.querySelector("#socialNotificationToastAvatar");
const socialNotificationToastTitle = document.querySelector("#socialNotificationToastTitle");
const socialNotificationToastText = document.querySelector("#socialNotificationToastText");
const socialSearchInput = document.querySelector("#socialSearchInput");
const socialFavoritesToggle = document.querySelector("#socialFavoritesToggle");
const socialPollToggle = document.querySelector("#socialPollToggle");
const socialPollEditor = document.querySelector("#socialPollEditor");
const socialPollQuestion = document.querySelector("#socialPollQuestion");
const socialPollOptions = document.querySelector("#socialPollOptions");
const socialPollAddOption = document.querySelector("#socialPollAddOption");
const socialMentionMenu = document.querySelector("#socialMentionMenu");
const socialEmotePicker = document.querySelector("#socialEmotePicker");
const socialEmoteSearch = document.querySelector("#socialEmoteSearch");
const socialEmoteGrid = document.querySelector("#socialEmoteGrid");
const socialComposerEmotePreview = document.querySelector("#socialComposerEmotePreview");
const socialMediaLightbox = document.querySelector("#socialMediaLightbox");
const socialMediaLightboxImage = document.querySelector("#socialMediaLightboxImage");
const radioNow = document.querySelector("#radioNow");
const radioRandomPlay = document.querySelector("#radioRandomPlay");
const radioRandomPrev = document.querySelector("#radioRandomPrev");
const radioRandomNext = document.querySelector("#radioRandomNext");
const radioRandomPlayer = document.querySelector("#radioRandomPlayer");
const radioVolume = document.querySelector("#radioVolume");
const radioStatus = document.querySelector("#radioStatus");
const radioTrackPosition = document.querySelector("#radioTrackPosition");
const radioNextTrack = document.querySelector("#radioNextTrack");
const radioHistoryList = document.querySelector("#radioHistory");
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
const clipScroll = document.querySelector("#clipScroll");
const sharedKlips = window.ImmigreKlips?.all?.() || [];
if (clipScroll) {
  clipScroll.innerHTML = sharedKlips.map((klip, index) => `<article class="clip-slot clip-slot-youtube-native${index === 0 ? " active" : ""}" data-clip="${index + 1}" data-clip-title="${escapeHtml(klip.title)}" data-clip-youtube-id="${escapeHtml(klip.youtubeId)}"><div class="clip-player clip-youtube-shell" aria-label="Lecteur YouTube : ${escapeHtml(klip.title)}"><div class="clip-youtube-target" data-clip-youtube-target></div></div><a class="clip-youtube-fallback" href="https://www.youtube.com/watch?v=${encodeURIComponent(klip.youtubeId)}" target="_blank" rel="noreferrer">Voir sur YouTube</a></article>`).join("");
}
const clipSlots = document.querySelectorAll(".clip-slot");
const clipSlotList = [...clipSlots];
const clipPrevious = document.querySelector("#clipPrevious");
const clipNext = document.querySelector("#clipNext");
const clipDeckPosition = document.querySelector("#clipDeckPosition");
const clipDeckTitle = document.querySelector("#clipDeckTitle");
const themeToggle = document.querySelector("#themeToggle");
const themeLabel = document.querySelector("#themeLabel");
const nightModeToggle = document.querySelector("#nightModeToggle");
const nightModeLabel = document.querySelector("#nightModeLabel");
const nightStage = document.querySelector("#nightStage");
const nightStageClose = document.querySelector("#nightStageClose");
const nightStageArtwork = document.querySelector("#nightStageArtwork");
const nightStageAccount = document.querySelector("#nightStageAccount");
const nightStageTitle = document.querySelector("#nightStageTitle");
const nightStageHint = document.querySelector("#nightStageHint");
const nightConfetti = document.querySelector("#nightConfetti");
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
const adminKafblindtestReset = document.querySelector("#adminKafblindtestReset");
const adminKafblindtestStatus = document.querySelector("#adminKafblindtestStatus");
const adminKafmillionReset = document.querySelector("#adminKafmillionReset");
const adminKafmillionStatus = document.querySelector("#adminKafmillionStatus");
const adminCommunityUsername = document.querySelector("#adminCommunityUsername");
const adminCommunityPassword = document.querySelector("#adminCommunityPassword");
const adminCommunityResetPassword = document.querySelector("#adminCommunityResetPassword");
const adminCommunityPasswordResult = document.querySelector("#adminCommunityPasswordResult");
const adminCommunityPlaylistList = document.querySelector("#adminCommunityPlaylistList");
const adminCommunityPlaylistRefresh = document.querySelector("#adminCommunityPlaylistRefresh");
const adminControlTabs = document.querySelectorAll("[data-admin-control-tab]");
const adminControlPanels = document.querySelectorAll("[data-admin-control-panel]");
const adminControlHealth = document.querySelector("#adminControlHealth");
const adminHealthSummary = document.querySelector("#adminHealthSummary");
const adminHealthServices = document.querySelector("#adminHealthServices");
const adminHealthAlerts = document.querySelector("#adminHealthAlerts");
const adminHealthDiagnostics = document.querySelector("#adminHealthDiagnostics");
const adminHealthUpdated = document.querySelector("#adminHealthUpdated");
const adminHealthRefresh = document.querySelector("#adminHealthRefresh");
const adminControlKpis = document.querySelector("#adminControlKpis");
const adminControlActiveOperations = document.querySelector("#adminControlActiveOperations");
const adminControlOperations = document.querySelector("#adminControlOperations");
const adminControlAudit = document.querySelector("#adminControlAudit");
const adminControlRefresh = document.querySelector("#adminControlRefresh");
const adminOperationForm = document.querySelector("#adminOperationForm");
const adminOperationType = document.querySelector("#adminOperationType");
const adminOperationTitle = document.querySelector("#adminOperationTitle");
const adminOperationValue = document.querySelector("#adminOperationValue");
const adminOperationValueLabel = document.querySelector("#adminOperationValueLabel");
const adminOperationStart = document.querySelector("#adminOperationStart");
const adminOperationEnd = document.querySelector("#adminOperationEnd");
const adminOperationStatus = document.querySelector("#adminOperationStatus");
const adminOperationPopupEnabled = document.querySelector("#adminOperationPopupEnabled");
const adminOperationPopupFields = document.querySelector("#adminOperationPopupFields");
const adminOperationPopupMessage = document.querySelector("#adminOperationPopupMessage");
const adminOperationPopupImage = document.querySelector("#adminOperationPopupImage");
const adminOperationPopupCta = document.querySelector("#adminOperationPopupCta");
const adminOperationPopupUrl = document.querySelector("#adminOperationPopupUrl");
const adminOperationPopupDisplay = document.querySelector("#adminOperationPopupDisplay");
const adminOperationPopupFrequency = document.querySelector("#adminOperationPopupFrequency");
const adminOperationPopupPreview = document.querySelector("#adminOperationPopupPreview");
const adminGameControlForm = document.querySelector("#adminGameControlForm");
const adminKafmillionDailyLimit = document.querySelector("#adminKafmillionDailyLimit");
const adminGameControlStatus = document.querySelector("#adminGameControlStatus");
const adminMissionForm = document.querySelector("#adminMissionForm");
const adminMissionDay = document.querySelector("#adminMissionDay");
const adminMissionSelectors = document.querySelector("#adminMissionSelectors");
const adminMissionPreview = document.querySelector("#adminMissionPreview");
const adminMissionStatus = document.querySelector("#adminMissionStatus");
const adminMemberSearchForm = document.querySelector("#adminMemberSearchForm");
const adminMemberSearch = document.querySelector("#adminMemberSearch");
const adminControlMembers = document.querySelector("#adminControlMembers");
const adminKafpointsAdjustForm = document.querySelector("#adminKafpointsAdjustForm");
const adminKafpointsMember = document.querySelector("#adminKafpointsMember");
const adminKafpointsAmount = document.querySelector("#adminKafpointsAmount");
const adminKafpointsReason = document.querySelector("#adminKafpointsReason");
const adminKafpointsAdjustStatus = document.querySelector("#adminKafpointsAdjustStatus");
const adminKafmillionPersonalBonusForm = document.querySelector("#adminKafmillionPersonalBonusForm");
const adminKafmillionPersonalBonusMembers = document.querySelector("#adminKafmillionPersonalBonusMembers");
const adminKafmillionPersonalBonusGames = document.querySelector("#adminKafmillionPersonalBonusGames");
const adminKafmillionPersonalBonusExpires = document.querySelector("#adminKafmillionPersonalBonusExpires");
const adminKafmillionPersonalBonusReason = document.querySelector("#adminKafmillionPersonalBonusReason");
const adminKafmillionPersonalBonusStatus = document.querySelector("#adminKafmillionPersonalBonusStatus");
const adminKafmillionActiveGrants = document.querySelector("#adminKafmillionActiveGrants");
const adminNotificationForm = document.querySelector("#adminNotificationForm");
const adminNotificationTitle = document.querySelector("#adminNotificationTitle");
const adminNotificationMessage = document.querySelector("#adminNotificationMessage");
const adminNotificationImage = document.querySelector("#adminNotificationImage");
const adminNotificationCta = document.querySelector("#adminNotificationCta");
const adminNotificationUrl = document.querySelector("#adminNotificationUrl");
const adminNotificationAudience = document.querySelector("#adminNotificationAudience");
const adminNotificationDisplay = document.querySelector("#adminNotificationDisplay");
const adminNotificationPriority = document.querySelector("#adminNotificationPriority");
const adminNotificationFrequency = document.querySelector("#adminNotificationFrequency");
const adminNotificationStart = document.querySelector("#adminNotificationStart");
const adminNotificationEnd = document.querySelector("#adminNotificationEnd");
const adminNotificationChannel = document.querySelector("#adminNotificationChannel");
const adminNotificationChannelHint = document.querySelector("#adminNotificationChannelHint");
const adminNotificationInAppFields = document.querySelectorAll("[data-admin-notification-in-app]");
const adminNotificationPreview = document.querySelector("#adminNotificationPreview");
const adminAnnouncementList = document.querySelector("#adminAnnouncementList");
const adminNotificationDelivery = document.querySelector("#adminNotificationDelivery");
const adminNotificationStatus = document.querySelector("#adminNotificationStatus");
const publicScoreboardList = document.querySelector("#publicScoreboardList");
const scoreboardRefresh = document.querySelector("#scoreboardRefresh");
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
const dailyKafmusicGame = document.querySelector("#dailyKafmusicGame");
const webDailyKafmusicAudio = document.querySelector("#webDailyKafmusicAudio");
const webBlindtestGame = document.querySelector("#webBlindtestGame");
const webBlindtestAudio = document.querySelector("#webBlindtestAudio");
const webBlindtestState = { active: false, countdown: false, answered: false, round: 0, score: 0, pool: [], current: null, options: [], roundStartedAt: 0, roundDurationMs: 8500, correctTimeMs: 0, timer: null, nextTimer: null, countdownTimer: null, audioToken: 0, sound: true };
let dailyKafmusicTrack = null;
let dailyKafmusicDay = "";
let dailyKafmusicClaimed = false;
let dailyKafmusicStarted = false;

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
let activeTrack = null;
let activeTrackWidget = null;
let activeTrackWidgetHandlers = null;
let playbackQueue = [];
let communityUser = null;
let communityPlaylists = [];
let communityAuthMode = "register";
let accountWelcomeAttempted = false;
const privateGameIdentities = new Set(["luigi", "louisdegigi"]);
let dailyVoteData = null;
let dailyVoteSubmitting = false;
let socialPosts = [];
let socialOnlineMembers = [];
let socialRecentActivity = [];
let socialActivitySummary = {};
let socialPopularPosts = [];
let socialKommuCenterEnabled = false;
let socialSurface = "social";
let socialPresenceLoading = false;
let socialMediaAsset = null;
let socialYoutubePreviewUrl = "";
const socialCommentMediaByForm = new WeakMap();
let socialSharedTrackId = "";
let socialCloudinaryConfig = null;
let socialCloudinaryWidget = null;
let socialFeedLoading = false;
let socialNotifications = [];
let socialNotificationsLoading = false;
let socialNotificationsInitialized = false;
let socialNotificationsUserId = "";
let socialNotificationToastTimer = null;
let socialSearchTerm = "";
let socialFavoritesOnly = false;
let socialPollEnabled = false;
let socialMentionContext = null;
let socialMentionMembers = [];
let socialMentionRequestId = 0;
let socialMentionSelectedIndex = 0;
let socialMentionDebounceTimer = null;
let socialMentionProfileCard = null;
let socialMentionProfileCache = new Map();
let socialMentionProfileHideTimer = null;
let socialMentionProfileRequestId = 0;
let socialEmoteTarget = null;
let socialEmoteCategory = "kafka";
let socialEmoteSearchTerm = "";
let socialEmotes = [];
let socialEmotesLoaded = false;
let socialEmoteMap = new Map();
const socialEmoteCatalogs = [
  { key: "kafka", label: "Emote Kafka", manifest: "/assets/emotes/kafkalino/manifest.json" },
  { key: "elzen", label: "Elzen", manifest: "/assets/emotes/elzen_/manifest.json" },
  { key: "luigi", label: "Luigi", manifest: "/assets/emotes/louisdegigi/manifest.json" },
];
let musicSurfaceRendered = false;
let communityPlaylistPickerTrackId = "";
let communityPlaylistEditorId = "";
let activePlaylistId = "";
let activeProfileId = "";
let activeProfileUsername = "";
let adminCommunityPlaylists = [];
let adminControlData = null;
let adminHealthData = null;
let adminHealthLoadedAt = 0;
let listeningHistory = [];
let listeningEvents = [];
const verifiedListenSessions = new Map();
let globalPlayerDurationSeconds = 0;
const globalShuffleCycleStorageKey = "immigre-site-shuffle-cycle-v1";
const randomCardCycleStorageKey = "immigre-site-random-card-cycle-v1";
let globalPlayerShuffleEnabled = localStorage.getItem("immigre-site-shuffle-enabled") === "true";
let globalPlayerShuffleCycle = readShuffleCycle(globalShuffleCycleStorageKey);
// Ordre réellement écouté en aléatoire : Précédent y revient, Suivant le rejoue avant de tirer un nouveau titre.
const globalShuffleHistoryStorageKey = "immigre-site-shuffle-history-v1";
const globalShuffleHistoryMaxEntries = 100;
let globalPlayerShuffleHistory = window.ImmigreShuffleCycle?.hydrateHistory(readShuffleCycle(globalShuffleHistoryStorageKey), [], globalShuffleHistoryMaxEntries) || null;
let randomCardShuffleCycle = readShuffleCycle(randomCardCycleStorageKey);
let globalPlayerRepeatEnabled = false;
let globalPlayerUserPausedAt = 0;
let globalPlayerWidget = null;
let globalPlayerWidgetReady = false;
let globalPlayerReadyHandler = null;
let pendingGlobalTrackRequest = null;
let globalPlayerRequestId = 0;
let globalPlayerIsPlaying = false;
let globalPlayerHalfwayTrackId = "";
let globalPlayerLoadTimer = null;
let globalPlayerLoadToken = 0;
let globalPlayerFallbackPlayback = false;
let globalPlayerVolumeTimers = [];
let globalPlayerProgressTimer = null;
let globalPlayerAdvanceRequestId = null;
let globalPlayerLastAdvanceAt = 0;
let globalPlayerAdvanceTimer = null;
let globalPlayerStartTimer = null;
let globalPlayerActiveRequest = null;
let globalPlayerStartedRequestId = null;
let globalPlayerStartAttempts = 0;
let globalPlayerPlaybackIntent = false;
let globalPlayerCurrentPositionSeconds = 0;
let activeClipSlot = null;
let clipObserver = null;
let clipObserverFrame = null;
let clipTitleTimer = null;
let clipSoundEnabled = true;
let clipVolume = 0.85;
const clipYouTubePlayers = new Map();
let soundCloudVolume = 80;
let currentRadioTrack = null;
let radioPlaylist = [];
let radioPlaylistIndex = -1;
let radioHistory = [];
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
let queueSoundCloudEndTimer = null;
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
let lastGameScore = 0;
let gameBonusHits = 0;
let gameMalusHits = 0;
let lastGameBonusHits = 0;
let lastGameMalusHits = 0;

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

const directOnlyClipIds = new Set([
  "dcbti0",
  "larmee-est-en-marche_ju4a7i",
  "skyjamesenfolie_nev0pg",
  "bieredepression_aepzvx",
]);

function requiresOriginalClipSource(src) {
  const value = String(src || "");
  return [...directOnlyClipIds].some((id) => value.includes(id));
}

function clipSourceForViewport(src) {
  if (requiresOriginalClipSource(src)) {
    return String(src || "");
  }
  const transformation = isCompactClipViewport()
    ? "f_mp4,vc_h264,ac_aac,fl_progressive,q_auto,w_960"
    : "f_mp4,vc_h264,ac_aac,fl_progressive,q_auto";
  return compatibleCloudinaryVideoUrl(src, transformation);
}

function compatibleCloudinaryVideoUrl(src, transformation = "f_mp4,vc_h264,ac_aac,fl_progressive,q_auto") {
  const value = String(src || "");
  if (!value.includes("/video/upload/") || /\/video\/upload\/[^/]*(?:f_mp4|vc_h264|ac_aac)/i.test(value)) {
    return value;
  }
  return value.replace("/video/upload/", `/video/upload/${transformation}/`);
}

function videoPosterUrl(src) {
  const value = String(src || "");
  if (!value.includes("/video/upload/")) return "";
  if (requiresOriginalClipSource(value)) return "";
  const transformed = value.replace("/video/upload/", "/video/upload/so_0,f_jpg,q_auto/");
  return transformed.replace(/\.(mp4|webm|mov|m4v)(\?.*)?$/i, ".jpg$2");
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

function clipYouTubePlayer(slot) {
  return clipYouTubePlayers.get(slot)?.player || null;
}

function updateClipSoundControl(slot) {
  const button = slot?.querySelector("[data-clip-sound]");
  if (!button) return;
  const video = slot.querySelector("video.clip-player");
  const youtube = clipYouTubePlayer(slot);
  const muted = youtube?.isMuted ? youtube.isMuted() : video ? video.muted : !clipSoundEnabled;
  button.textContent = muted ? "Son" : "Muet";
}

function applyClipYouTubeVolume(slot) {
  const player = clipYouTubePlayer(slot);
  if (!player?.setVolume) return;
  player.setVolume(Math.round(clipVolume * 100));
  if (clipVolume === 0 || !clipSoundEnabled) player.mute();
  else player.unMute();
  updateClipSoundControl(slot);
}

function applyClipSlotVolume(slot) {
  applyClipVolume(slot?.querySelector("video.clip-player"));
  applyClipYouTubeVolume(slot);
}

function syncAllClipSoundControls() {
  clipSlots.forEach(updateClipSoundControl);
}

function disableClipYouTubeCaptions(player) {
  try {
    player?.unloadModule?.("captions");
  } catch {
    // YouTube may expose the captions module only after playback starts.
  }
}

function playYouTubeClip(slot, player) {
  if (!slot?.classList.contains("active") || !player?.playVideo) return;
  applyClipYouTubeVolume(slot);
  player.playVideo();

  const record = clipYouTubePlayers.get(slot);
  window.clearTimeout(record?.autoplayTimer);
  if (record) {
    record.autoplayTimer = window.setTimeout(() => {
      const YT = window.YT;
      if (!slot.classList.contains("active") || !YT?.PlayerState || player.getPlayerState?.() === YT.PlayerState.PLAYING) return;
      player.mute();
      player.playVideo();
      updateClipSoundControl(slot);
    }, 900);
  }
}

function releaseClipYouTubePlayer(slot) {
  const record = clipYouTubePlayers.get(slot);
  if (!record) return;

  record.cancelled = true;
  window.clearTimeout(record.autoplayTimer);
  try {
    record.player?.destroy?.();
  } catch {
    // A player still loading can already have removed its iframe.
  }
  clipYouTubePlayers.delete(slot);

  const shell = slot.querySelector(".clip-youtube-shell");
  if (!shell) return;
  shell.classList.remove("is-ready", "is-error");
  const target = document.createElement("div");
  target.className = "clip-youtube-target";
  target.dataset.clipYoutubeTarget = "";
  shell.replaceChildren(target);
}

function ensureClipYouTubePlayer(slot) {
  const existing = clipYouTubePlayers.get(slot);
  if (existing) return existing.ready;

  const target = slot?.querySelector("[data-clip-youtube-target]");
  const videoId = String(slot?.dataset.clipYoutubeId || "").trim();
  if (!target || !videoId) return Promise.resolve(null);

  const shell = slot.querySelector(".clip-youtube-shell");
  const record = { player: null, ready: null, autoplayTimer: null, cancelled: false };
  record.ready = loadYouTubeApi().then((YT) => {
    if (record.cancelled) return null;
    return new Promise((resolve) => {
    record.player = new YT.Player(target, {
      width: "100%",
      height: "100%",
      videoId,
      host: "https://www.youtube-nocookie.com",
      playerVars: {
        autoplay: 0,
        controls: 1,
        disablekb: 0,
        playsinline: 1,
        rel: 0,
        loop: 1,
        playlist: videoId,
        iv_load_policy: 3,
        cc_load_policy: 0,
        fs: 1,
        hl: "fr",
        origin: window.location.origin,
      },
      events: {
        onReady: (event) => {
          if (record.cancelled) {
            event.target.destroy?.();
            resolve(null);
            return;
          }
          shell?.classList.add("is-ready");
          resolve(event.target);
          disableClipYouTubeCaptions(event.target);
          applyClipYouTubeVolume(slot);
          if (slot.classList.contains("active")) playYouTubeClip(slot, event.target);
        },
        onApiChange: (event) => disableClipYouTubeCaptions(event.target),
        onStateChange: (event) => {
          disableClipYouTubeCaptions(event.target);
          const toggle = slot.querySelector("[data-clip-toggle]");
          if (toggle) toggle.textContent = event.data === YT.PlayerState.PLAYING ? "Pause" : "Play";
          if (event.data === YT.PlayerState.ENDED && slot.classList.contains("active")) {
            event.target.seekTo(0, true);
            event.target.playVideo();
          }
        },
        onError: () => {
          shell?.classList.add("is-ready", "is-error");
          resolve(null);
        },
      },
    });
    });
  }).catch(() => {
    shell?.classList.add("is-ready", "is-error");
    return null;
  });
  clipYouTubePlayers.set(slot, record);
  return record.ready;
}

async function toggleClipPlayback(slot, button) {
  const video = slot?.querySelector("video.clip-player");
  if (video) {
    if (video.paused) {
      await video.play().catch(() => {});
      button.textContent = "Pause";
    } else {
      video.pause();
      button.textContent = "Play";
    }
    return;
  }

  const player = await ensureClipYouTubePlayer(slot);
  if (!player || !window.YT?.PlayerState) return;
  window.clearTimeout(clipYouTubePlayers.get(slot)?.autoplayTimer);
  if (player.getPlayerState() === window.YT.PlayerState.PLAYING) player.pauseVideo();
  else playYouTubeClip(slot, player);
}

async function toggleClipSound(slot) {
  const video = slot?.querySelector("video.clip-player");
  if (video) {
    video.muted = !video.muted;
    clipSoundEnabled = !video.muted;
    syncAllClipSoundControls();
    return;
  }

  const player = await ensureClipYouTubePlayer(slot);
  if (!player?.isMuted) return;
  if (player.isMuted()) {
    player.setVolume(Math.round(clipVolume * 100));
    player.unMute();
    clipSoundEnabled = clipVolume > 0;
  } else {
    player.mute();
    clipSoundEnabled = false;
  }
  clipSlots.forEach(applyClipSlotVolume);
  syncAllClipSoundControls();
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("immigre-theme", theme);
  themeLabel.textContent = theme === "dark" ? "Klair" : "Sombre";
}

function setNightMode(enabled) {
  const isEnabled = Boolean(enabled);
  document.documentElement.dataset.night = isEnabled ? "true" : "false";
  localStorage.setItem("immigre-night-mode", String(isEnabled));
  document.body.classList.toggle("night-mode-open", isEnabled);
  nightModeToggle?.classList.toggle("is-active", isEnabled);
  nightModeToggle?.setAttribute("aria-pressed", String(isEnabled));
  nightModeToggle?.setAttribute("aria-label", isEnabled ? "Désactiver le mode soirée" : "Activer le mode soirée");
  if (nightStage) {
    nightStage.hidden = !isEnabled;
    nightStage.setAttribute("aria-hidden", String(!isEnabled));
  }
  if (nightModeLabel) {
    nightModeLabel.textContent = isEnabled ? "Soirée active" : "Soirée";
  }
  if (isEnabled) {
    setupNightConfetti();
    if (activeTrack && globalMusicPlayer) {
      globalMusicPlayer.hidden = false;
      globalMusicPlayer.classList.remove("is-collapsed");
    }
  }
  updateNightStage();
}

function setupNightConfetti() {
  if (!nightConfetti || nightConfetti.childElementCount) {
    return;
  }

  nightConfetti.innerHTML = Array.from({ length: 38 }, (_, index) => `
    <span class="night-confetti-piece night-confetti-piece-${index % 4}" style="--confetti-x:${(index * 29) % 103}%;--confetti-delay:${(index % 13) * -0.55}s;--confetti-duration:${7 + (index % 6)}s;--confetti-tilt:${(index * 31) % 360}deg;"></span>
  `).join("");
}

function updateNightStage(track = activeTrack) {
  if (!nightStage) {
    return;
  }

  const currentTrack = track || null;
  nightStageArtwork.src = currentTrack?.artwork || "assets/logos/immigre-production-logo.png";
  nightStageArtwork.alt = currentTrack ? `Pochette de ${currentTrack.title}` : "Logo Immigré Production";
  nightStageAccount.textContent = currentTrack?.account || "La radio Immigré Prod";
  nightStageTitle.textContent = currentTrack?.title || "Choisis un titre pour lancer la soirée";
  nightStageHint.textContent = currentTrack
    ? "Le son tourne. Le lecteur reste disponible en bas de l’écran."
    : "La musique, les lumières et la piste sont prêtes.";
}

function listeningHistoryStorageKey() {
  return `immigre-listening-history:${communityUser?.id || "guest"}`;
}

function listeningEventsStorageKey() {
  return `immigre-listening-events:${communityUser?.id || "guest"}`;
}

function loadListeningHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(listeningHistoryStorageKey()) || "[]");
    listeningHistory = Array.isArray(saved) ? saved.filter((id) => typeof id === "string").slice(0, 12) : [];
    const savedEvents = JSON.parse(localStorage.getItem(listeningEventsStorageKey()) || "[]");
    listeningEvents = Array.isArray(savedEvents)
      ? savedEvents.filter((event) => typeof event?.id === "string" && Number.isFinite(event?.at)).slice(0, 250)
      : [];
  } catch {
    listeningHistory = [];
    listeningEvents = [];
  }
  renderWrapped();
}

async function loadRemoteListeningEvents() {
  if (!communityUser) {
    return;
  }
  try {
    const data = await communityApi(null, "?view=wrapped");
    if (!Array.isArray(data.events) || !data.events.length) {
      return;
    }
    const mergedEvents = [...data.events, ...listeningEvents]
      .filter((event) => event?.id && Number.isFinite(event.at))
      .sort((a, b) => b.at - a.at);
    const deduplicatedEvents = [];
    mergedEvents.forEach((event) => {
      const duplicate = deduplicatedEvents.some((savedEvent) => (
        savedEvent.id === event.id && Math.abs(savedEvent.at - event.at) < 25000
      ));
      if (!duplicate) {
        deduplicatedEvents.push(event);
      }
    });
    listeningEvents = deduplicatedEvents.slice(0, 250);
    listeningHistory = [...new Set(listeningEvents.map((event) => event.id))].slice(0, 12);
    localStorage.setItem(listeningEventsStorageKey(), JSON.stringify(listeningEvents));
    localStorage.setItem(listeningHistoryStorageKey(), JSON.stringify(listeningHistory));
    renderAccountRecentTracks();
    renderWrapped();
  } catch {
    // The local Wrapped remains available if the D1 upgrade is not installed yet.
  }
}

function recordTrackListen(track) {
  if (!track?.id) {
    return;
  }
  const now = Date.now();
  const previousEvent = listeningEvents[0];
  listeningHistory = [track.id, ...listeningHistory.filter((id) => id !== track.id)].slice(0, 12);
  localStorage.setItem(listeningHistoryStorageKey(), JSON.stringify(listeningHistory));
  if (!previousEvent || previousEvent.id !== track.id || now - previousEvent.at > 25000) {
    listeningEvents = [{ id: track.id, at: now }, ...listeningEvents].slice(0, 250);
    localStorage.setItem(listeningEventsStorageKey(), JSON.stringify(listeningEvents));
  }
  renderAccountRecentTracks();
  renderWrapped();
}

function resetVerifiedListenSession(scope) {
  verifiedListenSessions.delete(scope);
}

async function startVerifiedListenSession(scope, track, source = "web-site") {
  const userId = communityUser?.id;
  if (!userId || !track?.id) return null;
  const existing = verifiedListenSessions.get(scope);
  if (existing?.trackId === track.id && existing.userId === userId) return existing.starting || existing;
  const pending = { userId, trackId: track.id };
  verifiedListenSessions.set(scope, pending);
  const starting = communityApi({ action: "listen-start", trackId: track.id, soundcloudId: track.soundcloudId, srcUrl: getTrackSourceUrl(track), source }).then((data) => {
    if (!data?.sessionId || communityUser?.id !== userId || verifiedListenSessions.get(scope) !== pending) return null;
    const session = { id: data.sessionId, userId, trackId: track.id, lastSentAt: 0, sending: false, invalidated: false, eligible: false };
    verifiedListenSessions.set(scope, session);
    return session;
  }).catch(() => null);
  pending.starting = starting;
  const session = await starting;
  if (!session && verifiedListenSessions.get(scope)?.starting === starting) verifiedListenSessions.delete(scope);
  return session;
}

async function syncVerifiedListenSession(scope, track, position, duration, { force = false, source = "web-site", onEligible } = {}) {
  if (!communityUser || !track?.id || !(Number(duration) > 0) || Number(position) < 0) return;
  const userId = communityUser.id;
  let session = verifiedListenSessions.get(scope);
  if (!session || session.userId !== userId || session.trackId !== track.id || session.starting) {
    session = await startVerifiedListenSession(scope, track, source);
    if (!session) return;
  }
  if (!session.id || communityUser?.id !== userId || verifiedListenSessions.get(scope) !== session || session.invalidated || session.sending || (!force && Date.now() - Number(session.lastSentAt || 0) < 9000)) return;
  session.sending = true;
  try {
    const data = await communityApi({ action: "listen-progress", sessionId: session.id, position: Number(position), duration: Number(duration) });
    if (communityUser?.id !== userId) return;
    session.lastSentAt = Date.now();
    session.invalidated = data?.invalidated === true;
    session.eligible = data?.eligible === true;
    if (session.invalidated) return;
    if (session.eligible && !session.recorded) {
      session.recorded = true;
      recordTrackListen(track);
      window.dispatchEvent(new CustomEvent("immigre:activity-refresh"));
    }
    if (Number(data?.kafpointsAwarded || 0) > 0) {
      window.dispatchEvent(new CustomEvent("immigre:kafpoints-refresh"));
    }
    if (session.eligible && typeof onEligible === "function") await onEligible(session.id);
  } catch {} finally {
    session.sending = false;
  }
}

let communitySessionLoadedOnce = false;
let remoteListeningEventsPending = false;

function setPage(pageName) {
  const knownPage = [...pages].some((page) => page.dataset.view === pageName);
  const nextPage = knownPage ? pageName : "404";
  const navigationPage = nextPage === "clips" ? "music" : nextPage;

  // Social stays inside the site (header, tabs, player): same page frame everywhere.
  document.documentElement.classList.add("public-site-redesign");

  pages.forEach((page) => {
    page.classList.toggle("active", page.dataset.view === nextPage);
  });

  document.body.dataset.page = nextPage;
  if (remoteListeningEventsPending && ["account", "wrapped"].includes(nextPage)) {
    remoteListeningEventsPending = false;
    void loadRemoteListeningEvents();
  }

  navLinks.forEach((link) => {
    link.classList.toggle("active", link.dataset.page === navigationPage);
  });

  window.scrollTo({ top: 0, behavior: "smooth" });

  if (nextPage === "clips") {
    window.setTimeout(updateActiveClips, 180);
  } else {
    stopAllClips();
  }

  if (nextPage === "music") {
    ensureMusicSurfaceRendered();
    hydrateIframes(".soundcloud-panel iframe");
    loadCommunityData();
  }

  if (nextPage === "account") {
    loadCommunityData();
  }

  if (nextPage === "social") {
    const requestedSurface = new URLSearchParams(window.location.search).get("view");
    setSocialSurface(requestedSurface === "hub" ? "hub" : "social", { updateUrl: false, scroll: false });
    loadCommunityData();
    loadSocialFeed();
  }

  if (nextPage === "playlist") {
    renderPlaylistDetail();
  }

  if (nextPage === "profile") {
    loadProfileDetail();
  }

  if (nextPage === "wrapped") {
    renderWrapped();
  }

  if (nextPage === "radio" || nextPage === "obs-radio") {
    startRadioQueuePolling();
    renderRadioNow();
  } else {
    stopRadioQueuePolling();
    stopRadio();
  }

  if (nextPage !== "game") {
    closeNativeWebGames();
    stopGame();
  } else {
    window.setTimeout(refreshGameStartOverlay, 120);
  }

  const route = nextPage === "admin" && document.documentElement.classList.contains("app-admin-mode")
    ? "/social-app/admin"
    : nextPage === "home"
    ? "/"
    : nextPage === "playlist" && activePlaylistId
      ? `/playlist/${encodeURIComponent(activePlaylistId)}`
      : nextPage === "profile" && activeProfileId
        ? `/profile/${encodeURIComponent(activeProfileId)}`
        : `/${nextPage}`;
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

const communityDefaultCover = "assets/logos/immigre-production-logo-384.webp";

function communityPlaylistAccent(playlist) {
  const value = String(playlist?.id || playlist?.name || "playlist");
  let hash = 0;
  for (const character of value) {
    hash = (hash * 31 + character.charCodeAt(0)) % 360;
  }
  return `hsl(${hash} 62% 52%)`;
}

function extractCommunityAccent(image, fallback) {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 24;
    canvas.height = 24;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(image, 0, 0, 24, 24);
    const pixels = context.getImageData(0, 0, 24, 24).data;
    let red = 0;
    let green = 0;
    let blue = 0;
    let count = 0;
    for (let index = 0; index < pixels.length; index += 16) {
      red += pixels[index];
      green += pixels[index + 1];
      blue += pixels[index + 2];
      count += 1;
    }
    return count ? `rgb(${Math.round(red / count)}, ${Math.round(green / count)}, ${Math.round(blue / count)})` : fallback;
  } catch {
    return fallback;
  }
}

function applyCommunityAccents(playlists = communityPlaylists) {
  document.querySelectorAll("[data-community-playlist-card]").forEach((card) => {
    const playlist = playlists.find((item) => item.id === card.dataset.communityPlaylistCard) || { id: card.dataset.communityPlaylistCard };
    if (playlist) {
      const fallback = communityPlaylistAccent(playlist);
      card.style.setProperty("--playlist-accent", fallback);
      const image = card.querySelector("img");
      if (image) {
        const updateAccent = () => card.style.setProperty("--playlist-accent", extractCommunityAccent(image, fallback));
        if (image.complete) {
          updateAccent();
        } else {
          image.addEventListener("load", updateAccent, { once: true });
        }
      }
    }
  });
}

function navigateToCommunityPlaylist(playlistId) {
  activePlaylistId = playlistId;
  activeProfileUsername = "";
  setPage("playlist");
}

function normalizePrivateGameIdentity(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/gi, "")
    .toLowerCase();
}

function canTestPrivateGames() {
  return Boolean(communityUser && [communityUser.username, communityUser.displayName].some((value) => privateGameIdentities.has(normalizePrivateGameIdentity(value))));
}

function renderPrivateGameAccess() {
  const canTest = canTestPrivateGames();
  document.querySelectorAll("[data-private-game]").forEach((button) => {
    const target = button.dataset.gameHref || button.dataset.nativeGame || "";
    button.disabled = !canTest;
    button.dataset.privateGameReady = canTest && target ? "true" : "false";
    button.textContent = canTest ? "Tester en privé" : "Bientôt disponible";
    button.setAttribute("aria-label", canTest ? "Tester ce jeu en privé" : "Jeu bientôt disponible");
    button.closest("[data-private-game-card]")?.classList.toggle("is-testable", canTest);
  });
}

function webGameDay() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function webDailyTrackIndex(day, length) {
  let hash = 2166136261;
  for (const character of day) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return length ? Math.abs(hash >>> 0) % length : -1;
}

function selectWebDailyKafmusic() {
  const playable = tracks.filter((track) => track?.streamUrl && track.title);
  const index = webDailyTrackIndex(webGameDay(), playable.length);
  return index >= 0 ? playable[index] : null;
}

function renderWebDailyKafmusic() {
  if (!dailyKafmusicGame) return;
  const day = webGameDay();
  if (day !== dailyKafmusicDay) {
    dailyKafmusicDay = day;
    dailyKafmusicTrack = selectWebDailyKafmusic();
    dailyKafmusicClaimed = false;
    dailyKafmusicStarted = false;
    resetVerifiedListenSession("web-daily-kafmusic");
    webDailyKafmusicAudio?.pause();
    if (webDailyKafmusicAudio) webDailyKafmusicAudio.removeAttribute("src");
  }
  const track = dailyKafmusicTrack || selectWebDailyKafmusic();
  dailyKafmusicTrack = track;
  const artwork = document.querySelector("#webDailyKafmusicArtwork");
  const title = document.querySelector("#webDailyKafmusicTitle");
  const account = document.querySelector("#webDailyKafmusicAccount");
  const status = document.querySelector("#webDailyKafmusicStatus");
  const button = document.querySelector("#webDailyKafmusicStart");
  if (!track) {
    if (title) title.textContent = "Catalogue en préparation...";
    if (status) status.textContent = "Les titres du jour ne sont pas encore disponibles.";
    if (button) button.disabled = true;
    return;
  }
  if (artwork) artwork.src = track.artwork || "assets/icons/kafmusique-du-jour.gif";
  if (title) title.textContent = track.title;
  if (account) account.textContent = track.account || "Immigré Production";
  if (status && !dailyKafmusicStarted) status.textContent = dailyKafmusicClaimed ? "Mission déjà validée aujourd'hui." : "Écoute le titre en entier pour valider les 20 Kafpoints.";
  if (status && !dailyKafmusicStarted && !dailyKafmusicClaimed) status.textContent = "Ecoute au moins la moitie du titre pour valider les 20 Kafpoints.";
  if (button) {
    button.disabled = false;
    button.textContent = dailyKafmusicClaimed ? "Réécouter le titre" : dailyKafmusicStarted ? "Lecture en cours..." : "Écouter le titre";
  }
}

function setSocialSurface(surface, { updateUrl = true, scroll = true } = {}) {
  const nextSurface = surface === "hub" ? "hub" : "social";
  socialSurface = nextSurface;
  const isSocial = nextSurface === "social";
  document.body.dataset.socialSurface = nextSurface;
  socialSurfaceTabs.forEach((button) => {
    const active = button.dataset.socialSurface === nextSurface;
    button.classList.toggle("is-active", active);
    button.classList.toggle("is-current", active);
    button.setAttribute("aria-pressed", String(active));
  });
  if (socialTimelineSurface) socialTimelineSurface.hidden = !isSocial;
  if (socialRightSidebar) socialRightSidebar.hidden = !isSocial;
  if (webKommuCenter) webKommuCenter.hidden = isSocial;

  if (updateUrl && document.body.dataset.page === "social") {
    const url = new URL(window.location.href);
    if (isSocial) url.searchParams.delete("view");
    else url.searchParams.set("view", "hub");
    history.replaceState({ page: "social", view: nextSurface }, "", `${url.pathname}${url.search}${url.hash}`);
  }

  if (scroll) window.scrollTo({ top: 0, behavior: "smooth" });
}

async function loadWebDailyKafmusicStatus() {
  if (!dailyKafmusicTrack?.id) return;
  try {
    const response = await fetch(`/api/kafpoints?view=daily-kafmusic&trackId=${encodeURIComponent(dailyKafmusicTrack.id)}`, { credentials: "same-origin", cache: "no-store" });
    if (response.ok) dailyKafmusicClaimed = Boolean((await response.json()).claimed);
  } catch {}
  renderWebDailyKafmusic();
}

async function claimWebDailyKafmusic(listenSessionId) {
  if (!dailyKafmusicTrack || dailyKafmusicClaimed || !listenSessionId) return;
  const status = document.querySelector("#webDailyKafmusicStatus");
  try {
    const response = await fetch("/api/kafpoints", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ action: "claim-daily-kafmusic", trackId: dailyKafmusicTrack.id, listenSessionId }) });
    if (response.status === 401) {
      if (status) status.textContent = "Konnecte-toi pour valider les Kafpoints.";
      return;
    }
    if (!response.ok) throw new Error();
    dailyKafmusicClaimed = true;
    if (status) status.textContent = "Lecture terminée : +20 Kafpoints ajoutés à ton solde.";
    renderWebDailyKafmusic();
    if (status) status.textContent = "Moitié du titre écoutée : +20 Kafpoints ajoutés à ton solde.";
    window.dispatchEvent(new CustomEvent("immigre:kafpoints-refresh"));
  } catch {
    if (status) status.textContent = "La récompense n'a pas pu être validée. Réessaie après une nouvelle lecture.";
  }
}

function webShuffle(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [result[index], result[target]] = [result[target], result[index]];
  }
  return result;
}

function webUniqueTracks(items) {
  const seen = new Set();
  return items.filter((track) => {
    const key = String(track?.title || "").trim().toLocaleLowerCase("fr");
    if (!key || !track.streamUrl || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function loadWebBlindtestLeaderboard() {
  const list = document.querySelector("#webBlindtestLeaderboard");
  if (!list) return;
  try {
    const data = await communityApi(null, "?view=blindtest-scores");
    const scores = Array.isArray(data.scores) ? data.scores.slice(0, 10) : [];
    list.innerHTML = scores.length ? scores.map((score) => `<div class="web-blindtest-rank"><b>${score.rank}</b><span>${escapeHtml(score.displayName || score.username)}</span><strong>${score.bestScore}/10</strong></div>`).join("") : "<p>Aucun score pour le moment.</p>";
  } catch {
    list.innerHTML = "<p>Classement indisponible.</p>";
  }
}

function stopWebBlindtest() {
  const state = webBlindtestState;
  state.active = false;
  state.countdown = false;
  state.audioToken += 1;
  cancelAnimationFrame(state.timer);
  clearTimeout(state.nextTimer);
  clearTimeout(state.countdownTimer);
  webBlindtestAudio?.pause();
  if (webBlindtestAudio) webBlindtestAudio.removeAttribute("src");
}

function renderWebBlindtestRound() {
  const state = webBlindtestState;
  const artwork = document.querySelector("#webBlindtestArtwork");
  const prompt = document.querySelector("#webBlindtestPrompt");
  const feedback = document.querySelector("#webBlindtestFeedback");
  const options = document.querySelector("#webBlindtestOptions");
  const round = document.querySelector("#webBlindtestRound");
  const score = document.querySelector("#webBlindtestScore");
  const stage = document.querySelector("#webBlindtestStage");
  const start = document.querySelector("#webBlindtestStart");
  if (!state.current || !options) return;
  state.options = webShuffle([state.current, ...webShuffle(tracks.filter((track) => track.id !== state.current.id && track.title !== state.current.title && track.streamUrl)).slice(0, 3)]);
  state.answered = false;
  state.roundDurationMs = Math.max(5200, 9000 - state.round * 360);
  if (round) round.textContent = `Manche ${state.round} / ${state.pool.length}`;
  if (score) score.textContent = `${state.score} point${state.score > 1 ? "s" : ""}`;
  if (prompt) prompt.textContent = "Quel est ce titre ?";
  if (feedback) feedback.textContent = "Écoute bien l'extrait surprise.";
  if (artwork) artwork.src = state.current.artwork || "assets/logos/immigre-production-logo-poster.png";
  stage?.classList.remove("is-revealed", "is-correct", "is-wrong");
  options.innerHTML = state.options.map((track, index) => `<button type="button" data-web-blind-answer="${escapeHtml(track.id)}" disabled><span>${String.fromCharCode(65 + index)}</span><strong>${escapeHtml(track.title)}</strong></button>`).join("");
  if (start) start.hidden = true;
  playWebBlindtestAudio();
}

function startWebBlindtestTimer() {
  const state = webBlindtestState;
  const timer = document.querySelector("#webBlindtestTimer");
  const feedback = document.querySelector("#webBlindtestFeedback");
  const options = document.querySelector("#webBlindtestOptions");
  state.roundStartedAt = performance.now();
  state.deadline = state.roundStartedAt + state.roundDurationMs;
  if (feedback) feedback.textContent = `${state.options.length} choix · ${(state.roundDurationMs / 1000).toFixed(1).replace(".0", "")} secondes.`;
  options?.querySelectorAll("button").forEach((button) => { button.disabled = false; });
  const update = () => {
    const remaining = Math.max(0, state.deadline - performance.now());
    if (timer) timer.style.width = `${(remaining / state.roundDurationMs) * 100}%`;
    if (remaining <= 0) return answerWebBlindtest("");
    state.timer = requestAnimationFrame(update);
  };
  update();
}

function playWebBlindtestAudio() {
  const state = webBlindtestState;
  const audio = webBlindtestAudio;
  if (!audio || !state.current?.streamUrl) return;
  const token = ++state.audioToken;
  audio.pause();
  audio.src = new URL(state.current.streamUrl, location.href).href;
  audio.muted = !state.sound;
  audio.volume = 0.82;
  audio.onloadedmetadata = () => {
    if (!state.active || token !== state.audioToken) return;
    const duration = Number(audio.duration);
    if (Number.isFinite(duration) && duration > 22) {
      const start = Math.min(12, duration * .18);
      const end = Math.max(start, duration - Math.max(8, state.roundDurationMs / 1000 + 2));
      audio.currentTime = start + Math.random() * Math.max(0, end - start);
    }
    audio.play().then(startWebBlindtestTimer).catch(() => {
      const feedback = document.querySelector("#webBlindtestFeedback");
      if (feedback) feedback.textContent = "Le navigateur a bloqué l'extrait. Appuie sur relancer.";
    });
  };
  audio.onended = () => answerWebBlindtest("");
  audio.load();
}

async function answerWebBlindtest(trackId) {
  const state = webBlindtestState;
  if (!state.active || state.answered || !state.roundStartedAt) return;
  const runId = state.runId;
  const round = state.round;
  const answerTime = Math.max(0, Math.min(state.roundDurationMs, performance.now() - state.roundStartedAt));
  state.answered = true;
  cancelAnimationFrame(state.timer);
  webBlindtestAudio?.pause();
  let correct = trackId === state.current.id;
  if (state.runId) {
    try { correct = (await window.ImmigreGameResults.answerBlind(state.runId, state.round - 1, trackId)).result.isCorrect; }
    catch {
      if (!state.active || state.runId !== runId || state.round !== round) return;
      const feedback = document.querySelector("#webBlindtestFeedback");
      if (feedback) {
        feedback.innerHTML = 'Connexion interrompue. <button type="button">Réessayer</button>';
        feedback.querySelector("button").addEventListener("click", () => { state.answered = false; void answerWebBlindtest(trackId); }, { once: true });
      }
      return;
    }
    if (!state.active || state.runId !== runId || state.round !== round) return;
  }
  if (correct) {
    state.score += 1;
    state.correctTimeMs += answerTime;
  }
  const stage = document.querySelector("#webBlindtestStage");
  const prompt = document.querySelector("#webBlindtestPrompt");
  const feedback = document.querySelector("#webBlindtestFeedback");
  const score = document.querySelector("#webBlindtestScore");
  if (score) score.textContent = `${state.score} point${state.score > 1 ? "s" : ""}`;
  if (prompt) prompt.textContent = state.current.title;
  if (feedback) feedback.textContent = correct ? `Bonne réponse en ${(answerTime / 1000).toFixed(2)} s !` : "Raté. Voilà le titre qu'il fallait trouver.";
  stage?.classList.add("is-revealed", correct ? "is-correct" : "is-wrong");
  document.querySelectorAll("[data-web-blind-answer]").forEach((button) => {
    button.disabled = true;
    if (button.dataset.webBlindAnswer === state.current.id) button.classList.add("is-answer");
    else if (button.dataset.webBlindAnswer === trackId) button.classList.add("is-wrong-answer");
  });
  state.nextTimer = window.setTimeout(nextWebBlindtestRound, 1300);
}

async function finishWebBlindtest() {
  const state = webBlindtestState;
  state.active = false;
  cancelAnimationFrame(state.timer);
  webBlindtestAudio?.pause();
  const round = document.querySelector("#webBlindtestRound");
  const prompt = document.querySelector("#webBlindtestPrompt");
  const feedback = document.querySelector("#webBlindtestFeedback");
  const options = document.querySelector("#webBlindtestOptions");
  const start = document.querySelector("#webBlindtestStart");
  if (round) round.textContent = "Partie terminée";
  if (prompt) prompt.textContent = `${state.score} / ${state.pool.length}`;
  if (feedback) feedback.textContent = state.score >= 8 ? "Kafmaster. Tes oreilles sont officiellement homologuées." : state.score >= 5 ? "Pas mal du tout. Encore une partie ?" : "Il va falloir réviser le catalogue Immigré Prod.";
  if (options) options.innerHTML = "";
  if (start) { start.hidden = false; start.textContent = "Rejouer"; }
  try {
    const data = await window.ImmigreGameResults.submitBlind(state.runId, state.userId);
    if (!data) return;
    const list = document.querySelector("#webBlindtestLeaderboard");
    const scores = Array.isArray(data.scores) ? data.scores.slice(0, 10) : [];
    if (list) list.innerHTML = scores.map((score) => `<div class="web-blindtest-rank"><b>${score.rank}</b><span>${escapeHtml(score.displayName || score.username)}</span><strong>${score.bestScore}/10</strong></div>`).join("") || "<p>Aucun score pour le moment.</p>";
    window.dispatchEvent(new CustomEvent("immigre:kafpoints-refresh"));
  } catch (error) {
    if (feedback) feedback.textContent += " Résultat conservé, envoi au retour de la connexion.";
  }
}

function nextWebBlindtestRound() {
  const state = webBlindtestState;
  if (!state.active) return;
  if (state.round >= state.pool.length) return finishWebBlindtest();
  state.round += 1;
  state.current = state.pool[state.round - 1];
  renderWebBlindtestRound();
}

async function startWebBlindtest() {
  if (tracks.filter((track) => track.streamUrl && track.title).length < 4) {
    const feedback = document.querySelector("#webBlindtestFeedback");
    if (feedback) feedback.textContent = "Les titres sont encore en préparation.";
    return;
  }
  stopWebBlindtest();
  const state = webBlindtestState;
  state.active = true;
  state.round = 0;
  state.score = 0;
  state.correctTimeMs = 0;
  state.pool = webShuffle(webUniqueTracks(tracks)).slice(0, 10);
  try {
    const issued = await window.ImmigreGameResults.startBlind();
    state.runId = issued?.runId || ""; state.userId = issued?.userId || "";
    if (issued) state.pool = issued.questions;
  } catch { state.active = false; return; }
  const feedback = document.querySelector("#webBlindtestFeedback");
  if (feedback) feedback.textContent = "Prépare-toi...";
  let count = 3;
  const tick = () => {
    if (!state.active) return;
    if (feedback) feedback.textContent = count > 0 ? `Début dans ${count}...` : "C'est parti !";
    if (count <= 0) return nextWebBlindtestRound();
    count -= 1;
    state.countdownTimer = window.setTimeout(tick, 700);
  };
  tick();
}

function openNativeWebGame(kind) {
  if (!canTestPrivateGames()) return;
  document.querySelectorAll("[data-web-private-panel]").forEach((panel) => { panel.hidden = panel.dataset.webPrivatePanel !== kind; });
  if (kind === "daily-kafmusic") {
    renderWebDailyKafmusic();
    void loadWebDailyKafmusicStatus();
  }
  if (kind === "blindtest") void loadWebBlindtestLeaderboard();
  document.querySelector(`[data-web-private-panel="${kind}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function closeNativeWebGames() {
  document.querySelectorAll("[data-web-private-panel]").forEach((panel) => { panel.hidden = true; });
  webDailyKafmusicAudio?.pause();
  dailyKafmusicStarted = false;
  stopWebBlindtest();
}

function navigateToCommunityProfile(profileId, username = "") {
  activeProfileId = String(profileId || "").trim();
  activeProfileUsername = String(username || "").trim();
  setPage("profile");
}

async function shareCommunityProfile(profileId) {
  const url = `${window.location.origin}/profile/${encodeURIComponent(profileId)}`;
  const status = document.querySelector("#profileShareStatus");
  try {
    await navigator.clipboard.writeText(url);
    if (status) {
      status.textContent = "Lien du profil copié.";
    }
  } catch {
    window.prompt("Copie ce lien", url);
  }
}

async function shareWrapped() {
  const url = `${window.location.origin}/wrapped`;
  const status = document.querySelector("#wrappedShareStatus");
  try {
    await navigator.clipboard.writeText(url);
    if (status) {
      status.textContent = "Lien du Wrapped copié.";
    }
  } catch {
    window.prompt("Copie ce lien", url);
  }
}

function communityActionButtons(playlist) {
  return `
    <button class="community-reaction-button ${playlist.liked ? "is-active" : ""}" type="button" data-community-playlist-like="${escapeHtml(playlist.id)}" aria-label="${playlist.liked ? "Retirer le j'aime" : "Aimer la playlist"}" title="J'aime">♥ <span>${playlist.likeCount || 0}</span></button>
    <button class="community-reaction-button ${playlist.favorited ? "is-active" : ""}" type="button" data-community-playlist-favorite="${escapeHtml(playlist.id)}" aria-label="${playlist.favorited ? "Retirer des favoris" : "Ajouter aux favoris"}" title="Favori">☆ <span>${playlist.favoriteCount || 0}</span></button>
  `;
}

function communityPlaylistMiniCard(playlist, { own = false } = {}) {
  return `
    <article class="community-playlist-card" data-community-playlist-card="${escapeHtml(playlist.id)}">
      <div class="community-playlist-cover-wrap">
        <img class="community-playlist-cover" src="${escapeHtml(playlist.coverUrl || communityDefaultCover)}" alt="Pochette de ${escapeHtml(playlist.name)}" loading="lazy" decoding="async" />
      </div>
      <div class="community-playlist-card-topline">
        <span>${playlist.featured ? "Mise en avant" : "Playlist publique"}</span>
        <strong>${playlist.trackIds.length} titre${playlist.trackIds.length > 1 ? "s" : ""}</strong>
      </div>
      <button class="community-playlist-title" type="button" data-community-playlist-open="${escapeHtml(playlist.id)}">${escapeHtml(playlist.name)}</button>
      <button class="community-playlist-owner" type="button" data-community-profile-id="${escapeHtml(playlist.ownerId)}">Par ${escapeHtml(playlist.ownerDisplayName || playlist.owner)}</button>
      <div class="community-playlist-card-actions">
        <button class="button primary" type="button" data-community-playlist-play="${escapeHtml(playlist.id)}">Ajouter à la file</button>
        ${own ? `<button class="button secondary" type="button" data-community-playlist-edit="${escapeHtml(playlist.id)}">Modifier</button>` : ""}
        <span class="community-reactions">${communityActionButtons(playlist)}</span>
      </div>
      ${communityCommentsMarkup(playlist)}
    </article>
  `;
}

function renderPlaylistDetail() {
  if (!playlistDetail) {
    return;
  }
  const playlist = communityPlaylists.find((item) => item.id === activePlaylistId);
  if (!playlist) {
    playlistDetail.innerHTML = `<div class="empty-state"><p class="eyebrow">Erreur 404</p><h1>Playlist introuvable</h1><button class="button primary nav-button" type="button" data-page="music">Retour à la musique</button></div>`;
    return;
  }
  const playlistTracks = communityTrackTitles(playlist.trackIds);
  playlistDetail.innerHTML = `
    <button class="back-link" type="button" data-community-back-music>← Retour à la musique</button>
    <article class="playlist-detail" data-community-playlist-card="${escapeHtml(playlist.id)}">
      <div class="playlist-detail-hero">
        <img src="${escapeHtml(playlist.coverUrl || communityDefaultCover)}" alt="Pochette de ${escapeHtml(playlist.name)}" />
        <div>
          <p class="eyebrow">${playlist.featured ? "Playlist mise en avant" : "Playlist publique"}</p>
          <h1>${escapeHtml(playlist.name)}</h1>
          <button class="community-playlist-owner" type="button" data-community-profile-id="${escapeHtml(playlist.ownerId)}">Par ${escapeHtml(playlist.ownerDisplayName || playlist.owner)}</button>
          <p>${playlist.trackIds.length} titre${playlist.trackIds.length > 1 ? "s" : ""} · ${playlist.likeCount || 0} j’aime · ${playlist.favoriteCount || 0} favori${playlist.favoriteCount === 1 ? "" : "s"}</p>
          <div class="playlist-detail-actions">
            <button class="button primary" type="button" data-community-playlist-play="${escapeHtml(playlist.id)}">Lire la playlist</button>
            ${communityActionButtons(playlist)}
            <button class="button secondary" type="button" data-community-share="${escapeHtml(playlist.id)}">Partager</button>
          </div>
          <p class="community-share-status" id="communityShareStatus"></p>
        </div>
      </div>
      <div class="playlist-detail-content">
        <div>
          <p class="eyebrow">Titres</p>
          <ol class="playlist-detail-tracks">
            ${playlistTracks.length ? playlistTracks.map((track, index) => `<li><span>${index + 1}</span><button type="button" data-play-track="${escapeHtml(track.id)}">▶</button><strong>${escapeHtml(track.title)}</strong><small>${escapeHtml(track.account)}</small></li>`).join("") : `<li class="community-empty-state">Aucun titre dans cette playlist.</li>`}
          </ol>
        </div>
        <div>${communityCommentsMarkup(playlist)}</div>
      </div>
    </article>
  `;
  applyCommunityAccents();
}

async function loadProfileDetail() {
  if (!profileDetail || !activeProfileId) {
    return;
  }
  profileDetail.innerHTML = `<div class="empty-state">Chargement du profil...</div>`;
  try {
    const profileQuery = activeProfileUsername
      ? `?view=profile&username=${encodeURIComponent(activeProfileUsername)}`
      : `?view=profile&userId=${encodeURIComponent(activeProfileId)}`;
    const data = await communityApi(null, profileQuery);
    const profile = data.profile;
    const playlists = Array.isArray(data.playlists) ? data.playlists : [];
    const profileTrackCount = new Set(playlists.flatMap((playlist) => playlist.trackIds || [])).size;
    const profileLikeCount = playlists.reduce((total, playlist) => total + Number(playlist.likeCount || 0), 0);
    const profileFavoriteCount = playlists.reduce((total, playlist) => total + Number(playlist.favoriteCount || 0), 0);
    profileDetail.innerHTML = `
      <section class="profile-detail">
        <div class="profile-detail-heading">
          <div class="profile-detail-avatar">
            <img src="${escapeHtml(profile.avatarUrl || communityDefaultCover)}" alt="Avatar de ${escapeHtml(profile.displayName || profile.username)}" />
            ${profile.kafFrameImage ? `<img class="profile-detail-frame" src="${escapeHtml(profile.kafFrameImage)}" alt="" />` : ""}
          </div>
          <div><p class="eyebrow">Profil public</p><h1>${escapeHtml(profile.displayName || profile.username)}</h1><p class="profile-detail-handle">@${escapeHtml(profile.username)}</p><p class="profile-detail-member">${profile.createdAt ? `Membre depuis ${escapeHtml(formatCommunityDate(profile.createdAt))}` : "Membre de la kommunauté"}</p><p class="profile-detail-activity">${escapeHtml(formatCommunityActivity(profile.lastSeenAt))}</p><p>${escapeHtml(profile.bio || "Aucune présentation pour le moment.")}</p>
            <div class="profile-stat-grid">
              <div><strong>${playlists.length}</strong><span>Playlists</span></div>
              <div><strong>${profileTrackCount}</strong><span>Titres rangés</span></div>
              <div><strong>${profileLikeCount}</strong><span>J’aime</span></div>
              <div><strong>${profileFavoriteCount}</strong><span>Favoris</span></div>
            </div>
            <div class="profile-detail-actions">
              <button class="button secondary" type="button" data-community-share-profile="${escapeHtml(profile.id)}">Partager le profil</button>
              <span class="community-share-status" id="profileShareStatus"></span>
            </div>
          </div>
        </div>
        <div class="section-title-row"><div><p class="eyebrow">Sélection publique</p><h2>Ses playlists</h2></div></div>
        <div class="community-playlist-grid profile-playlist-grid">${playlists.length ? playlists.map(communityPlaylistMiniCard).join("") : `<div class="community-empty-state">Aucune playlist publique.</div>`}</div>
      </section>
    `;
    applyCommunityAccents(playlists);
  } catch (error) {
    profileDetail.innerHTML = `<div class="empty-state"><h1>Profil introuvable</h1><p>${escapeHtml(error.message)}</p></div>`;
  }
}

function formatCommunityDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
}

function formatCommunityActivity(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return "Activité masquée";
  const label = date.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  return Date.now() - date.getTime() < 5 * 60 * 1000 ? `Actif maintenant · ${label}` : `Dernière connexion · ${label}`;
}

function communityCommentsMarkup(playlist) {
  const comments = Array.isArray(playlist.comments) ? playlist.comments : [];
  const commentItems = comments.length
    ? comments.map((comment) => `
        <li class="community-comment">
          <div class="community-comment-heading">
            <strong>${escapeHtml(comment.username)}</strong>
            <time datetime="${escapeHtml(comment.createdAt)}">${escapeHtml(formatCommunityDate(comment.createdAt))}</time>
          </div>
          <p>${escapeHtml(comment.body)}</p>
          ${communityUser?.id === comment.userId ? `<button class="community-comment-delete" type="button" data-community-comment-delete="${escapeHtml(comment.id)}" data-community-comment-playlist="${escapeHtml(playlist.id)}">Supprimer</button>` : ""}
        </li>
      `).join("")
    : `<li class="community-empty-state">Aucun commentaire pour le moment.</li>`;

  const composer = communityUser
    ? `<form class="community-comment-form" data-community-comment-form="${escapeHtml(playlist.id)}">
        <textarea name="body" maxlength="500" rows="2" placeholder="Écrire un commentaire..." required></textarea>
        <button class="button primary" type="submit">Publier</button>
      </form>`
    : `<button class="community-comment-login" type="button" data-community-comment-login>Se konnecter pour commenter</button>`;

  return `
    <details class="community-comments">
      <summary><span>Commentaires</span><strong>${comments.length}</strong></summary>
      <div class="community-comments-body">
        <ul class="community-comment-list">${commentItems}</ul>
        ${composer}
      </div>
    </details>
  `;
}

function resizeCommunityCover(file) {
  if (!file || !file.type.startsWith("image/")) {
    return Promise.reject(new Error("Choisis une image valide."));
  }
  if (file.size > 8 * 1024 * 1024) {
    return Promise.reject(new Error("L’image doit faire moins de 8 Mo."));
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Impossible de lire cette image."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("Cette image ne peut pas être utilisée."));
      image.onload = () => {
        const canvas = document.createElement("canvas");
        const size = 640;
        const cropSize = Math.min(image.naturalWidth, image.naturalHeight);
        const cropX = (image.naturalWidth - cropSize) / 2;
        const cropY = (image.naturalHeight - cropSize) / 2;
        canvas.width = size;
        canvas.height = size;
        canvas.getContext("2d").drawImage(image, cropX, cropY, cropSize, cropSize, 0, 0, size, size);
        const result = canvas.toDataURL("image/jpeg", 0.82);
        if (result.length > 900000) {
          reject(new Error("Cette image reste trop lourde après compression."));
          return;
        }
        resolve(result);
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function ensureSoundCloudScript() {
  if (window.SC?.Widget || document.querySelector("script[src='https://w.soundcloud.com/player/api.js']")) {
    return;
  }

  const script = document.createElement("script");
  script.src = "https://w.soundcloud.com/player/api.js";
  document.head.append(script);
}

function withSoundCloudWidget(callback, attempt = 0) {
  if (window.SC?.Widget) {
    callback();
    return;
  }

  ensureSoundCloudScript();
  if (attempt >= 40) {
    return;
  }

  window.setTimeout(() => withSoundCloudWidget(callback, attempt + 1), 250);
}

function setSoundCloudWidgetVolume(iframe) {
  if (!iframe?.getAttribute("src")) {
    return;
  }

  withSoundCloudWidget(() => {
    window.SC.Widget(iframe).setVolume(soundCloudVolume);
  });
}

function applySoundCloudVolume() {
  document.querySelectorAll("[data-soundcloud-volume], #radioVolume, #globalPlayerVolume").forEach((input) => {
    input.value = String(soundCloudVolume);
  });

  document.querySelectorAll(".mini-player[src], .album-player[src], .soundcloud-panel iframe[src], #radioRandomPlayer[src]").forEach(setSoundCloudWidgetVolume);
  if (globalPlayerWidget && globalPlayerWidgetReady) {
    enforceGlobalPlayerVolume(globalPlayerWidget);
  }
  localStorage.setItem("immigre-radio-volume", String(soundCloudVolume));
}

function clearGlobalPlayerVolumeTimers() {
  globalPlayerVolumeTimers.forEach((timer) => window.clearTimeout(timer));
  globalPlayerVolumeTimers = [];
}

function enforceGlobalPlayerVolume(widget, requestId = globalPlayerRequestId) {
  if (!widget) {
    return;
  }

  clearGlobalPlayerVolumeTimers();
  const apply = () => {
    if (requestId !== globalPlayerRequestId || (globalPlayerWidget && widget !== globalPlayerWidget)) {
      return;
    }
    widget.setVolume(soundCloudVolume);
  };

  apply();
  [60, 180, 420, 900].forEach((delay) => {
    globalPlayerVolumeTimers.push(window.setTimeout(apply, delay));
  });
}

function updateSoundCloudVolumeFromInput(input) {
  soundCloudVolume = Number(input.value);
  applySoundCloudVolume();
}

function formatMediaTime(seconds) {
  const totalSeconds = Math.max(0, Math.floor(Number(seconds) || 0));
  const minutes = Math.floor(totalSeconds / 60);
  const remainingSeconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes}:${remainingSeconds}`;
}

function soundCloudTimeToSeconds(value) {
  return Math.max(0, (Number(value) || 0) / 1000);
}

function setGlobalPlayerPlaying(isPlaying) {
  globalPlayerIsPlaying = isPlaying;
  updateMediaSessionPlaybackState(isPlaying);
  if (isPlaying && activeTrackWidget) {
    startGlobalPlayerProgressWatcher(activeTrackWidget);
  } else if (!isPlaying) {
    stopGlobalPlayerProgressWatcher();
  }
  if (!globalPlayerToggle) {
    return;
  }

  globalPlayerToggle.textContent = isPlaying ? "Ⅱ" : "▶";
  globalPlayerToggle.setAttribute("aria-label", isPlaying ? "Pause" : "Lecture");
  globalPlayerToggle.setAttribute("title", isPlaying ? "Pause" : "Lecture");
  globalMusicPlayer?.classList.toggle("is-playing", isPlaying);
  nightStage?.classList.toggle("is-playing", isPlaying);
}

function updateGlobalPlayerProgress(position = 0, duration = globalPlayerDurationSeconds) {
  globalPlayerCurrentPositionSeconds = Math.max(0, Number(position) || 0);
  globalPlayerDurationSeconds = Number(duration) || globalPlayerDurationSeconds;
  if (globalPlayerIsPlaying && activeTrack?.id && globalPlayerDurationSeconds > 0) void syncVerifiedListenSession("site-global-player", activeTrack, position, globalPlayerDurationSeconds);
  if (globalPlayerProgress && globalPlayerDurationSeconds > 0) {
    globalPlayerProgress.value = String(Math.min(100, Math.max(0, (Number(position) / globalPlayerDurationSeconds) * 100)));
  }
  if (globalPlayerCurrentTime) {
    globalPlayerCurrentTime.textContent = formatMediaTime(position);
  }
  if (globalPlayerDuration) {
    globalPlayerDuration.textContent = formatMediaTime(globalPlayerDurationSeconds);
  }
  if (navigator.mediaSession?.setPositionState && globalPlayerDurationSeconds > 0) {
    try {
      navigator.mediaSession.setPositionState({
        duration: globalPlayerDurationSeconds,
        playbackRate: 1,
        position: Math.max(0, Math.min(Number(position) || 0, globalPlayerDurationSeconds)),
      });
    } catch {
      // Le suivi sur l'écran verrouillé reste optionnel selon le navigateur.
    }
  }
}

function updateGlobalPlayerProgressFromWidget(position, duration) {
  updateGlobalPlayerProgress(soundCloudTimeToSeconds(position), soundCloudTimeToSeconds(duration));
}

function advanceGlobalTrack(widget, requestId = globalPlayerRequestId) {
  if (requestId !== globalPlayerRequestId || activeTrackWidget !== widget || globalPlayerAdvanceRequestId === requestId) {
    return;
  }

  const now = Date.now();
  if (now - globalPlayerLastAdvanceAt < 1400) {
    return;
  }
  globalPlayerLastAdvanceAt = now;

  globalPlayerAdvanceRequestId = requestId;
  if (activeTrack?.id && globalPlayerDurationSeconds > 0) void syncVerifiedListenSession("site-global-player", activeTrack, globalPlayerDurationSeconds, globalPlayerDurationSeconds, { force: true });
  updateGlobalPlayerProgress(globalPlayerDurationSeconds, globalPlayerDurationSeconds);
  if (globalPlayerRepeatEnabled) {
    globalPlayerStartedRequestId = null;
    globalPlayerStartAttempts = 0;
    globalPlayerPlaybackIntent = true;
    widget.seekTo(0);
    updateGlobalPlayerProgress(0, globalPlayerDurationSeconds);
    requestGlobalPlayerPlayback(widget, globalPlayerActiveRequest);
    window.setTimeout(() => {
      if (requestId === globalPlayerRequestId) {
        globalPlayerAdvanceRequestId = null;
      }
    }, 900);
    return;
  }

  setGlobalPlayerPlaying(false);
  globalPlayerStartedRequestId = null;
  clearGlobalPlayerStartTimer();
  window.clearTimeout(globalPlayerAdvanceTimer);
  // Leave SoundCloud's FINISH/PLAY_PROGRESS callback before loading the next
  // source. Calling load() re-entrantly can leave the widget paused at 0:00.
  // Native audio chains in a microtask: in a background tab Chrome throttles timers
  // once the page goes silent, which could stop the chain between two tracks.
  if (widget.nativeAudio) {
    Promise.resolve().then(() => {
      if (requestId === globalPlayerRequestId) playNextTrack({ automatic: true });
    });
    return;
  }
  globalPlayerAdvanceTimer = window.setTimeout(() => {
    if (requestId === globalPlayerRequestId) playNextTrack({ automatic: true });
  }, 120);
}

function stopGlobalPlayerProgressWatcher() {
  if (globalPlayerProgressTimer) {
    window.clearInterval(globalPlayerProgressTimer);
    globalPlayerProgressTimer = null;
  }
}

function startGlobalPlayerProgressWatcher(widget) {
  if (!widget) {
    return;
  }

  stopGlobalPlayerProgressWatcher();
  const requestId = globalPlayerRequestId;
  const update = () => {
    if (requestId !== globalPlayerRequestId || activeTrackWidget !== widget || !globalPlayerIsPlaying) {
      stopGlobalPlayerProgressWatcher();
      return;
    }

    widget.getDuration((duration) => {
      if (!duration || requestId !== globalPlayerRequestId || activeTrackWidget !== widget) {
        return;
      }
      widget.getPosition((position) => {
        if (requestId === globalPlayerRequestId && activeTrackWidget === widget) {
          updateGlobalPlayerProgressFromWidget(position, duration);
          if (position > 100) confirmGlobalPlayerPlayback(widget, requestId);
          if (position > 0 && (duration - position <= 350 || position / duration >= 0.999)) {
            advanceGlobalTrack(widget, requestId);
          }
        }
      });
    });
  };

  update();
  globalPlayerProgressTimer = window.setInterval(update, 500);
}

function unbindActiveTrackWidget() {
  stopGlobalPlayerProgressWatcher();
  const events = window.SC?.Widget?.Events || window.ImmigreAudio?.events;
  if (activeTrackWidget && activeTrackWidgetHandlers && events) {
    activeTrackWidget.unbind(events.PLAY, activeTrackWidgetHandlers.play);
    activeTrackWidget.unbind(events.PAUSE, activeTrackWidgetHandlers.pause);
    activeTrackWidget.unbind(events.PLAY_PROGRESS, activeTrackWidgetHandlers.progress);
    activeTrackWidget.unbind(events.FINISH, activeTrackWidgetHandlers.finish);
  }
  activeTrackWidget = null;
  activeTrackWidgetHandlers = null;
}

function bindGlobalTrackWidget(widget, requestId = globalPlayerRequestId) {
  unbindActiveTrackWidget();
  const events = window.SC?.Widget?.Events || window.ImmigreAudio.events;
  let lastProgressPosition = -1;
  const handlers = {
    play: () => {
      if (requestId !== globalPlayerRequestId || activeTrackWidget !== widget) return;
      enforceGlobalPlayerVolume(widget);
      // The sound really started (even after the start check gave up): the player follows it again.
      globalPlayerPlaybackIntent = true;
      confirmGlobalPlayerPlayback(widget, requestId);
    },
    pause: () => {
      if (requestId !== globalPlayerRequestId || activeTrackWidget !== widget) return;
      if (widget.nativeAudio && globalPlayerIsPlaying) globalPlayerPlaybackIntent = false;
      if (globalPlayerPlaybackIntent) return;
      updateTrackButtonState(activeButton, false);
      setGlobalPlayerPlaying(false);
    },
    progress: (data) => {
      if (requestId !== globalPlayerRequestId || activeTrackWidget !== widget) return;
      const position = Number(data?.currentPosition || 0);
      const duration = Number(data?.duration || 0) || globalPlayerDurationSeconds * 1000;
      updateGlobalPlayerProgressFromWidget(position, duration);
      // Time moving forward means the track is audible: never leave the button on Play while it plays.
      if (position > 100 && lastProgressPosition >= 0 && position > lastProgressPosition && Date.now() - globalPlayerUserPausedAt > 1000) globalPlayerPlaybackIntent = true;
      lastProgressPosition = position;
      if (position > 100) confirmGlobalPlayerPlayback(widget, requestId);
      // Safety net for chaining: the end is also detected here, even if the 500 ms watcher is throttled.
      if (globalPlayerStartedRequestId === requestId && duration > 0 && position > 0 && (duration - position <= 350 || position / duration >= 0.999)) {
        advanceGlobalTrack(widget, requestId);
      }
    },
    finish: () => {
      if (requestId !== globalPlayerRequestId || globalPlayerStartedRequestId !== requestId) return;
      widget.getPosition(position => {
        if (requestId !== globalPlayerRequestId || activeTrackWidget !== widget) return;
        const current = Math.max(globalPlayerCurrentPositionSeconds, Number(position || 0) / 1000);
        if (globalPlayerDurationSeconds > 0 && current < Math.max(0, globalPlayerDurationSeconds - 1.5)) return;
        advanceGlobalTrack(widget, requestId);
      });
    },
  };

  widget.bind(events.PLAY, handlers.play);
  widget.bind(events.PAUSE, handlers.pause);
  widget.bind(events.PLAY_PROGRESS, handlers.progress);
  widget.bind(events.FINISH, handlers.finish);
  activeTrackWidget = widget;
  activeTrackWidgetHandlers = handlers;
}

function showGlobalPlayer(track) {
  if (!globalMusicPlayer || !track) {
    return;
  }

  const sameTrack = activeTrack?.id === track.id;
  if (!sameTrack) resetVerifiedListenSession("site-global-player");
  activeTrack = track;
  if (globalPlayerShuffleEnabled) {
    markGlobalShuffleTrack(track);
    recordGlobalShuffleHistory(track);
  }
  if (!sameTrack) globalPlayerHalfwayTrackId = "";
  updateMediaSessionMetadata(track);
  globalPlayerArtwork.src = track.artwork;
  globalPlayerArtwork.alt = `Pochette ${track.title}`;
  globalPlayerTitle.textContent = track.title;
  updateNightStage(track);
  if (!sameTrack) {
    globalPlayerProgress.value = "0";
    globalPlayerCurrentTime.textContent = "0:00";
    globalPlayerDuration.textContent = "0:00";
    globalPlayerDurationSeconds = 0;
    globalPlayerCurrentPositionSeconds = 0;
    setGlobalPlayerPlaying(false);
  }
  globalMusicPlayer.classList.remove("is-collapsed");
  globalMusicPlayer.hidden = false;
}

function updateMediaSessionMetadata(track) {
  if (!navigator.mediaSession || typeof MediaMetadata === "undefined" || !track) {
    return;
  }

  try {
    const artwork = track.artwork ? new URL(track.artwork, window.location.href).href : "";
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title || "Immigré Production",
      artist: track.account || "Immigré Production",
      album: "Immigré Production",
      artwork: artwork ? [{ src: artwork, sizes: "500x500" }] : [],
    });
  } catch {
    // Media Session reste optionnel selon le navigateur.
  }
}

function updateMediaSessionPlaybackState(isPlaying) {
  if (!navigator.mediaSession) {
    return;
  }
  try {
    navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused";
  } catch {
    // Certains navigateurs exposent Media Session sans accepter playbackState.
  }
}

function setupMediaSession() {
  if (!navigator.mediaSession?.setActionHandler) {
    return;
  }

  const handlers = {
    play: () => {
      if (activeTrack && !globalPlayerIsPlaying) {
        toggleActiveTrackPlayback();
      }
    },
    pause: () => {
      if (activeTrack && globalPlayerIsPlaying) {
        toggleActiveTrackPlayback();
      }
    },
    nexttrack: () => playNextTrack(),
    previoustrack: () => playAdjacentTrack(-1),
  };

  Object.entries(handlers).forEach(([action, handler]) => {
    try {
      navigator.mediaSession.setActionHandler(action, handler);
    } catch {
      // L'action peut ne pas être disponible sur cette version du navigateur.
    }
  });
}

function handleMediaKeydown(event) {
  const actions = {
    MediaPlayPause: "toggle",
    MediaTrackNext: "next",
    MediaTrackPrevious: "previous",
  };
  const action = actions[event.key] || actions[event.code];
  if (!action || !activeTrack) {
    return;
  }

  event.preventDefault();
  if (action === "toggle") {
    toggleActiveTrackPlayback();
  } else if (action === "next") {
    playNextTrack();
  } else {
    playAdjacentTrack(-1);
  }
}

function hideGlobalPlayer() {
  clearGlobalPlayerLoadTimer();
  clearGlobalPlayerStartTimer();
  window.clearTimeout(globalPlayerAdvanceTimer);
  clearGlobalPlayerVolumeTimers();
  globalPlayerFallbackPlayback = false;
  pendingGlobalTrackRequest = null;
  globalPlayerActiveRequest = null;
  globalPlayerPlaybackIntent = false;
  globalPlayerStartedRequestId = null;
  globalPlayerRequestId += 1;
  globalPlayerLoadToken += 1;
  unbindActiveTrackWidget();
  activeTrack = null;
  setGlobalPlayerPlaying(false);
  updateNightStage();
  globalPlayerDurationSeconds = 0;
  if (globalMusicPlayer) {
    globalMusicPlayer.hidden = true;
  }
}

function findTrackButton(trackId) {
  return [...document.querySelectorAll("[data-play-track]")].find((button) => button.dataset.playTrack === trackId) || null;
}

function loadPlaybackQueue() {
  try {
    const savedQueue = JSON.parse(localStorage.getItem("immigre-playback-queue") || "[]");
    playbackQueue = Array.isArray(savedQueue) ? savedQueue.filter((id) => typeof id === "string") : [];
  } catch {
    playbackQueue = [];
  }
}

function savePlaybackQueue() {
  localStorage.setItem("immigre-playback-queue", JSON.stringify(playbackQueue));
}

function syncPlaybackQueueButtons() {
  const queuedIds = new Set(playbackQueue);
  document.querySelectorAll("[data-queue-add]").forEach((button) => {
    const isQueued = queuedIds.has(button.dataset.queueAdd);
    const track = tracks.find((item) => item.id === button.dataset.queueAdd);
    const title = track?.title || "ce titre";
    button.classList.toggle("is-added", isQueued);
    button.textContent = isQueued ? "✓" : "+";
    button.setAttribute("aria-label", `${isQueued ? "Déjà dans" : "Ajouter à"} la file d'écoute : ${title}`);
    button.title = isQueued ? "Déjà dans la file d'écoute" : "Ajouter à la file d'écoute";
  });
}

function renderPlaybackQueue() {
  if (!globalPlayerQueueList) {
    return;
  }

  const queuedTracks = playbackQueue
    .map((id) => tracks.find((track) => track.id === id))
    .filter(Boolean);

  playbackQueue = queuedTracks.map((track) => track.id);
  savePlaybackQueue();
  if (globalPlayerQueueCount) {
    globalPlayerQueueCount.textContent = String(queuedTracks.length);
  }

  globalPlayerQueueList.innerHTML = queuedTracks.length
    ? queuedTracks.map((track, index) => `
        <li class="global-player-queue-item">
          <span>${index + 1}</span>
          <button class="global-player-queue-track" type="button" data-queue-play-index="${index}" aria-label="Lire ${escapeHtml(track.title)}">
            <img src="${escapeHtml(track.artwork)}" alt="" loading="lazy" />
            <span>
              <strong>${escapeHtml(track.title)}</strong>
              <small>${escapeHtml(track.account)}</small>
            </span>
          </button>
          <div class="global-player-queue-actions">
            <button type="button" data-queue-up="${index}" aria-label="Monter ${escapeHtml(track.title)}" title="Monter">↑</button>
            <button type="button" data-queue-down="${index}" aria-label="Descendre ${escapeHtml(track.title)}" title="Descendre">↓</button>
            <button type="button" data-queue-remove="${index}" aria-label="Retirer ${escapeHtml(track.title)}" title="Retirer">×</button>
          </div>
        </li>
      `).join("")
    : `<li class="global-player-queue-empty">Aucun titre en attente.</li>`;

  syncPlaybackQueueButtons();
}

function addTrackToPlaybackQueue(track) {
  if (!track || playbackQueue.includes(track.id)) {
    return;
  }

  playbackQueue.push(track.id);
  savePlaybackQueue();
  if (globalMusicPlayer) {
    globalMusicPlayer.hidden = false;
  }
  renderPlaybackQueue();
}

function movePlaybackQueueItem(index, direction) {
  const nextIndex = index + direction;
  if (index < 0 || nextIndex < 0 || nextIndex >= playbackQueue.length) {
    return;
  }

  [playbackQueue[index], playbackQueue[nextIndex]] = [playbackQueue[nextIndex], playbackQueue[index]];
  savePlaybackQueue();
  renderPlaybackQueue();
}

function removePlaybackQueueItem(index) {
  if (index < 0 || index >= playbackQueue.length) {
    return;
  }

  playbackQueue.splice(index, 1);
  savePlaybackQueue();
  renderPlaybackQueue();
}

function playQueuedTrack(index, options = {}) {
  const track = tracks.find((item) => item.id === playbackQueue[index]);
  if (!track) {
    removePlaybackQueueItem(index);
    return;
  }

  playbackQueue.splice(index, 1);
  savePlaybackQueue();
  renderPlaybackQueue();
  playCatalogTrack(track, { restart: true, ...options });
}

function playNextTrack({ automatic = false } = {}) {
  if (playbackQueue.length) {
    playQueuedTrack(0, { automatic });
    return;
  }

  if (activeTrack) {
    playAdjacentTrack(1, { restart: true, automatic });
  }
}

async function communityApi(body = null, query = "") {
  const response = await fetch(`/api/community${query}`, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json", Accept: "application/json" } : { Accept: "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    credentials: "same-origin",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Action impossible.");
  }
  if (body?.action) window.dispatchEvent(new CustomEvent("immigre:kafpoints-refresh"));
  return data;
}

function socialDateLabel(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "À l'instant";
  }
  return date.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function socialAuthorAvatar(avatarUrl) {
  return escapeHtml(avatarUrl || communityDefaultCover);
}

function socialBodyMarkup(text) {
  const escaped = escapeHtml(text || "");
  return escaped
    .replace(/:([A-Za-z0-9_]{2,64}):/g, (match, code) => {
      const emote = socialEmoteMap.get(code);
      return emote
        ? `<img class="social-inline-emote" src="${escapeHtml(emote.src)}" alt=":${escapeHtml(code)}:" title=":${escapeHtml(code)}:" loading="lazy" decoding="async" />`
        : match;
    })
    .replace(/(^|[\s])@([\p{L}\p{N}_.-]{3,24})/gu, (match, prefix, username) => `${prefix}<button class="social-mention-link" type="button" data-social-mention-profile="${escapeHtml(username)}">@${escapeHtml(username)}</button>`)
    .replace(/\n/g, "<br />");
}

async function loadSocialEmoteCatalogs() {
  try {
    const catalogs = await Promise.all(socialEmoteCatalogs.map(async (catalog) => {
      const response = await fetch(catalog.manifest, { cache: "force-cache" });
      if (!response.ok) throw new Error(`Catalogue ${catalog.label} indisponible.`);
      const data = await response.json();
      return (Array.isArray(data.emotes) ? data.emotes : []).map((emote) => ({
        code: String(emote.code || "").trim(),
        src: `/${String(emote.file || "").replace(/^\/+/, "")}`,
        category: catalog.key,
      })).filter((emote) => /^[A-Za-z0-9_]{2,64}$/.test(emote.code) && emote.src !== "/");
    }));
    socialEmotes = catalogs.flat();
    socialEmoteMap = new Map(socialEmotes.map((emote) => [emote.code, emote]));
    socialEmotesLoaded = true;
    renderSocialEmotePicker();
    renderSocialEmoteInputPreview(socialPostBody);
    renderSocialFeed();
  } catch (error) {
    socialEmotesLoaded = false;
    if (socialEmoteGrid) socialEmoteGrid.innerHTML = `<p>${escapeHtml(error.message || "Emotes indisponibles.")}</p>`;
  }
}

function renderSocialEmotePicker() {
  if (!socialEmoteGrid) return;
  const query = socialEmoteSearchTerm.trim().toLocaleLowerCase("fr-FR");
  const emotes = socialEmotes.filter((emote) => emote.category === socialEmoteCategory && (!query || emote.code.toLocaleLowerCase("fr-FR").includes(query)));
  document.querySelectorAll("[data-social-emote-category]").forEach((button) => button.classList.toggle("is-active", button.dataset.socialEmoteCategory === socialEmoteCategory));
  socialEmoteGrid.innerHTML = emotes.length
    ? emotes.map((emote) => `<button type="button" class="social-emote-item" data-social-emote-code="${escapeHtml(emote.code)}" title=":${escapeHtml(emote.code)}:" aria-label="Ajouter ${escapeHtml(emote.code)}"><img src="${escapeHtml(emote.src)}" alt="" loading="lazy" decoding="async" /><small>${escapeHtml(emote.code)}</small></button>`).join("")
    : `<p>${socialEmotesLoaded ? "Aucune emote trouvée." : "Chargement des emotes..."}</p>`;
}

function openSocialEmotePicker(target) {
  if (!communityUser) {
    openAccountAuth("login");
    return;
  }
  socialEmoteTarget = target || socialPostBody;
  socialEmoteSearchTerm = "";
  if (socialEmoteSearch) socialEmoteSearch.value = "";
  renderSocialEmotePicker();
  if (socialEmotePicker) socialEmotePicker.hidden = false;
  document.body.classList.add("social-emote-picker-open");
  window.setTimeout(() => socialEmoteSearch?.focus({ preventScroll: true }), 60);
}

function closeSocialEmotePicker({ restoreFocus = true } = {}) {
  if (socialEmotePicker) socialEmotePicker.hidden = true;
  document.body.classList.remove("social-emote-picker-open");
  if (restoreFocus && socialEmoteTarget?.isConnected) {
    try { socialEmoteTarget.focus({ preventScroll: true }); } catch { socialEmoteTarget.focus(); }
  }
}

function insertSocialEmote(code) {
  const target = socialEmoteTarget;
  const emote = socialEmoteMap.get(code);
  if (!target?.isConnected || !emote) return;
  const start = Number.isInteger(target.selectionStart) ? target.selectionStart : target.value.length;
  const end = Number.isInteger(target.selectionEnd) ? target.selectionEnd : start;
  const before = target.value.slice(0, start);
  const after = target.value.slice(end);
  const prefix = before && !/\s$/.test(before) ? " " : "";
  const suffix = after && !/^\s/.test(after) ? " " : "";
  const token = `${prefix}:${emote.code}:${suffix}`;
  const nextValue = `${before}${token}${after}`;
  if (target.maxLength > 0 && nextValue.length > target.maxLength) return;
  target.value = nextValue;
  const cursor = before.length + token.length;
  target.setSelectionRange(cursor, cursor);
  target.dispatchEvent(new Event("input", { bubbles: true }));
}

function renderSocialEmoteInputPreview(target) {
  if (!target?.matches?.("#socialPostBody, .social-comment-form input[name='body']")) return;
  const preview = target === socialPostBody
    ? socialComposerEmotePreview
    : target.closest("form")?.querySelector("[data-social-emote-preview]");
  if (!preview) return;
  const emotes = [...String(target.value || "").matchAll(/:([A-Za-z0-9_]{2,64}):/g)]
    .map((match) => socialEmoteMap.get(match[1]))
    .filter(Boolean);
  preview.hidden = !emotes.length;
  preview.innerHTML = emotes.length
    ? `<small>Aperçu</small>${emotes.map((emote) => `<img src="${escapeHtml(emote.src)}" alt=":${escapeHtml(emote.code)}:" title=":${escapeHtml(emote.code)}:" loading="lazy" decoding="async" />`).join("")}`
    : "";
}

function openSocialMediaLightbox(url) {
  if (!socialMediaLightbox || !socialMediaLightboxImage || !url) return;
  socialMediaLightboxImage.src = compatibleCloudinaryImageUrl(url);
  socialMediaLightbox.hidden = false;
  document.body.classList.add("social-media-lightbox-open");
  socialMediaLightbox.querySelector("[data-social-media-close]")?.focus({ preventScroll: true });
}

function closeSocialMediaLightbox() {
  if (!socialMediaLightbox || !socialMediaLightboxImage) return;
  socialMediaLightbox.hidden = true;
  socialMediaLightboxImage.removeAttribute("src");
  document.body.classList.remove("social-media-lightbox-open");
}

function socialYoutubeVideoId(rawUrl) {
  const cleaned = String(rawUrl || "").replace(/[),.;!?]+$/g, "");
  try {
    const url = new URL(cleaned);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (host === "youtu.be") return (url.pathname.slice(1).match(/^[A-Za-z0-9_-]{6,}/) || [""])[0];
    if (!["youtube.com", "m.youtube.com", "youtube-nocookie.com"].includes(host)) return "";
    if (url.pathname === "/watch") return (url.searchParams.get("v") || "").match(/^[A-Za-z0-9_-]{6,}/)?.[0] || "";
    return (url.pathname.match(/^\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{6,})/) || ["", ""])[1];
  } catch {
    return "";
  }
}

function socialYoutubeMarkup(text) {
  const matches = String(text || "").match(/https?:\/\/(?:www\.)?(?:youtube\.com|youtu\.be)\/[^\s<]+/gi) || [];
  const ids = [...new Set(matches.map(socialYoutubeVideoId).filter(Boolean))].slice(0, 2);
  return ids.length
    ? `<div class="social-post-youtube" data-youtube-count="${ids.length}">${ids.map((id) => `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?playsinline=1&rel=0" title="Vidéo YouTube" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`).join("")}</div>`
    : "";
}

function extractSocialYoutubePreview(text) {
  const value = String(text || "");
  const matches = value.match(/https?:\/\/(?:www\.)?(?:youtube\.com|youtu\.be)\/[^\s<]+/gi) || [];
  const match = matches.find((url) => socialYoutubeVideoId(url).length >= 10);
  return match
    ? { url: match.replace(/[),.;!?]+$/g, ""), text: value.replace(match, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim() }
    : { url: "", text: value };
}

function clearSocialMentionProfileHide() {
  if (socialMentionProfileHideTimer) {
    window.clearTimeout(socialMentionProfileHideTimer);
    socialMentionProfileHideTimer = null;
  }
}

function ensureSocialMentionProfileCard() {
  if (socialMentionProfileCard) {
    return socialMentionProfileCard;
  }
  socialMentionProfileCard = document.createElement("div");
  socialMentionProfileCard.className = "social-mention-card";
  socialMentionProfileCard.hidden = true;
  socialMentionProfileCard.setAttribute("role", "dialog");
  socialMentionProfileCard.setAttribute("aria-label", "Aperçu du profil mentionné");
  socialMentionProfileCard.addEventListener("pointerenter", clearSocialMentionProfileHide);
  socialMentionProfileCard.addEventListener("pointerleave", scheduleSocialMentionProfileHide);
  socialMentionProfileCard.addEventListener("click", (event) => {
    const profileButton = event.target.closest("[data-social-mention-card-profile]");
    if (profileButton) {
      openSocialMentionProfileById(profileButton.dataset.socialMentionCardProfile || "");
    }
  });
  document.body.appendChild(socialMentionProfileCard);
  return socialMentionProfileCard;
}

function scheduleSocialMentionProfileHide() {
  clearSocialMentionProfileHide();
  socialMentionProfileHideTimer = window.setTimeout(() => {
    if (socialMentionProfileCard) {
      socialMentionProfileCard.hidden = true;
    }
  }, 180);
}

function positionSocialMentionProfileCard(button) {
  const card = ensureSocialMentionProfileCard();
  const bounds = button.getBoundingClientRect();
  const cardWidth = Math.min(280, window.innerWidth - 24);
  const left = Math.max(12, Math.min(bounds.left, window.innerWidth - cardWidth - 12));
  const top = bounds.bottom + 10;
  card.style.width = `${cardWidth}px`;
  card.style.left = `${left}px`;
  card.style.top = `${Math.min(top, window.innerHeight - 210)}px`;
}

function socialMentionProfileMarkup(profile) {
  const displayName = profile.displayName || profile.username;
  const playlistCount = Array.isArray(profile.playlists) ? profile.playlists.length : 0;
  return `
    <button class="social-mention-card-main" type="button" data-social-mention-card-profile="${escapeHtml(profile.id)}">
      <img src="${socialAuthorAvatar(profile.avatarUrl)}" alt="" loading="lazy" />
      <span><strong>${escapeHtml(displayName)}</strong><small>@${escapeHtml(profile.username)}</small></span>
    </button>
    <p>${escapeHtml(profile.bio || "Membre de la kommunauté Immigré Production.")}</p>
    <span class="social-mention-card-stats">${playlistCount} playlist${playlistCount > 1 ? "s" : ""} publique${playlistCount > 1 ? "s" : ""}</span>
  `;
}

async function fetchSocialMentionProfile(username) {
  const key = String(username || "").toLocaleLowerCase();
  if (!key) {
    return null;
  }
  if (socialMentionProfileCache.has(key)) {
    return socialMentionProfileCache.get(key);
  }
  const data = await communityApi(null, `?view=profile&username=${encodeURIComponent(username)}`);
  const profile = data.profile ? { ...data.profile, playlists: data.playlists || [] } : null;
  if (profile) {
    socialMentionProfileCache.set(key, profile);
  }
  return profile;
}

async function showSocialMentionProfile(button) {
  clearSocialMentionProfileHide();
  const card = ensureSocialMentionProfileCard();
  const username = button.dataset.socialMentionProfile || "";
  positionSocialMentionProfileCard(button);
  card.hidden = false;
  card.innerHTML = `<div class="social-mention-card-loading">Chargement du profil...</div>`;
  const requestId = ++socialMentionProfileRequestId;
  try {
    const profile = await fetchSocialMentionProfile(username);
    if (requestId !== socialMentionProfileRequestId || !profile) {
      return;
    }
    card.innerHTML = socialMentionProfileMarkup(profile);
    positionSocialMentionProfileCard(button);
  } catch {
    if (requestId === socialMentionProfileRequestId) {
      card.innerHTML = `<div class="social-mention-card-loading">Profil indisponible.</div>`;
    }
  }
}

async function openSocialMentionProfileById(profileId) {
  const identifier = String(profileId || "").trim();
  if (!identifier) {
    return;
  }
  try {
    const profile = await communityApi(null, `?view=profile&userId=${encodeURIComponent(identifier)}`).then((data) => data.profile);
    if (profile?.id) {
      if (socialMentionProfileCard) {
        socialMentionProfileCard.hidden = true;
      }
      navigateToCommunityProfile(profile.id);
    }
  } catch {
    // The hover card already communicates unavailable profiles.
  }
}

async function openSocialMentionProfile(username) {
  const profile = await fetchSocialMentionProfile(username).catch(() => null);
  if (profile?.id) {
    if (socialMentionProfileCard) {
      socialMentionProfileCard.hidden = true;
    }
    navigateToCommunityProfile(profile.id);
  }
}

function closeSocialMentionMenu() {
  socialMentionContext = null;
  socialMentionMembers = [];
  socialMentionSelectedIndex = 0;
  if (socialMentionMenu) {
    socialMentionMenu.hidden = true;
    socialMentionMenu.innerHTML = "";
  }
}

function scheduleSocialMentionSuggestions() {
  if (socialMentionDebounceTimer) {
    window.clearTimeout(socialMentionDebounceTimer);
  }
  socialMentionDebounceTimer = window.setTimeout(() => {
    socialMentionDebounceTimer = null;
    void updateSocialMentionSuggestions();
  }, 90);
}

function socialMentionContextFromCaret() {
  if (!socialPostBody) {
    return null;
  }
  const caret = socialPostBody.selectionStart ?? socialPostBody.value.length;
  const beforeCaret = socialPostBody.value.slice(0, caret);
  const match = beforeCaret.match(/(?:^|\s)@([\p{L}\p{N}_.-]*)$/u);
  if (!match) {
    return null;
  }
  return {
    start: caret - match[1].length - 1,
    end: caret,
    query: match[1],
  };
}

function renderSocialMentionMenu() {
  if (!socialMentionMenu) {
    return;
  }
  socialMentionMenu.innerHTML = socialMentionMembers.length
    ? socialMentionMembers.map((member, index) => `
        <button class="social-mention-option ${index === socialMentionSelectedIndex ? "is-selected" : ""}" type="button" role="option" aria-selected="${index === socialMentionSelectedIndex}" data-social-mention-select="${escapeHtml(member.username)}">
          <img src="${socialAuthorAvatar(member.avatarUrl)}" alt="" loading="lazy" />
          <span><strong>@${escapeHtml(member.username)}</strong><small>${escapeHtml(member.displayName)}</small></span>
        </button>
      `).join("")
    : `<p class="social-mention-empty">Aucun membre trouvé.</p>`;
  socialMentionMenu.hidden = false;
}

async function updateSocialMentionSuggestions() {
  const context = socialMentionContextFromCaret();
  if (!context) {
    closeSocialMentionMenu();
    return;
  }
  socialMentionContext = context;
  const requestId = ++socialMentionRequestId;
  try {
    const data = await communityApi(null, `?view=members&search=${encodeURIComponent(context.query)}`);
    if (requestId !== socialMentionRequestId || !socialMentionContext) {
      return;
    }
    socialMentionMembers = Array.isArray(data.members) ? data.members : [];
    socialMentionSelectedIndex = 0;
    renderSocialMentionMenu();
  } catch {
    closeSocialMentionMenu();
  }
}

function selectSocialMention(username) {
  if (!socialPostBody || !socialMentionContext) {
    return;
  }
  const { start, end } = socialMentionContext;
  const value = socialPostBody.value;
  const insertion = `@${username} `;
  socialPostBody.value = `${value.slice(0, start)}${insertion}${value.slice(end)}`;
  const nextCaret = start + insertion.length;
  socialPostBody.setSelectionRange(nextCaret, nextCaret);
  socialPostBody.focus();
  socialPostBody.dispatchEvent(new Event("input", { bubbles: true }));
  closeSocialMentionMenu();
}

function handleSocialMentionKeydown(event) {
  if (!socialMentionMenu || socialMentionMenu.hidden || !socialMentionMembers.length) {
    return;
  }
  if (event.key === "ArrowDown") {
    event.preventDefault();
    socialMentionSelectedIndex = (socialMentionSelectedIndex + 1) % socialMentionMembers.length;
    renderSocialMentionMenu();
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    socialMentionSelectedIndex = (socialMentionSelectedIndex - 1 + socialMentionMembers.length) % socialMentionMembers.length;
    renderSocialMentionMenu();
  } else if (event.key === "Enter" || event.key === "Tab") {
    event.preventDefault();
    selectSocialMention(socialMentionMembers[socialMentionSelectedIndex]?.username || "");
  } else if (event.key === "Escape") {
    event.preventDefault();
    closeSocialMentionMenu();
  }
}

function socialMediaItems(post) {
  if (Array.isArray(post?.media)) {
    return post.media.slice(0, 4).filter((item) => item?.url && item?.type);
  }
  if (post?.mediaType === "gallery") {
    try {
      const items = JSON.parse(post.mediaUrl || "[]");
      return Array.isArray(items) ? items.slice(0, 4).filter((item) => item?.url && item?.type) : [];
    } catch {
      return [];
    }
  }
  return post?.mediaUrl ? [{ url: post.mediaUrl, type: post.mediaType || "image" }] : [];
}

function socialMediaMarkup(post) {
  const items = socialMediaItems(post);
  if (!items.length) return "";
  const author = escapeHtml(post.displayName || post.author);
  const mediaMarkup = items.map((item) => {
    const source = String(item.url || "");
    if (item.type === "video") {
      const videoUrl = compatibleCloudinaryVideoUrl(source);
      const poster = videoPosterUrl(source);
      return `<video src="${escapeHtml(videoUrl)}"${poster ? ` poster="${escapeHtml(poster)}"` : ""} controls preload="metadata" playsinline webkit-playsinline></video>`;
    }
    if (item.type === "voice") return window.ImmigreVoice.render(source, post.displayName || post.author);
    if (item.type === "audio") {
      return `<audio src="${escapeHtml(source)}" controls preload="metadata"></audio>`;
    }
    return `<button class="social-media-open-button" type="button" data-social-media-open="${escapeHtml(source)}" aria-label="Agrandir la photo"><img class="social-expandable-image" src="${escapeHtml(source)}" alt="Média publié par ${author}" loading="lazy" decoding="async" /></button>`;
  }).join("");
  const galleryClass = items.length > 1 ? " social-post-gallery" : "";
  return `<div class="social-post-media${galleryClass}" data-media-count="${items.length}">${mediaMarkup}</div>`;
}

function socialCommentMediaMarkup(comment) {
  if (comment?.mediaUrl && comment.mediaType === "voice") return window.ImmigreVoice.render(comment.mediaUrl, comment.displayName || comment.username);
  if (!comment?.mediaUrl || !["image", "video"].includes(comment.mediaType)) return "";
  if (comment.mediaType === "video") {
    const poster = videoPosterUrl(comment.mediaUrl);
    return `<span class="social-comment-media is-video"><video src="${escapeHtml(compatibleCloudinaryVideoUrl(comment.mediaUrl))}"${poster ? ` poster="${escapeHtml(poster)}"` : ""} controls playsinline preload="metadata"></video></span>`;
  }
  return `<span class="social-comment-media"><button class="social-media-open-button" type="button" data-social-media-open="${escapeHtml(comment.mediaUrl)}" aria-label="Agrandir la photo"><img class="social-expandable-image" src="${escapeHtml(comment.mediaUrl)}" alt="Média de la réponse" loading="lazy" decoding="async" /></button></span>`;
}

function socialSharedTrackMarkup(trackId) {
  const track = tracks.find((item) => item.id === trackId);
  if (!track) {
    return "";
  }
  return `
    <button class="social-shared-track" type="button" data-play-track="${escapeHtml(track.id)}" aria-label="Lire ${escapeHtml(track.title)}">
      <img src="${escapeHtml(track.artwork)}" alt="" loading="lazy" />
      <span><small>${escapeHtml(track.account)}</small><strong>${escapeHtml(track.title)}</strong></span>
      <b aria-hidden="true">▶</b>
    </button>
  `;
}

function socialCommentThreadMarkup(comments, postId, parentId = "", depth = 0) {
  if (depth > 24) return "";
  return window.ImmigreSocialComfort.fold(comments
    .filter((comment) => (comment.parentId || "") === parentId)
    .map((comment) => {
      const replies = socialCommentThreadMarkup(comments, postId, comment.id, depth + 1);
      const replyFormId = `social-reply-${comment.id}`;
      const commentReactions = `<div class="social-comment-reactions"><button class="social-comment-reaction${comment.reaction === "keur" ? " is-active" : ""}" type="button" data-social-comment-reaction="${escapeHtml(comment.id)}" data-social-comment-reaction-type="keur" aria-label="Réagir keur keur"><img src="/assets/daily-vote/keur-keur-160.webp" alt="" loading="lazy" /><span>${Number(comment.reactionKeurCount || 0) || ""}</span></button><button class="social-comment-reaction${comment.reaction === "ouinouin" ? " is-active" : ""}" type="button" data-social-comment-reaction="${escapeHtml(comment.id)}" data-social-comment-reaction-type="ouinouin" aria-label="Réagir ouin ouin"><img src="/assets/daily-vote/ouin-ouin-160.webp" alt="" loading="lazy" /><span>${Number(comment.reactionOuinouinCount || 0) || ""}</span></button></div>`;
      return `
        <article class="social-comment" data-social-comment-id="${escapeHtml(comment.id)}" style="--comment-depth:${Math.min(depth, 4)}">
          <img src="${socialAuthorAvatar(comment.avatarUrl)}" alt="" loading="lazy" />
          <div class="social-comment-content">
            <strong><button class="social-comment-profile" type="button" data-community-profile-id="${escapeHtml(comment.userId)}" data-community-profile-username="${escapeHtml(comment.username)}">${escapeHtml(comment.displayName || comment.username)}</button></strong>
            <small>@${escapeHtml(comment.username)} · ${escapeHtml(socialDateLabel(comment.createdAt))}</small>
            ${comment.body ? `<p>${socialBodyMarkup(comment.body)}</p>` : ""}
            ${socialCommentMediaMarkup(comment)}
            ${commentReactions}
            <button class="social-comment-reply" type="button" data-social-reply-comment="${escapeHtml(comment.id)}" data-social-reply-form="${escapeHtml(replyFormId)}">Répondre</button>
            ${communityUser ? `<form class="social-comment-form social-reply-form is-hidden" id="${escapeHtml(replyFormId)}" data-social-comment-form="${escapeHtml(postId)}" data-parent-comment-id="${escapeHtml(comment.id)}">
              <div class="social-reply-target"><span>Tu réponds à @${escapeHtml(comment.username)}</span><button type="button" data-cancel-comment-reply aria-label="Annuler la réponse ciblée">×</button></div>
              <input name="body" maxlength="500" placeholder="Répondre à @${escapeHtml(comment.username)}..." aria-label="Réponse" />
              <button class="social-comment-emote-button" type="button" data-social-emote-open aria-label="Ajouter une emote" title="Emotes">☺</button>
              <button class="comment-voice-button" type="button" data-comment-voice aria-label="Enregistrer une réponse vocale" aria-expanded="false">🎙</button><label class="social-comment-media-picker" title="Ajouter une image ou une vidéo"><span aria-hidden="true">🖼️</span><input type="file" data-social-comment-media accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" /></label>
              <span class="social-emote-input-preview" data-social-emote-preview hidden></span>
              <span class="social-comment-media-preview" hidden></span>
              <button class="icon-button" type="submit" aria-label="Publier la réponse" title="Publier">➜</button>
            </form>` : ""}
            ${replies ? `<div class="social-comment-replies">${replies}</div>` : ""}
          </div>
        </article>
      `;
    })
    , `${postId}:${parentId || "root"}`);
}

function socialPollResults(poll) {
  const options = Array.isArray(poll?.options) ? poll.options : [];
  const voterCounts = Array.from({ length: options.length }, () => 0);
  (Array.isArray(poll?.voters) ? poll.voters : []).forEach((voter) => {
    const optionIndex = Number(voter.optionIndex);
    if (Number.isInteger(optionIndex) && optionIndex >= 0 && optionIndex < voterCounts.length) {
      voterCounts[optionIndex] += 1;
    }
  });
  const counts = options.map((option, index) => {
    const declaredCount = Number(option?.count);
    const count = Number.isFinite(declaredCount) && declaredCount > 0 ? declaredCount : 0;
    return Math.max(count, voterCounts[index]);
  });
  const total = counts.reduce((sum, count) => sum + count, 0);
  const percentages = counts.map((count) => total ? Math.round((count / total) * 100) : 0);
  return { counts, percentages, total };
}

function socialPollMarkup(post) {
  if (!post?.poll) {
    return "";
  }
  const { counts, percentages, total } = socialPollResults(post.poll);
  const hasVoted = Number.isInteger(post.poll.choice);
  const voters = Array.isArray(post.poll.voters) ? post.poll.voters : [];
  const voterMarkup = voters.length
    ? post.poll.options.map((option, optionIndex) => {
      const names = voters.filter((voter) => Number(voter.optionIndex) === optionIndex).map((voter) => `@${escapeHtml(voter.username)}`);
      return `<div class="social-poll-voter-group"><strong>${escapeHtml(option.label)}</strong><span>${names.length ? names.join(", ") : "Aucun vote"}</span></div>`;
    }).join("")
    : `<span class="social-poll-no-voters">Aucun vote pour le moment.</span>`;
  return `
    <section class="social-poll" aria-label="Sondage">
      <strong>${escapeHtml(post.poll.question)}</strong>
      <div class="social-poll-votes">
        ${post.poll.options.map((option, index) => {
          const count = counts[index];
          const percentage = percentages[index];
          return `<button class="social-poll-option ${post.poll.choice === index ? "is-selected" : ""}" type="button" data-social-poll-vote="${escapeHtml(post.id)}" data-social-poll-option="${index}" ${hasVoted ? "disabled" : ""}>
            <span><b>${escapeHtml(option.label)}</b><small>${count} · ${percentage}%</small></span>
            <i style="width:${percentage}%"></i>
          </button>`;
        }).join("")}
      </div>
      <small class="social-poll-total">${total} vote${total > 1 ? "s" : ""}</small>
      <button class="social-poll-voters-toggle" type="button" data-social-poll-voters="${escapeHtml(post.id)}">Voir qui a voté</button>
      <div class="social-poll-voters" data-social-poll-voters-panel="${escapeHtml(post.id)}" hidden>${voterMarkup}</div>
    </section>
  `;
}

function socialPostMarkup(post) {
  const source = post.isRepost ? post.original : post;
  if (!source) {
    return "";
  }
  const sourceId = source.id;
  const sourceRepostCount = Number(source.repostCount || 0);
  const sourceComments = Array.isArray(source.comments) ? source.comments : [];
  const ownPost = communityUser?.id === post.authorId;
  const authorName = source.displayName || source.author;
  const repostLabel = post.isRepost
    ? `<p class="social-repost-label"><span aria-hidden="true">↻</span> ${escapeHtml(post.displayName || post.author)} a retweeté</p>`
    : "";
  const comments = sourceComments.length
    ? socialCommentThreadMarkup(sourceComments, sourceId)
    : `<p class="social-comments-empty">Aucun commentaire pour le moment.</p>`;
  const commentComposer = communityUser
    ? `<form class="social-comment-form" data-social-comment-form="${escapeHtml(sourceId)}" data-parent-comment-id="">
        <input name="body" maxlength="500" placeholder="Ajouter un commentaire..." aria-label="Commentaire" />
        <button class="social-comment-emote-button" type="button" data-social-emote-open aria-label="Ajouter une emote" title="Emotes">☺</button>
        <button class="comment-voice-button" type="button" data-comment-voice aria-label="Enregistrer une réponse vocale" aria-expanded="false">🎙</button><label class="social-comment-media-picker" title="Ajouter une image ou une vidéo"><span aria-hidden="true">🖼️</span><input type="file" data-social-comment-media accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" /></label>
        <span class="social-emote-input-preview" data-social-emote-preview hidden></span>
        <span class="social-comment-media-preview" hidden></span>
        <button class="icon-button" type="submit" aria-label="Publier le commentaire" title="Publier">➜</button>
      </form>`
    : `<button class="social-inline-login" type="button" data-social-login-action>Se konnecter pour commenter</button>`;

  return `
    <article class="social-post" data-social-post="${escapeHtml(post.id)}">
      ${repostLabel}
      <div class="social-post-head">
        <button class="social-post-avatar-button" type="button" data-community-profile-id="${escapeHtml(source.authorId)}" data-community-profile-username="${escapeHtml(source.author)}" aria-label="Voir le profil de ${escapeHtml(authorName)}">
          <img class="social-post-avatar" src="${socialAuthorAvatar(source.avatarUrl)}" alt="" loading="lazy" />
        </button>
        <div class="social-post-meta">
          <button type="button" data-community-profile-id="${escapeHtml(source.authorId)}" data-community-profile-username="${escapeHtml(source.author)}">${escapeHtml(authorName)}</button>
          <span>@${escapeHtml(source.author)} · ${escapeHtml(socialDateLabel(source.createdAt))}</span>
          ${source.bio ? `<small class="social-post-bio">${escapeHtml(source.bio)}</small>` : ""}
        </div>
        ${ownPost ? `<button class="icon-button social-post-delete" type="button" data-social-delete="${escapeHtml(post.id)}" aria-label="Supprimer le post" title="Supprimer">×</button>` : ""}
      </div>
      ${source.body ? `<p class="social-post-body">${window.ImmigreSocialComfort.text(source.body, socialBodyMarkup(source.body))}</p>` : ""}
      ${socialYoutubeMarkup(source.linkPreviewUrl || source.body)}
      ${post.pinned ? `<p class="social-pinned-label">📌 Épinglé sur le profil</p>` : ""}
      ${socialMediaMarkup(source)}
      ${socialSharedTrackMarkup(source.sharedTrackId)}
      ${socialPollMarkup(source)}
      <div class="social-post-actions" aria-label="Actions du post">
        <button class="social-post-action social-action-repost ${source.reposted ? "is-active" : ""}" type="button" data-social-repost="${escapeHtml(sourceId)}" aria-label="${source.reposted ? "Annuler le retweet" : "Retweeter"}"><b aria-hidden="true">↻</b><span>${sourceRepostCount}</span></button>
        <button class="social-post-action social-reaction-keur ${source.reaction === "keur" ? "is-active" : ""}" type="button" data-social-reaction="${escapeHtml(sourceId)}" data-social-reaction-type="keur" aria-label="Réagir keur keur"><img src="/assets/daily-vote/keur-keur-160.webp" alt="" loading="lazy" /><span>${Number(source.reactionKeurCount || 0)}</span></button>
        <button class="social-post-action social-reaction-ouin ${source.reaction === "ouinouin" ? "is-active" : ""}" type="button" data-social-reaction="${escapeHtml(sourceId)}" data-social-reaction-type="ouinouin" aria-label="Réagir ouin ouin"><img src="/assets/daily-vote/ouin-ouin-160.webp" alt="" loading="lazy" /><span>${Number(source.reactionOuinouinCount || 0)}</span></button>
        <button class="social-post-action social-action-comments" type="button" data-social-comments-toggle="${escapeHtml(post.id)}" aria-label="Afficher les commentaires"><b aria-hidden="true">◯</b><span>${sourceComments.length}</span></button>
        ${communityUser?.id === post.authorId ? `<button class="social-post-action social-action-pin ${post.pinned ? "is-active" : ""}" type="button" data-social-pin="${escapeHtml(post.id)}" aria-label="${post.pinned ? "Désépingler le post" : "Épingler sur le profil"}"><b aria-hidden="true">${post.pinned ? "◆" : "◇"}</b></button>` : ""}
      </div>
      <details class="social-comments">
        <summary>Commentaires</summary>
        <div class="social-comments-list">${comments}</div>
        ${commentComposer}
      </details>
    </article>
  `;
}

function renderSocialFeed() {
  if (!socialFeed) {
    return;
  }
  const query = socialSearchTerm.trim().toLocaleLowerCase();
  const visiblePosts = socialPosts.filter((post) => {
    const source = post.isRepost ? post.original : post;
    const searchable = [
      post.body,
      post.author,
      post.displayName,
      post.bio,
      source?.body,
      source?.author,
      source?.displayName,
      source?.bio,
      source?.poll?.question,
      ...(source?.poll?.options || []).map((option) => option.label),
    ].filter(Boolean).join(" ").toLocaleLowerCase();
    return (!query || searchable.includes(query)) && (!socialFavoritesOnly || Boolean(source?.bookmarked));
  });
  window.ImmigreSocialComfort.render(socialFeed, visiblePosts.length
    ? visiblePosts.map(socialPostMarkup).join("")
    : `<div class="social-empty-state"><strong>${socialFavoritesOnly ? "Aucun favori pour le moment." : query ? "Aucun résultat." : "Le fil est encore silencieux."}</strong><span>${socialFavoritesOnly ? "Ajoute des posts à tes favoris pour les retrouver ici." : query ? "Essaie un autre pseudo ou mot-clé." : "Publie le premier message du fil."}</span></div>`);
  window.ImmigreSocialComfort.hidePending(socialFeed);
  renderSocialDiscovery();
}

function webKommuRelativeTime(value) {
  const elapsed = Math.max(0, Date.now() - new Date(value).getTime());
  if (!Number.isFinite(elapsed) || elapsed < 45_000) return "maintenant";
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h`;
  return socialDateLabel(value);
}

function webKommuActivityLabel(entry) {
  if (entry.type === "listen") return `a écouté ${entry.trackTitle || entry.track_title || "un titre vérifié"}`;
  if (entry.type === "playlist") return `a créé ${entry.name || "une playlist"}`;
  if (entry.type === "blindtest") return `a atteint ${Number(entry.best_score || 0)}/10 au Kafblindtest`;
  if (entry.type === "kafmillion") return `a terminé une partie avec ${Number(entry.correct_answers || 0)} bonne${Number(entry.correct_answers || 0) > 1 ? "s" : ""} réponse${Number(entry.correct_answers || 0) > 1 ? "s" : ""}`;
  if (entry.type === "comment") return "a répondu à un tweet";
  return "vient de publier un tweet";
}

function webKommuActivityMeta(entry) {
  if (["listen", "playlist"].includes(entry.type)) return { className: "music", glyph: "♫" };
  if (["blindtest", "kafmillion"].includes(entry.type)) return { className: "games", glyph: entry.type === "kafmillion" ? "K" : "?" };
  if (entry.type === "comment") return { className: "comment", glyph: "↳" };
  return { className: "social", glyph: "✎" };
}

function webKommuAvatar(entry) {
  return `<span class="web-kommu-avatar"><img src="${socialAuthorAvatar(entry.avatarUrl)}" alt="" loading="lazy" decoding="async" />${entry.kafFrameImage ? `<img class="web-kommu-avatar-frame" src="${escapeHtml(entry.kafFrameImage)}" alt="" loading="lazy" decoding="async" />` : ""}</span>`;
}

function cleanWebKommuActivity(entries) {
  const seenListens = new Map();
  return entries.filter((entry) => {
    if (entry.type !== "listen") return true;
    const title = String(entry.trackTitle || entry.track_title || entry.track_id || "").trim().toLocaleLowerCase("fr-FR");
    const key = `${entry.userId || entry.user_id || ""}:${title}`;
    const timestamp = Date.parse(entry.createdAt || entry.created_at || "");
    const previous = seenListens.get(key);
    if (Number.isFinite(previous) && Number.isFinite(timestamp) && Math.abs(previous - timestamp) < 60000) return false;
    seenListens.set(key, timestamp);
    return true;
  });
}

function renderWebKommuCenter() {
  if (webKommuCenter) webKommuCenter.hidden = socialSurface !== "hub";
  if (!webKommuActivity) return;
  const summary = socialActivitySummary || {};
  const onlineCount = Number(summary.online ?? socialOnlineMembers.length);
  [[webKommuOnline, onlineCount], [webKommuPosts, summary.posts24h], [webKommuComments, summary.comments24h], [webKommuListens, summary.listens24h]].forEach(([node, value]) => { if (node) node.textContent = String(Number(value || 0)); });

  const cleanedActivity = cleanWebKommuActivity(socialRecentActivity);
  webKommuActivity.innerHTML = cleanedActivity.length ? cleanedActivity.slice(0, 10).map((entry, index) => {
    const target = entry.type === "listen" || entry.type === "playlist" ? "music" : entry.type === "blindtest" || entry.type === "kafmillion" ? "game" : "social";
    const postId = entry.type === "post" ? entry.id : entry.type === "comment" ? entry.post_id : "";
    const meta = webKommuActivityMeta(entry);
    return `<button type="button" class="web-kommu-activity-row is-${meta.className}" data-page="${target}"${postId ? ` data-web-kommu-post="${escapeHtml(postId)}"` : ""} style="--web-kommu-delay:${Math.min(index, 8) * 40}ms">${webKommuAvatar(entry)}<i class="web-kommu-kind" aria-hidden="true">${meta.glyph}</i><span><strong>${escapeHtml(entry.displayName || entry.username || "La kommu")}</strong><small>${escapeHtml(webKommuActivityLabel(entry))}</small></span><time>${escapeHtml(webKommuRelativeTime(entry.createdAt))}</time></button>`;
  }).join("") : `<p class="social-sidebar-empty">Le Hub est calme pour le moment.</p>`;

  if (webKommuPopular) webKommuPopular.innerHTML = socialPopularPosts.length ? socialPopularPosts.map((post, index) => {
    const interactions = Number(post.likeCount || 0) + Number(post.commentCount || 0) + Number(post.reactionCount || 0);
    const body = String(post.body || "Un tweet fait parler la kommu.").replace(/\s+/g, " ").trim();
    return `<button type="button" class="web-kommu-popular-row" data-web-kommu-post="${escapeHtml(post.id)}"><b>0${index + 1}</b><span><small>@${escapeHtml(post.username || "kommu")}</small><strong>${escapeHtml(body)}</strong></span><em>${interactions} interaction${interactions > 1 ? "s" : ""}</em></button>`;
  }).join("") : `<p class="social-sidebar-empty">Les discussions populaires apparaîtront ici.</p>`;
  webKommuCenter?.classList.remove("is-updated");
  requestAnimationFrame(() => webKommuCenter?.classList.add("is-updated"));
}

function renderSocialDiscovery() {
  const hashtags = new Map();
  socialPosts.forEach((post) => {
    const source = post.isRepost ? post.original : post;
    if (!source) return;
    const text = String(source.body || "");
    (text.match(/#[\p{L}\p{N}_-]+/gu) || []).forEach((tag) => {
      const key = tag.toLocaleLowerCase();
      hashtags.set(key, { label: tag, count: (hashtags.get(key)?.count || 0) + 1 });
    });
  });

  const onlineMembers = socialOnlineMembers.filter((member) => {
    const lastSeen = Date.parse(member.lastSeenAt || "");
    return Number.isFinite(lastSeen) && Date.now() - lastSeen < 5 * 60 * 1000;
  });

  if (socialActiveMemberCount) {
    const count = onlineMembers.length;
    socialActiveMemberCount.textContent = `${count} actif${count > 1 ? "s" : ""}`;
  }
  if (socialRecentMembers) {
    socialRecentMembers.innerHTML = onlineMembers.length
      ? onlineMembers.slice(0, 5).map((member) => `
        <button class="social-member-row" type="button" data-community-profile-id="${escapeHtml(member.id)}" data-community-profile-username="${escapeHtml(member.username)}">
          <img src="${socialAuthorAvatar(member.avatarUrl)}" alt="" loading="lazy" />
          <span><strong>${escapeHtml(member.displayName || member.username)}</strong><small>@${escapeHtml(member.username)}</small></span>
          <i aria-hidden="true"></i>
        </button>
      `).join("")
      : `<p>Aucun membre actif maintenant.</p>`;
  }
  if (socialTrendingList) {
    const trends = [...hashtags.values()].sort((a, b) => b.count - a.count).slice(0, 4);
    socialTrendingList.innerHTML = trends.length
      ? trends.map((trend, index) => `
        <button class="social-trend-row" type="button" data-social-trend="${escapeHtml(trend.label)}">
          <span><small>0${index + 1}</small><strong>${escapeHtml(trend.label)}</strong></span>
          <b>${trend.count} post${trend.count > 1 ? "s" : ""}</b>
        </button>
      `).join("")
      : `<p>Les prochains sujets naîtront ici.</p>`;
  }
  renderWebKommuCenter();
}

async function loadSocialPresence() {
  if (socialPresenceLoading) return;
  socialPresenceLoading = true;
  try {
    const data = await communityApi(null, "?view=recent-activity");
    socialOnlineMembers = Array.isArray(data.onlineMembers) ? data.onlineMembers : [];
    socialKommuCenterEnabled = data.kommuCenterEnabled === true;
    socialRecentActivity = Array.isArray(data.activity) ? data.activity : [];
    socialActivitySummary = data.summary && typeof data.summary === "object" ? data.summary : {};
    socialPopularPosts = Array.isArray(data.popularPosts) ? data.popularPosts : [];
  } catch {
    socialOnlineMembers = [];
    socialKommuCenterEnabled = false;
    socialRecentActivity = [];
    socialActivitySummary = {};
    socialPopularPosts = [];
  } finally {
    socialPresenceLoading = false;
    renderSocialDiscovery();
  }
}

function replaceSocialPostInDom(postId, posts, action = "", commentId = "") {
  window.ImmigreSocialComfort?.hidePending(socialFeed);
  const wantedId = String(postId || "");
  const nextPost = posts.find((post) => String(post.id) === wantedId)
    || posts.find((post) => post.comments?.some((comment) => String(comment.id) === wantedId));
  const currentPost = nextPost
    ? document.querySelector(`[data-social-post="${CSS.escape(nextPost.id)}"]`)
    : null;
  if (!nextPost || !currentPost) {
    return false;
  }
  const template = document.createElement("template");
  template.innerHTML = socialPostMarkup(nextPost);
  const nextMarkup = template.content.firstElementChild;
  const source = nextPost.isRepost ? nextPost.original : nextPost;
  const sourceId = source?.id || nextPost.id;
  const pulse = (element) => {
    element?.classList.add("social-interaction-pulse");
    window.setTimeout(() => element?.classList.remove("social-interaction-pulse"), 700);
  };
  const copyButton = (currentButton, nextButton) => {
    if (!currentButton || !nextButton) return;
    currentButton.className = nextButton.className;
    currentButton.innerHTML = nextButton.innerHTML;
    [...nextButton.attributes].forEach((attribute) => {
      if (attribute.name !== "class" && attribute.name !== "data-social-reaction" && attribute.name !== "data-social-reaction-type") {
        currentButton.setAttribute(attribute.name, attribute.value);
      }
    });
    pulse(currentButton);
  };

  if (action === "toggle-post-reaction") {
    ["keur", "ouinouin"].forEach((reaction) => {
      copyButton(
        currentPost.querySelector(`[data-social-reaction="${CSS.escape(sourceId)}"][data-social-reaction-type="${reaction}"]`),
        nextMarkup?.querySelector(`[data-social-reaction="${CSS.escape(sourceId)}"][data-social-reaction-type="${reaction}"]`),
      );
    });
    return true;
  }

  if (action === "toggle-comment-reaction") {
    ["keur", "ouinouin"].forEach((reaction) => {
      copyButton(
        currentPost.querySelector(`[data-social-comment-reaction="${CSS.escape(commentId)}"][data-social-comment-reaction-type="${reaction}"]`),
        nextMarkup?.querySelector(`[data-social-comment-reaction="${CSS.escape(commentId)}"][data-social-comment-reaction-type="${reaction}"]`),
      );
    });
    return true;
  }

  if (["add-post-comment", "update-post-comment", "delete-post-comment"].includes(action)) {
    const currentComments = currentPost.querySelector(".social-comments-list");
    const nextComments = nextMarkup?.querySelector(".social-comments-list");
    const currentSummary = currentPost.querySelector(".social-comments > summary");
    const nextSummary = nextMarkup?.querySelector(".social-comments > summary");
    if (currentComments && nextComments) window.ImmigreSocialComfort.render(currentComments, nextComments.innerHTML);
    if (currentSummary && nextSummary) currentSummary.textContent = nextSummary.textContent;
    pulse(currentComments || currentPost);
    return true;
  }

  const currentActions = currentPost.querySelector(".social-post-actions");
  const nextActions = nextMarkup?.querySelector(".social-post-actions");
  if (currentActions && nextActions) {
    currentActions.innerHTML = nextActions.innerHTML;
    pulse(currentActions);
    return true;
  }
  return true;
}

function updateSocialComposerUi() {
  const isMember = Boolean(communityUser?.id);
  if (socialComposer) {
    socialComposer.hidden = !isMember;
    socialComposer.classList.toggle("is-hidden", !isMember);
  }
  if (socialComposerGuest) {
    socialComposerGuest.hidden = isMember;
    socialComposerGuest.classList.toggle("is-hidden", isMember);
  }
  if (!isMember && socialNotificationsPanel) {
    socialNotificationsPanel.hidden = true;
    socialNotificationsPanel.classList.remove("is-open");
    socialNotificationsButton?.classList.remove("is-open");
    socialNotificationsButton?.setAttribute("aria-expanded", "false");
  }
}

function socialNotificationText(notification) {
  const actor = notification.actorDisplayName || notification.actorUsername || "Quelqu'un";
  if (notification.type === "like") {
    return `${actor} a aimé ton post.`;
  }
  if (notification.type === "comment") {
    return `${actor} a commenté ton post.`;
  }
  if (notification.type === "comment-reply") {
    return `${actor} a répondu à ton commentaire.`;
  }
  if (notification.type === "repost") {
    return `${actor} a retweeté ton post.`;
  }
  if (notification.type === "reaction-keur") {
    return `${actor} a réagi keur keur à ton post.`;
  }
  if (notification.type === "reaction-ouinouin") {
    return `${actor} a réagi ouinouin à ton post.`;
  }
  if (notification.type === "comment-reaction-keur") {
    return `${actor} a réagi keur keur à ton commentaire.`;
  }
  if (notification.type === "comment-reaction-ouinouin") {
    return `${actor} a réagi ouin ouin à ton commentaire.`;
  }
  if (notification.type === "mention") {
    return `${actor} t'a mentionné dans un post.`;
  }
  return `${actor} a interagi avec ton post.`;
}

function socialNotificationIcon(type) {
  if (type === "like") return "♥";
  if (type === "comment") return "…";
  if (type === "repost") return "↻";
  if (type === "reaction-keur") return "K";
  if (type === "reaction-ouinouin") return "O";
  if (type === "comment-reaction-keur") return "K";
  if (type === "comment-reaction-ouinouin") return "O";
  if (type === "mention") return "@";
  return "·";
}

function hideSocialNotificationToast() {
  if (socialNotificationToastTimer) {
    window.clearTimeout(socialNotificationToastTimer);
    socialNotificationToastTimer = null;
  }
  socialNotificationToast?.setAttribute("hidden", "");
}

function showSocialNotificationToast(notification, extraCount = 0) {
  if (!socialNotificationToast || !notification) {
    return;
  }
  if (socialNotificationToastAvatar) {
    socialNotificationToastAvatar.src = notification.actorAvatarUrl || communityDefaultCover;
  }
  if (socialNotificationToastTitle) {
    socialNotificationToastTitle.textContent = extraCount > 0
      ? `${extraCount + 1} nouvelles notifications`
      : "Nouvelle notification";
  }
  if (socialNotificationToastText) {
    socialNotificationToastText.textContent = socialNotificationText(notification);
  }
  socialNotificationToast.dataset.postId = notification.postId || "";
  socialNotificationToast.hidden = false;
  socialNotificationToast.classList.remove("is-visible");
  window.requestAnimationFrame(() => socialNotificationToast.classList.add("is-visible"));
  if (socialNotificationToastTimer) {
    window.clearTimeout(socialNotificationToastTimer);
  }
  socialNotificationToastTimer = window.setTimeout(hideSocialNotificationToast, 7000);
}

function updateSocialNotificationsBadge(unreadCount = 0) {
  if (!socialNotificationsBadge) {
    return;
  }
  const count = Number(unreadCount) || 0;
  socialNotificationsBadge.hidden = count === 0;
  socialNotificationsBadge.textContent = count > 99 ? "99+" : String(count);
  if (socialSidebarBadge) {
    socialSidebarBadge.hidden = count === 0;
    socialSidebarBadge.textContent = count > 99 ? "99+" : String(count);
  }
  socialNotificationsButton?.classList.toggle("has-unread", count > 0);
  socialNotificationsButton?.setAttribute("aria-label", count > 0 ? `${count} notification${count > 1 ? "s" : ""} non lue${count > 1 ? "s" : ""}` : "Ouvrir les notifications");
  if (socialNotificationsSummary) {
    socialNotificationsSummary.textContent = count > 0 ? `${count} non lue${count > 1 ? "s" : ""}` : "Tout est lu";
  }
}

function renderSocialNotifications() {
  if (!socialNotificationsList) {
    return;
  }
  socialNotificationsList.innerHTML = socialNotifications.length
    ? socialNotifications.map((notification) => `
        <button class="social-notification ${notification.readAt ? "" : "is-unread"}" type="button" data-social-notification="${escapeHtml(notification.id)}" data-social-notification-post="${escapeHtml(notification.postId)}">
          <span class="social-notification-mark" aria-hidden="true">${socialNotificationIcon(notification.type)}</span>
          <img src="${socialAuthorAvatar(notification.actorAvatarUrl)}" alt="" loading="lazy" />
          <span><strong>${escapeHtml(notification.actorDisplayName || notification.actorUsername || "Quelqu'un")}</strong><small>${escapeHtml(socialNotificationText(notification))}</small><time>${escapeHtml(socialDateLabel(notification.createdAt))}</time></span>
          ${(notification.preview || notification.postBody) ? `<em>“${escapeHtml((notification.preview || notification.postBody).slice(0, 120))}${(notification.preview || notification.postBody).length > 120 ? "…" : "”"}</em>` : ""}
        </button>
      `).join("")
    : `<div class="social-notifications-empty"><strong>Tout est calme.</strong><span>Les interactions du fil social apparaîtront ici.</span></div>`;
}

async function loadSocialNotifications({ notify = false } = {}) {
  if (!communityUser || socialNotificationsLoading) {
    return;
  }
  socialNotificationsLoading = true;
  try {
    const data = await communityApi(null, "?view=notifications");
    const nextNotifications = Array.isArray(data.notifications) ? data.notifications : [];
    const knownIds = new Set(socialNotifications.map((notification) => notification.id));
    const incoming = socialNotificationsInitialized
      ? nextNotifications.filter((notification) => !knownIds.has(notification.id))
      : [];
    socialNotifications = nextNotifications;
    socialNotificationsInitialized = true;
    updateSocialNotificationsBadge(data.unreadCount);
    renderSocialNotifications();
    if (notify && incoming.length) {
      showSocialNotificationToast(incoming[0], incoming.length - 1);
    }
  } catch (error) {
    if (socialNotificationsList) {
      socialNotificationsList.innerHTML = `<p class="social-notifications-empty">${escapeHtml(error.message)}</p>`;
    }
  } finally {
    socialNotificationsLoading = false;
  }
}

async function markSocialNotificationsRead(notificationId = "") {
  if (!communityUser) {
    return;
  }
  try {
    const data = await communityApi({ action: "mark-notifications-read", notificationId });
    socialNotifications = Array.isArray(data.notifications) ? data.notifications : socialNotifications;
    updateSocialNotificationsBadge(data.unreadCount);
    renderSocialNotifications();
  } catch (error) {
    if (socialNotificationsList) {
      socialNotificationsList.innerHTML = `<p class="social-notifications-empty">${escapeHtml(error.message)}</p>`;
    }
  }
}

async function toggleSocialNotifications() {
  if (!communityUser) {
    openAccountAuth("login");
    return;
  }
  const isOpen = !socialNotificationsPanel.hidden;
  socialNotificationsPanel.hidden = isOpen;
  socialNotificationsPanel.classList.toggle("is-open", !isOpen);
  socialNotificationsButton.classList.toggle("is-open", !isOpen);
  socialNotificationsButton.setAttribute("aria-expanded", String(!isOpen));
  if (isOpen) {
    return;
  }
  await loadSocialNotifications({ notify: false });
  if (socialNotifications.some((notification) => !notification.readAt)) {
    await markSocialNotificationsRead();
  }
}

function closeSocialNotifications() {
  if (!socialNotificationsPanel || !socialNotificationsButton) {
    return;
  }
  socialNotificationsPanel.hidden = true;
  socialNotificationsPanel.classList.remove("is-open");
  socialNotificationsButton.classList.remove("is-open");
  socialNotificationsButton.setAttribute("aria-expanded", "false");
}

function resetSocialComposer() {
  window.ImmigreVoice?.cancel();
  socialMediaAsset = null;
  socialYoutubePreviewUrl = "";
  socialSharedTrackId = "";
  socialPollEnabled = false;
  if (socialComposer) {
    socialComposer.reset();
  }
  if (socialComposerCount) {
    socialComposerCount.textContent = "0 / 700";
  }
  renderSocialEmoteInputPreview(socialPostBody);
  if (socialMediaPreview) {
    socialMediaPreview.innerHTML = "";
    socialMediaPreview.hidden = true;
  }
  socialMediaRemove?.classList.add("is-hidden");
  socialPollEditor?.setAttribute("hidden", "");
  socialPollToggle?.classList.remove("is-active");
  if (socialPollOptions) {
    socialPollOptions.innerHTML = `
      <input class="social-poll-option" maxlength="80" placeholder="Choix 1" />
      <input class="social-poll-option" maxlength="80" placeholder="Choix 2" />
    `;
  }
}

function toggleSocialPollEditor() {
  if (!communityUser) {
    openAccountAuth("login");
    return;
  }
  socialPollEnabled = !socialPollEnabled;
  if (socialPollEditor) {
    socialPollEditor.hidden = !socialPollEnabled;
  }
  socialPollToggle?.classList.toggle("is-active", socialPollEnabled);
  if (socialPollEnabled) {
    socialPollQuestion?.focus();
  }
}

function addSocialPollOption() {
  if (!socialPollOptions || socialPollOptions.querySelectorAll(".social-poll-option").length >= 4) {
    return;
  }
  const input = document.createElement("input");
  input.className = "social-poll-option";
  input.maxLength = 80;
  input.placeholder = `Choix ${socialPollOptions.children.length + 1}`;
  socialPollOptions.append(input);
}

async function loadSocialFeed({ silent = false } = {}) {
  if (!socialFeed || socialFeedLoading) {
    return;
  }
  socialFeedLoading = true;
  if (!socialPosts.length) socialFeed.innerHTML = `<div class="social-loading">Chargement du fil...</div>`;
  try {
    const data = await communityApi(null, "?view=social-feed");
    if (!Array.isArray(data.posts)) throw new Error("Le fil reçu est incomplet. Réessaie dans un instant.");
    if (silent && socialPosts.length) {
      if (JSON.stringify(data.posts) !== JSON.stringify(socialPosts)) {
        const known = new Set(socialPosts.map(post => post.id));
        window.ImmigreSocialComfort.pending(socialFeed, data.posts.filter(post => !known.has(post.id)).length, () => { socialPosts = data.posts; renderSocialFeed(); socialFeed.scrollIntoView({ block: "start", behavior: "smooth" }); });
      }
      return;
    }
    socialPosts = data.posts;
    if (Object.prototype.hasOwnProperty.call(data, "user")) {
      communityUser = data.user || null;
      updateCommunityAccountUi();
    }
    updateSocialComposerUi();
    if (communityUser) {
      void loadSocialNotifications();
    }
    renderSocialFeed();
    void loadSocialPresence();
  } catch (error) {
    if (!socialPosts.length) socialFeed.innerHTML = `<div class="social-empty-state"><strong>Le fil n'est pas encore disponible.</strong><span>${escapeHtml(error.message)}</span></div>`;
  } finally {
    socialFeedLoading = false;
  }
}

async function submitSocialPost(event) {
  event.preventDefault();
  if (!communityUser) {
    openAccountAuth("login");
    return;
  }
  const body = socialPostBody?.value.trim() || "";
  if (!body && !socialMediaAsset && !socialSharedTrackId && !socialPollEnabled && !socialYoutubePreviewUrl && !window.ImmigreVoice?.pending()) {
    if (socialComposerStatus) {
      socialComposerStatus.textContent = "Ajoute un message, un média ou un titre.";
    }
    return;
  }
  socialPostSubmit.disabled = true;
  if (socialComposerStatus) {
    socialComposerStatus.textContent = "Publication...";
  }
  try {
    await window.ImmigreVoice?.prepare();
    const data = await communityApi({
      action: "create-post",
      body,
      mediaUrl: socialMediaAsset?.secureUrl || "",
      mediaType: socialMediaAsset?.mediaType || socialMediaAsset?.resourceType || "",
      mediaPublicId: socialMediaAsset?.publicId || "",
      linkPreviewUrl: socialYoutubePreviewUrl,
      sharedTrackId: socialSharedTrackId,
      poll: socialPollEnabled ? {
        question: socialPollQuestion?.value.trim() || "",
        options: [...(socialPollOptions?.querySelectorAll(".social-poll-option") || [])]
          .map((input) => input.value.trim())
          .filter(Boolean),
      } : null,
    });
    socialPosts = Array.isArray(data.posts) ? data.posts : socialPosts;
    resetSocialComposer();
    if (socialComposerStatus) {
      socialComposerStatus.textContent = "Post publié.";
    }
    renderSocialFeed();
  } catch (error) {
    if (socialComposerStatus) {
      socialComposerStatus.textContent = error.message;
    }
  } finally {
    socialPostSubmit.disabled = false;
  }
}

async function toggleSocialPostAction(action, postId, payload = {}) {
  if (!communityUser) {
    openAccountAuth("login");
    return;
  }
  const scrollTop = window.scrollY;
  try {
    const data = await communityApi({ action, postId, ...payload });
    const nextPosts = Array.isArray(data.posts) ? data.posts : socialPosts;
    socialPosts = nextPosts;
    const changedInPlace = replaceSocialPostInDom(payload.commentId || postId, nextPosts, action, payload.commentId || "");
    const localOnlyAction = [
      "toggle-post-like",
      "toggle-post-reaction",
      "toggle-comment-reaction",
      "toggle-post-repost",
      "toggle-post-bookmark",
      "toggle-pin-post",
      "vote-poll",
    ].includes(action);
    if (!changedInPlace && !localOnlyAction) {
      renderSocialFeed();
      window.scrollTo({ top: scrollTop, behavior: "auto" });
    }
  } catch (error) {
    window.alert(error.message);
  }
}

async function submitSocialComment(form) {
  if (form.querySelector("button[type=submit]")?.disabled) return;
  if (!communityUser) {
    openAccountAuth("login");
    return;
  }
  const input = form.querySelector("[name='body']");
  const body = input?.value.trim() || "";
  let media = socialCommentMediaByForm.get(form) || null;
  if (!body && !media && !window.ImmigreVoice?.pendingComment(form)) {
    return;
  }
  const submitButton = form.querySelector("button[type='submit']");
  if (submitButton) {
    submitButton.disabled = true;
  }
  try {
    window.ImmigreSocialComfort.status(form, "sending", "Envoi de la réponse…");
    await window.ImmigreVoice?.prepareComment(form);
    media = socialCommentMediaByForm.get(form) || null;
    const data = await communityApi({
      action: "add-post-comment",
      postId: form.dataset.socialCommentForm,
      body,
      parentCommentId: form.dataset.parentCommentId || "",
      media,
    });
    socialPosts = Array.isArray(data.posts) ? data.posts : socialPosts;
    input.value = "";
    renderSocialEmoteInputPreview(input);
    socialCommentMediaByForm.delete(form);
    window.ImmigreVoice?.cancelComment(form);
    window.ImmigreSocialComfort.clear(form);
    replaceSocialPostInDom(form.dataset.socialCommentForm, socialPosts, "add-post-comment", form.dataset.parentCommentId || "");
  } catch (error) {
    window.ImmigreSocialComfort.status(form, "error", error.message);
  } finally {
    if (submitButton) {
      submitButton.disabled = false;
    }
  }
}

function renderSocialMediaPreview() {
  if (!socialMediaPreview) return;
  const youtube = socialYoutubePreviewUrl ? socialYoutubeMarkup(socialYoutubePreviewUrl) : "";
  let media = "";
  if (socialMediaAsset) {
    const url = escapeHtml(socialMediaAsset.mediaType === "video" || socialMediaAsset.resourceType === "video" ? compatibleCloudinaryVideoUrl(socialMediaAsset.secureUrl) : socialMediaAsset.secureUrl);
    media = socialMediaAsset.mediaType === "voice"
      ? window.ImmigreVoice.render(socialMediaAsset.secureUrl, "", true)
      : socialMediaAsset.mediaType === "audio"
      ? `<audio src="${url}" controls></audio>`
      : socialMediaAsset.mediaType === "video" || socialMediaAsset.resourceType === "video"
        ? `<video src="${url}"${socialMediaAsset?.secureUrl && videoPosterUrl(socialMediaAsset.secureUrl) ? ` poster="${escapeHtml(videoPosterUrl(socialMediaAsset.secureUrl))}"` : ""} controls playsinline webkit-playsinline></video>`
        : `<button class="social-media-open-button" type="button" data-social-media-open="${url}" aria-label="Agrandir la photo"><img class="social-expandable-image" src="${url}" alt="Aperçu du média" /></button>`;
  }
  socialMediaPreview.innerHTML = `${youtube}${media}`;
  socialMediaPreview.hidden = !youtube && !media;
  socialMediaRemove?.classList.toggle("is-hidden", !youtube && !media);
}

async function loadSocialCloudinaryConfig() {
  if (socialCloudinaryConfig) {
    return socialCloudinaryConfig;
  }
  const response = await fetch("/api/cloudinary-config", { headers: { Accept: "application/json" } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Configuration Cloudinary indisponible.");
  }
  socialCloudinaryConfig = data;
  return data;
}

async function loadSocialCloudinarySignature(config, provider = "image", mediaKind = "image") {
  if (!config?.configured || !config?.signed) throw new Error("L'upload sécurisé Cloudinary n'est pas configuré.");
  const timestamp = Math.floor(Date.now() / 1000);
  const response = await fetch("/api/cloudinary-signature", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ timestamp, folder: "immigre-social", provider, media_kind: mediaKind }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.signature || !data.apiKey) throw new Error(data.error || "Signature Cloudinary indisponible.");
  return data;
}

async function openSocialMediaUpload() {
  if (!communityUser) {
    openAccountAuth("login");
    return;
  }
  try {
    const config = await loadSocialCloudinaryConfig();
    if (!config.configured) {
      socialComposerStatus.textContent = "Cloudinary n'est pas encore configuré dans Cloudflare.";
      return;
    }
    socialUploadStatus.textContent = "";
    socialUploadProgress.hidden = true;
    socialMediaFile.value = "";
    socialUploadDialog.hidden = false;
    socialMediaFile.focus();
  } catch (error) {
    socialComposerStatus.textContent = error.message;
  }
}

function closeSocialMediaUpload() {
  if (socialUploadDialog) {
    socialUploadDialog.hidden = true;
  }
}

function uploadSocialMediaFile(file) {
  if (!file) {
    return;
  }
  if (file.size > 50 * 1024 * 1024) {
    socialUploadStatus.textContent = "Ce fichier dépasse la limite de 50 Mo.";
    return;
  }
  const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm", "audio/mpeg", "audio/wav", "audio/x-wav", "audio/wave"]);
  const isAudio = file.type.startsWith("audio/") || /\.(mp3|wav)$/i.test(file.name);
  const provider = isAudio || file.type.startsWith("video/") ? "rich-media" : "image";
  if (!allowedTypes.has(file.type) && !isAudio) {
    socialUploadStatus.textContent = "Format non pris en charge.";
    return;
  }

  socialUploadProgress.hidden = false;
  socialUploadProgressBar.value = 0;
  socialUploadProgressLabel.textContent = "0 %";
  socialUploadStatus.textContent = "Préparation...";

  loadSocialCloudinaryConfig().then(async (configRoot) => {
    const config = configRoot.providers?.[provider] || configRoot;
    const mediaKind = isAudio ? "audio" : file.type.startsWith("video/") ? "video" : "image";
    const signed = await loadSocialCloudinarySignature(config, provider, mediaKind);
    return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("folder", signed.folder);
    formData.append("api_key", signed.apiKey);
    formData.append("timestamp", String(signed.timestamp));
    formData.append("backup", signed.backup);
    formData.append("format", signed.format);
    formData.append("transformation", signed.transformation);
    formData.append("signature", signed.signature);
    const request = new XMLHttpRequest();
    request.open("POST", `https://api.cloudinary.com/v1_1/${encodeURIComponent(signed.cloudName || config.cloudName)}/auto/upload`);
    request.upload.addEventListener("progress", (event) => {
      if (!event.lengthComputable) {
        return;
      }
      const percent = Math.round((event.loaded / event.total) * 100);
      socialUploadProgressBar.value = percent;
      socialUploadProgressLabel.textContent = `${percent} %`;
      socialUploadStatus.textContent = "Envoi en cours...";
    });
    request.addEventListener("load", () => {
      let data = {};
      try {
        data = JSON.parse(request.responseText || "{}");
      } catch {
        data = {};
      }
      if (request.status >= 200 && request.status < 300 && data.secure_url) {
        resolve(data);
      } else {
        reject(new Error(data.error?.message || "Upload impossible."));
      }
    });
    request.addEventListener("error", () => reject(new Error("Connexion Cloudinary impossible.")));
    request.addEventListener("abort", () => reject(new Error("Upload annulé.")));
    request.send(formData);
    });
  }).then((data) => {
    socialMediaAsset = {
      secureUrl: data.secure_url,
      resourceType: data.resource_type || "image",
      mediaType: isAudio ? "audio" : data.resource_type || "image",
      publicId: data.public_id || "",
    };
    renderSocialMediaPreview();
    socialUploadStatus.textContent = "Média prêt à être publié.";
    socialComposerStatus.textContent = "Média prêt à être publié.";
    window.setTimeout(closeSocialMediaUpload, 500);
  }).catch((error) => {
    socialUploadStatus.textContent = error.message;
  });
}

async function uploadSocialCommentMedia(file, { voice = false } = {}) {
  if (!file || file.size > 50 * 1024 * 1024) throw new Error("Le média doit faire moins de 50 Mo.");
  if (!voice && !["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm"].includes(file.type)) throw new Error("Ajoute une image ou une vidéo compatible.");
  const mediaKind = voice ? "voice" : file.type.startsWith("video/") ? "video" : "image";
  const provider = ["video", "voice"].includes(mediaKind) ? "rich-media" : "image";
  const configRoot = await loadSocialCloudinaryConfig();
  const config = configRoot.providers?.[provider] || configRoot;
  const signed = await loadSocialCloudinarySignature(config, provider, mediaKind);
  const formData = new FormData();
  formData.append("file", file);
  formData.append("folder", signed.folder);
  formData.append("api_key", signed.apiKey);
  formData.append("timestamp", String(signed.timestamp));
  formData.append("backup", signed.backup);
  formData.append("format", signed.format);
  formData.append("transformation", signed.transformation);
  formData.append("signature", signed.signature);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(signed.cloudName || config.cloudName)}/auto/upload`, { method: "POST", body: formData });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.secure_url) throw new Error(data.error?.message || "Upload impossible.");
  return { url: data.secure_url, type: mediaKind, publicId: data.public_id || "" };
}

function shareCurrentTrackToSocial() {
  if (!communityUser) {
    openAccountAuth("login");
    return;
  }
  if (!activeTrack) {
    socialComposerStatus.textContent = "Lance un titre avant de le partager.";
    return;
  }
  socialSharedTrackId = activeTrack.id;
  if (socialPostBody && !socialPostBody.value.trim()) {
    socialPostBody.value = `J'écoute ${activeTrack.title}`;
    socialPostBody.dispatchEvent(new Event("input"));
  }
  socialComposerStatus.textContent = `${activeTrack.title} est prêt à être partagé.`;
}

function dailyVoteChoiceLabel(choice) {
  return choice === "keur" ? "team keur keur" : "team ouin ouin";
}

function dailyVoteDateLabel(day) {
  if (!day) {
    return "Aujourd'hui";
  }
  const date = new Date(`${day}T12:00:00`);
  return Number.isNaN(date.getTime())
    ? day
    : date.toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
}

function renderDailyVoteSummary(data) {
  dailyVoteData = data;
  const keur = Number(data?.counts?.keur) || 0;
  const ouin = Number(data?.counts?.ouin) || 0;
  const total = keur + ouin;
  const keurPercent = total ? Math.round((keur / total) * 100) : 0;
  const ouinPercent = total ? Math.round((ouin / total) * 100) : 0;

  if (dailyVoteDate) {
    dailyVoteDate.textContent = dailyVoteDateLabel(data?.day);
  }
  if (dailyVoteCardKeur) {
    dailyVoteCardKeur.textContent = `${keur} vote${keur > 1 ? "s" : ""}`;
  }
  if (dailyVoteCardOuin) {
    dailyVoteCardOuin.textContent = `${ouin} vote${ouin > 1 ? "s" : ""}`;
  }
  if (dailyVoteCardStatus) {
    dailyVoteCardStatus.textContent = communityUser?.id && data?.userChoice
      ? `Tu as choisi ${dailyVoteChoiceLabel(data.userChoice)} aujourd'hui.`
      : `${total} vote${total > 1 ? "s" : ""} aujourd'hui. Clique sur une équipe pour participer.`;
  }

  if (dailyVoteResultsKeur) {
    dailyVoteResultsKeur.textContent = String(keur);
  }
  if (dailyVoteResultsOuin) {
    dailyVoteResultsOuin.textContent = String(ouin);
  }
  if (dailyVoteBarKeur) {
    dailyVoteBarKeur.style.width = `${keurPercent}%`;
  }
  if (dailyVoteBarOuin) {
    dailyVoteBarOuin.style.width = `${ouinPercent}%`;
  }
  if (dailyVoteResultsTitle) {
    dailyVoteResultsTitle.textContent = total ? `${total} vote${total > 1 ? "s" : ""} dans la kommu` : "La kommu n'a pas encore voté";
  }
  if (dailyVoteYourChoice) {
    dailyVoteYourChoice.textContent = data?.userChoice
      ? `Ton choix : ${dailyVoteChoiceLabel(data.userChoice)}.`
      : "";
  }
  if (dailyVoteVoters) {
    dailyVoteVoters.innerHTML = (data?.voters || []).length
      ? data.voters.map((voter) => `<span class="daily-vote-voter"><strong>${escapeHtml(voter.displayName || voter.username)}</strong> : ${escapeHtml(dailyVoteChoiceLabel(voter.choice))}</span>`).join("")
      : `<span class="daily-vote-voter">Aucun vote pour le moment.</span>`;
  }
  if (dailyVoteRankingKeur) {
    dailyVoteRankingKeur.textContent = String(Number(data?.standings?.keur) || 0);
  }
  if (dailyVoteRankingOuin) {
    dailyVoteRankingOuin.textContent = String(Number(data?.standings?.ouin) || 0);
  }
  if (dailyVoteRankingTie) {
    const ties = Number(data?.standings?.ties) || 0;
    dailyVoteRankingTie.textContent = `${ties} égalité${ties > 1 ? "s" : ""}`;
  }
  if (dailyVoteHistory) {
    dailyVoteHistory.innerHTML = (data?.history || []).length
      ? data.history.map((entry) => {
        const winnerLabel = entry.winner === "keur"
          ? "Team keur keur gagne"
          : entry.winner === "ouin"
            ? "Team ouin ouin gagne"
            : entry.winner === "tie"
              ? "Égalité"
              : "En cours";
        return `<div class="daily-vote-history-row"><span>${escapeHtml(dailyVoteDateLabel(entry.day))}</span><strong>${entry.counts.keur} - ${entry.counts.ouin}</strong><small>${winnerLabel}</small></div>`;
      }).join("")
      : `<p class="daily-vote-history-empty">Aucune journée terminée pour le moment.</p>`;
  }
}

function openDailyVoteModal(mode = "prompt") {
  if (document.documentElement.classList.contains("app-admin-mode")) return;
  if (!dailyVoteModal) {
    return;
  }
  const isPrompt = mode === "prompt";
  dailyVoteModal.hidden = false;
  dailyVotePrompt.hidden = !isPrompt;
  dailyVoteResults.hidden = isPrompt;
  if (!isPrompt) {
    renderDailyVoteSummary(dailyVoteData || { counts: {}, voters: [] });
    const isGuest = mode === "guest";
    dailyVoteGuestNote.hidden = !isGuest;
    dailyVoteClose.textContent = isGuest ? "Fermer" : "Continuer";
  }
}

function closeDailyVoteModal() {
  if (dailyVoteModal) {
    dailyVoteModal.hidden = true;
  }
}

async function submitDailyVote(choice) {
  if (!communityUser) {
    openDailyVoteModal("guest");
    return;
  }
  if (dailyVoteData?.userChoice) {
    openDailyVoteModal("results");
    return;
  }
  if (dailyVoteSubmitting) {
    return;
  }

  dailyVoteSubmitting = true;
  document.querySelectorAll("[data-daily-vote-choice]").forEach((button) => {
    button.disabled = true;
  });
  try {
    const data = await communityApi({ action: "daily-vote", choice });
    renderDailyVoteSummary(data);
    openDailyVoteModal("results");
  } catch (error) {
    if (error.message.includes("pas encore configuré")) {
      dailyVoteCardStatus.textContent = error.message;
    } else {
      dailyVoteCardStatus.textContent = error.message;
      openDailyVoteModal("results");
    }
  } finally {
    dailyVoteSubmitting = false;
    document.querySelectorAll("[data-daily-vote-choice]").forEach((button) => {
      button.disabled = false;
    });
  }
}

async function loadDailyVoteData() {
  try {
    const data = await communityApi(null, "?view=daily-votes");
    renderDailyVoteSummary(data);
    if (Number(data?.kafpointsAwarded || 0) > 0) {
      window.dispatchEvent(new CustomEvent("immigre:kafpoints-refresh"));
    }
    if (communityUser && !data.userChoice) {
      openDailyVoteModal("prompt");
    }
  } catch (error) {
    if (dailyVoteCardStatus) {
      dailyVoteCardStatus.textContent = error.message;
    }
  }
}

function communityTrackTitles(trackIds) {
  return trackIds
    .map((id) => tracks.find((track) => track.id === id))
    .filter(Boolean);
}

function renderCommunityPlaylists() {
  if (!communityPlaylistGrid) {
    return;
  }

  if (!communityPlaylists.length) {
    communityPlaylistGrid.innerHTML = `<div class="community-empty-state">Aucune playlist pour le moment. Krée la première.</div>`;
    return;
  }

  communityPlaylistGrid.innerHTML = communityPlaylists.map(communityPlaylistMiniCard).join("");
  applyCommunityAccents();
}

function renderAccountPlaylists() {
  if (!accountPlaylistGrid) {
    return;
  }

  const ownPlaylists = communityPlaylists.filter((playlist) => playlist.ownerId === communityUser?.id);
  accountPlaylistGrid.innerHTML = ownPlaylists.length
    ? ownPlaylists.map((playlist) => communityPlaylistMiniCard(playlist, { own: true })).join("")
    : `<div class="community-empty-state">Tu n’as pas encore kréé de playlist.</div>`;
  if (favoritePlaylistGrid) {
    const favorites = communityPlaylists.filter((playlist) => playlist.favorited);
    favoritePlaylistGrid.innerHTML = favorites.length ? favorites.map(communityPlaylistMiniCard).join("") : `<div class="community-empty-state">Aucune playlist dans tes favoris.</div>`;
    applyCommunityAccents();
  }
  applyCommunityAccents();
}

function renderCommunityProfileStats() {
  if (!communityUser) {
    return;
  }
  const ownPlaylists = communityPlaylists.filter((playlist) => playlist.ownerId === communityUser.id);
  const trackIds = new Set(ownPlaylists.flatMap((playlist) => playlist.trackIds || []));
  const likes = ownPlaylists.reduce((total, playlist) => total + Number(playlist.likeCount || 0), 0);
  const favorites = communityPlaylists.filter((playlist) => playlist.favorited).length;
  if (communityProfilePlaylistCount) {
    communityProfilePlaylistCount.textContent = String(ownPlaylists.length);
  }
  if (communityProfileTrackCount) {
    communityProfileTrackCount.textContent = String(trackIds.size);
  }
  if (communityProfileLikeCount) {
    communityProfileLikeCount.textContent = String(likes);
  }
  if (communityProfileFavoriteCount) {
    communityProfileFavoriteCount.textContent = String(favorites);
  }
}

function renderAccountRecentTracks() {
  if (!accountRecentTracks) {
    return;
  }
  const recentTracks = listeningHistory
    .map((id) => tracks.find((track) => track.id === id))
    .filter(Boolean)
    .slice(0, 6);
  accountRecentTracks.innerHTML = recentTracks.length
    ? recentTracks.map((track) => trackTemplate(track, "small")).join("")
    : `<div class="community-empty-state">Tes écoutes récentes apparaîtront ici.</div>`;
}

function wrappedDateKey(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("fr-CA");
}

function wrappedDateLabel(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

function wrappedStats() {
  const sourceEvents = listeningEvents.length
    ? listeningEvents
    : listeningHistory.map((id, index) => ({ id, at: Date.now() - index * 86400000 }));
  const eventItems = sourceEvents
    .map((event) => ({ ...event, track: tracks.find((track) => track.id === event.id) }))
    .filter((event) => event.track);
  const counts = new Map();
  const accountCounts = new Map();
  eventItems.forEach(({ track }) => {
    counts.set(track.id, (counts.get(track.id) || 0) + 1);
    accountCounts.set(track.account, (accountCounts.get(track.account) || 0) + 1);
  });
  const topTracks = [...counts.entries()]
    .map(([id, count]) => ({ track: tracks.find((track) => track.id === id), count }))
    .filter((entry) => entry.track)
    .sort((a, b) => b.count - a.count || Date.parse(b.track.date) - Date.parse(a.track.date))
    .slice(0, 5);
  const topAccount = [...accountCounts.entries()].sort((a, b) => b[1] - a[1])[0];
  const uniqueDays = new Set(eventItems.map((event) => wrappedDateKey(event.at)).filter(Boolean));
  const hourCounts = new Map();
  eventItems.forEach((event) => {
    const hour = new Date(event.at).getHours();
    hourCounts.set(hour, (hourCounts.get(hour) || 0) + 1);
  });
  const topHour = [...hourCounts.entries()].sort((a, b) => b[1] - a[1])[0];
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (6 - index));
    const key = wrappedDateKey(date);
    return { key, label: date.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", ""), count: eventItems.filter((event) => wrappedDateKey(event.at) === key).length };
  });
  const maxWeek = Math.max(...week.map((day) => day.count), 1);
  const ownPlaylists = communityPlaylists.filter((playlist) => playlist.ownerId === communityUser?.id);
  const trackCount = new Set(ownPlaylists.flatMap((playlist) => playlist.trackIds || [])).size;
  const topTrack = topTracks[0]?.track || tracks[0];
  const totalListens = eventItems.length;
  const badge = totalListens >= 30 ? "Habitué de la maison" : totalListens >= 10 ? "En pleine rotation" : "Première écoute";
  const signature = topAccount?.[0] === "Immigré Production 2" ? "Prod 2 dans les veines" : topAccount?.[0] === "Immigré Production" ? "Racines de la Prod 1" : "Explorateur du catalogue";

  return { eventItems, topTracks, topTrack, totalListens, uniqueTracks: new Set(eventItems.map((event) => event.track.id)).size, uniqueDays: uniqueDays.size, topAccount, topHour, week, maxWeek, ownPlaylists, trackCount, badge, signature };
}

function renderWrapped() {
  if (!wrappedContent) {
    return;
  }
  if (!communityUser) {
    wrappedContent.innerHTML = `
      <section class="wrapped-locked">
        <p class="eyebrow">Immigré Wrapped</p>
        <h1>Ton année en musique</h1>
        <p>Konnecte-toi pour découvrir tes titres les plus lancés, tes habitudes et ta signature musicale.</p>
        <button class="button primary nav-button" type="button" data-page="account">Se konnecter</button>
      </section>
    `;
    return;
  }

  const stats = wrappedStats();
  const userName = communityUser.displayName || communityUser.username;
  const topTracksMarkup = stats.topTracks.length
    ? stats.topTracks.map(({ track, count }, index) => `
      <button class="wrapped-track-row" type="button" data-play-track="${escapeHtml(track.id)}">
        <span class="wrapped-track-rank">0${index + 1}</span>
        <img src="${escapeHtml(track.artwork)}" alt="" loading="lazy" />
        <span class="wrapped-track-info"><strong>${escapeHtml(track.title)}</strong><small>${escapeHtml(track.account)}</small></span>
        <strong class="wrapped-track-count">${count} écoute${count > 1 ? "s" : ""}</strong>
      </button>
    `).join("")
    : `<div class="wrapped-empty"><strong>Ton histoire commence ici.</strong><span>Lance quelques titres pour remplir ton Wrapped.</span></div>`;
  const weekMarkup = stats.week.map((day) => `
    <div class="wrapped-day"><span>${escapeHtml(day.label)}</span><i style="--bar-size:${Math.max(day.count ? 16 : 4, (day.count / stats.maxWeek) * 100)}%" title="${day.count} écoute${day.count > 1 ? "s" : ""}"></i><strong>${day.count || ""}</strong></div>
  `).join("");
  const listeningPeak = stats.topHour ? `${String(stats.topHour[0]).padStart(2, "0")}h` : "--";
  const topAccountLabel = stats.topAccount?.[0] || "Le catalogue entier";

  wrappedContent.innerHTML = `
    <button class="back-link" type="button" data-wrapped-back>← Retour à mon espace</button>
    <section class="wrapped-hero">
      <div class="wrapped-hero-copy">
        <p class="eyebrow">Ton bilan personnel</p>
        <h1>IMMIGRÉ<br /><span>WRAPPED</span></h1>
        <p class="wrapped-hero-intro">${escapeHtml(userName)}, voilà ce que ta façon d’écouter raconte de toi.</p>
        <div class="wrapped-hero-actions">
          <button class="button primary" type="button" data-wrapped-share>Partager mon Wrapped</button>
          <span class="community-share-status" id="wrappedShareStatus"></span>
        </div>
      </div>
      <div class="wrapped-hero-art">
        <span class="wrapped-orbit wrapped-orbit-one" aria-hidden="true"></span>
        <span class="wrapped-orbit wrapped-orbit-two" aria-hidden="true"></span>
        <div class="wrapped-hero-art-inner">
          <img src="${escapeHtml(stats.topTrack.artwork)}" alt="Pochette de ${escapeHtml(stats.topTrack.title)}" />
          <span>Ton titre<br />numéro 01</span>
        </div>
      </div>
      <div class="wrapped-year-mark">2026<br /><span>ÉDITION IP</span></div>
    </section>

    <section class="wrapped-stat-grid" aria-label="Statistiques Wrapped">
      <article class="wrapped-stat-card wrapped-stat-orange"><span>Titres lancés</span><strong>${stats.totalListens}</strong><small>dans ton historique</small></article>
      <article class="wrapped-stat-card wrapped-stat-green"><span>Titres différents</span><strong>${stats.uniqueTracks}</strong><small>qui ont tourné chez toi</small></article>
      <article class="wrapped-stat-card wrapped-stat-blue"><span>Jours d’écoute</span><strong>${stats.uniqueDays}</strong><small>depuis le début</small></article>
      <article class="wrapped-stat-card wrapped-stat-cream"><span>Heure de pointe</span><strong>${listeningPeak}</strong><small>ton moment préféré</small></article>
    </section>

    <section class="wrapped-content-grid">
      <article class="wrapped-panel wrapped-top-panel">
        <div class="wrapped-panel-heading"><div><p class="eyebrow">Ton classement</p><h2>Tes titres en boucle</h2></div><span class="wrapped-panel-number">01—05</span></div>
        <div class="wrapped-track-list">${topTracksMarkup}</div>
      </article>
      <aside class="wrapped-panel wrapped-signature-panel">
        <p class="eyebrow">Ta signature</p>
        <h2>${escapeHtml(stats.signature)}</h2>
        <div class="wrapped-signature-rule"></div>
        <p>Tu as surtout traîné du côté de <strong>${escapeHtml(topAccountLabel)}</strong>.</p>
        <div class="wrapped-badge"><span>Badge débloqué</span><strong>${escapeHtml(stats.badge)}</strong></div>
        <div class="wrapped-mini-stats"><div><strong>${stats.ownPlaylists.length}</strong><span>Playlists créées</span></div><div><strong>${stats.trackCount}</strong><span>Titres rangés</span></div></div>
      </aside>
    </section>

    <section class="wrapped-panel wrapped-week-panel">
      <div class="wrapped-panel-heading"><div><p class="eyebrow">Ton rythme</p><h2>Les 7 derniers jours</h2></div><span>activité locale</span></div>
      <div class="wrapped-week-chart">${weekMarkup}</div>
    </section>

    <section class="wrapped-bottom-note"><span>Immigré Production</span><strong>Souvent imité, jamais égalé.</strong><span>Ton histoire continue à chaque lecture.</span></section>
  `;
}

function renderCommunityProfileForm() {
  if (!communityUser || !communityProfileDisplayName) {
    return;
  }
  communityProfileDisplayName.value = communityUser.displayName || communityUser.username || "";
  communityProfileBio.value = communityUser.bio || "";
  communityProfilePreview.src = communityUser.avatarUrl || communityDefaultCover;
  if (communityProfileFrame) {
    const frameImage = communityUser.kafFrameImage || "";
    communityProfileFrame.src = frameImage;
    communityProfileFrame.hidden = !frameImage;
  }
  communityProfileHeading.textContent = communityUser.displayName || communityUser.username;
  if (communityProfileHandle) {
    communityProfileHandle.textContent = `@${communityUser.username}`;
  }
  if (communityProfileMemberSince) {
    communityProfileMemberSince.textContent = communityUser.createdAt
      ? `Membre depuis ${formatCommunityDate(communityUser.createdAt)}`
      : "Membre depuis peu";
  }
}

function renderCommunityEditor() {
  if (!communityPlaylistEditor) {
    return;
  }

  const playlist = communityPlaylists.find((item) => item.id === communityPlaylistEditorId);
  if (!playlist || communityUser?.id !== playlist.ownerId) {
    communityPlaylistEditor.hidden = true;
    communityPlaylistEditor.innerHTML = "";
    return;
  }

  const playlistTracks = communityTrackTitles(playlist.trackIds);
  communityPlaylistEditor.hidden = false;
  communityPlaylistEditor.dataset.coverCleared = "false";
  communityPlaylistEditor.dataset.pendingCover = "";
  communityPlaylistEditor.innerHTML = `
    <div class="community-editor-heading">
      <div>
        <p class="eyebrow">Ta playlist</p>
        <h3>Modifier ${escapeHtml(playlist.name)}</h3>
      </div>
      <button class="icon-button" type="button" data-community-editor-close aria-label="Fermer">×</button>
    </div>
    <label class="community-editor-name">Nom<input data-community-editor-name value="${escapeHtml(playlist.name)}" maxlength="80" /></label>
    <div class="community-editor-cover">
      <div class="community-editor-cover-preview">
        <img data-community-editor-cover-preview src="${escapeHtml(playlist.coverUrl || communityDefaultCover)}" alt="Aperçu de la pochette" />
      </div>
      <div class="community-editor-cover-controls">
        <label class="community-editor-file">Pochette de la playlist<input data-community-editor-cover type="file" accept="image/png,image/jpeg,image/webp" /></label>
        <p>Image carrée recommandée. Elle sera recadrée automatiquement.</p>
        <button class="button secondary" type="button" data-community-editor-cover-clear>Retirer la pochette</button>
      </div>
    </div>
    <ol class="community-editor-track-list">
      ${playlistTracks.length ? playlistTracks.map((track, index) => `
        <li>
          <span>${index + 1}</span>
          <strong>${escapeHtml(track.title)}</strong>
          <button class="icon-button" type="button" data-community-editor-remove="${escapeHtml(track.id)}" aria-label="Retirer ${escapeHtml(track.title)}">×</button>
        </li>
      `).join("") : `<li class="community-empty-state">Aucun titre dans cette playlist.</li>`}
    </ol>
    <div class="community-editor-actions">
      <button class="button primary" type="button" data-community-editor-save="${escapeHtml(playlist.id)}">Sauvegarder</button>
      <button class="button secondary" type="button" data-community-editor-delete="${escapeHtml(playlist.id)}">Supprimer la playlist</button>
    </div>
    <p class="admin-error" id="communityEditorError"></p>
  `;
}

function updateCommunityAccountUi() {
  const nextUserId = communityUser?.id || "";
  if (nextUserId !== socialNotificationsUserId) {
    verifiedListenSessions.clear();
    socialNotificationsUserId = nextUserId;
    socialNotifications = [];
    socialNotificationsInitialized = false;
    socialNotificationToast?.setAttribute("hidden", "");
  }
  if (communityAccountActions) {
    communityAccountActions.hidden = Boolean(communityUser);
  }
  if (communityUserPanel) {
    communityUserPanel.hidden = !communityUser;
  }
  if (accountGuestView) {
    accountGuestView.hidden = Boolean(communityUser);
  }
  if (accountMemberView) {
    accountMemberView.hidden = !communityUser;
  }
  if (accountNavButton) {
    accountNavButton.textContent = communityUser ? `@${communityUser.username}` : "Konnection";
    accountNavButton.classList.toggle("is-authenticated", Boolean(communityUser));
    accountNavButton.setAttribute("aria-label", communityUser ? "Ouvrir mon espace" : "Se konnecter");
  }
  if (accountPageTitle) {
    accountPageTitle.textContent = communityUser ? "Mon espace" : "Espace personnel";
  }
  if (communityCurrentUser) {
    communityCurrentUser.textContent = communityUser ? `Konnecté : ${communityUser.username}` : "";
  }
  if (!communityUser) {
    communityCreateForm.hidden = true;
    communityPlaylistEditorId = "";
    renderCommunityEditor();
  } else {
    closeAccountPageAuth();
  }
  renderAccountPlaylists();
  renderCommunityProfileForm();
  renderCommunityProfileStats();
  renderAccountRecentTracks();
  renderWrapped();
  renderWebDailyKafmusic();
  updateSocialComposerUi();
  updateActivityConsentModal();
  updateActivityConsentSettings();
  window.dispatchEvent(new CustomEvent("immigre:site-user", { detail: { user: communityUser } }));
}

function updateActivityConsentSettings() {
  if (!communityActivityToggle) return;
  if (!communityUser || communityUser.activityConsent === null || typeof communityUser.activityConsent === "undefined") {
    communityActivityToggle.textContent = "Choisir";
    return;
  }
  const socialAvatar = communityUser?.avatarUrl || communityDefaultCover;
  if (socialSidebarAccountAvatar) socialSidebarAccountAvatar.src = socialAvatar;
  if (socialComposerAvatar) socialComposerAvatar.src = socialAvatar;
  if (socialSidebarAccountName) socialSidebarAccountName.textContent = communityUser?.displayName || communityUser?.username || "Ton profil";
  if (socialSidebarAccountHandle) socialSidebarAccountHandle.textContent = communityUser ? `@${communityUser.username}` : "Se konnecter";
  communityActivityToggle.textContent = communityUser.activityConsent ? "Activité visible" : "Activité masquée";
  communityActivityToggle.classList.toggle("is-active", Boolean(communityUser.activityConsent));
}

function updateActivityConsentModal() {
  if (!activityConsentModal) return;
  if (document.documentElement.classList.contains("app-admin-mode")) {
    activityConsentModal.hidden = true;
    document.body.classList.remove("activity-consent-open");
    return;
  }
  const pending = Boolean(communityUser) && (communityUser.activityConsent === null || typeof communityUser.activityConsent === "undefined");
  activityConsentModal.hidden = !pending;
  document.body.classList.toggle("activity-consent-open", pending);
}

async function submitActivityConsent(consent) {
  if (!communityUser) return openAccountAuth("login");
  activityConsentAccept.disabled = true;
  activityConsentDecline.disabled = true;
  try {
    const data = await communityApi({ action: "set-activity-consent", consent });
    communityUser = data.user || { ...communityUser, activityConsent: consent };
    updateCommunityAccountUi();
  } catch (error) {
    window.alert(error.message);
  } finally {
    activityConsentAccept.disabled = false;
    activityConsentDecline.disabled = false;
  }
}

function showCommunityAuth(mode = "register") {
  communityAuthMode = mode;
  communityAuthPanel.hidden = false;
  communityAuthEyebrow.textContent = mode === "register" ? "Nouveau kompte" : "Kompte kommunauté";
  communityAuthTitle.textContent = mode === "register" ? "Krée un kompte" : "Se konnecter";
  communityAuthSubmit.textContent = mode === "register" ? "Krée le kompte" : "Se konnecter";
  communityAuthSwitch.textContent = mode === "register" ? "J’ai déjà un kompte" : "Krée un kompte";
  communityPasswordWarning.hidden = mode !== "register";
  communityAuthError.textContent = "";
  communityPassword.value = "";
  communityPassword.autocomplete = mode === "register" ? "new-password" : "current-password";
  communityUsername.focus();
}

function showAccountPageAuth(mode = "register") {
  accountGuestCard.hidden = true;
  accountPageAuthPanel.hidden = false;
  accountPageAuthEyebrow.textContent = mode === "register" ? "Nouveau kompte" : "Kompte kommunauté";
  accountPageAuthTitle.textContent = mode === "register" ? "Krée un kompte" : "Se konnecter";
  accountPageAuthSubmit.textContent = mode === "register" ? "Krée le kompte" : "Se konnecter";
  accountPagePasswordWarning.hidden = mode !== "register";
  accountPageAuthError.textContent = "";
  accountPagePassword.value = "";
  accountPagePassword.autocomplete = mode === "register" ? "new-password" : "current-password";
  accountPageAuthPanel.scrollIntoView({ behavior: "smooth", block: "center" });
  accountPageUsername.focus();
  accountPageAuthPanel.dataset.mode = mode;
}

function closeAccountPageAuth() {
  if (!accountPageAuthPanel || !accountGuestCard) {
    return;
  }
  accountPageAuthPanel.hidden = true;
  accountGuestCard.hidden = false;
  accountPageAuthError.textContent = "";
}

async function submitAccountPageAuth(event) {
  event.preventDefault();
  accountPageAuthSubmit.disabled = true;
  accountPageAuthError.textContent = "";
  try {
    await communityApi({
      action: accountPageAuthPanel.dataset.mode || "register",
      username: accountPageUsername.value.trim(),
      password: accountPagePassword.value,
    });
    accountPageUsername.value = "";
    accountPagePassword.value = "";
    closeAccountPageAuth();
    setPage("account");
    await loadCommunityData();
  } catch (error) {
    accountPageAuthError.textContent = error.message;
  } finally {
    accountPageAuthSubmit.disabled = false;
  }
}

function closeCommunityAuth() {
  communityAuthPanel.hidden = true;
  accountModalIntro.hidden = false;
  communityAuthError.textContent = "";
}

function openAccountAuth(mode = "login") {
  accountWelcomeModal.hidden = false;
  accountModalIntro.hidden = true;
  communityAuthPanel.hidden = false;
  showCommunityAuth(mode);
}

function closeAccountWelcomeModal() {
  accountWelcomeModal.hidden = true;
  communityAuthPanel.hidden = true;
  accountModalIntro.hidden = false;
  communityAuthError.textContent = "";
}

function maybeOpenAccountWelcome() {
  if (document.documentElement.classList.contains("app-admin-mode")) return;
  if (communityUser || accountWelcomeAttempted) {
    return;
  }
  accountWelcomeAttempted = true;
  window.setTimeout(() => {
    if (!communityUser) {
      accountWelcomeModal.hidden = false;
    }
  }, 550);
}

async function loadCommunityData() {
  try {
    const sessionRequest = !communitySessionLoadedOnce && window.ImmigreSessionOnce
      ? window.ImmigreSessionOnce()
      : communityApi(null, "?view=session").catch(() => null);
    communitySessionLoadedOnce = true;
    const [data, sessionData] = await Promise.all([
      communityApi(null, "?view=playlists"),
      sessionRequest,
    ]);
    communityUser = sessionData?.user || data.user || null;
    renderPrivateGameAccess();
    loadListeningHistory();
    // The listening history is only shown on the account and Wrapped pages: fetched there, not on every page.
    remoteListeningEventsPending = true;
    if (["account", "wrapped"].includes(document.body.dataset.page)) {
      remoteListeningEventsPending = false;
      void loadRemoteListeningEvents();
    }
    communityPlaylists = Array.isArray(data.playlists) ? data.playlists : [];
    updateCommunityAccountUi();
    renderCommunityPlaylists();
    renderCommunityEditor();
    if (document.body.dataset.page === "playlist") {
      renderPlaylistDetail();
    }
    void loadDailyVoteData();
    maybeOpenAccountWelcome();
  } catch (error) {
    renderPrivateGameAccess();
    communityPlaylistGrid.innerHTML = `<div class="community-empty-state">Les playlists de la kommunauté seront disponibles après la konfiguration de la base du site.</div>`;
    updateCommunityAccountUi();
    maybeOpenAccountWelcome();
  }
}

async function submitCommunityAuth(event) {
  event.preventDefault();
  communityAuthSubmit.disabled = true;
  communityAuthError.textContent = "";
  try {
    await communityApi({
      action: communityAuthMode,
      username: communityUsername.value.trim(),
      password: communityPassword.value,
    });
    communityUsername.value = "";
    communityPassword.value = "";
    closeAccountWelcomeModal();
    setPage("account");
    await loadCommunityData();
  } catch (error) {
    communityAuthError.textContent = error.message;
  } finally {
    communityAuthSubmit.disabled = false;
  }
}

async function createCommunityPlaylist(event) {
  event.preventDefault();
  if (!communityUser) {
    openAccountAuth("login");
    return;
  }

  const submitButton = communityCreateForm.querySelector("button[type='submit']");
  submitButton.disabled = true;
  try {
    const coverUrl = communityCreateCover?.files?.[0]
      ? communityCreateCover.dataset.coverValue || await resizeCommunityCover(communityCreateCover.files[0])
      : "";
    await communityApi({ action: "create-playlist", name: communityPlaylistName.value.trim(), coverUrl });
    communityPlaylistName.value = "";
    if (communityCreateCover) {
      communityCreateCover.value = "";
      communityCreateCover.dataset.coverValue = "";
    }
    if (communityCreateCoverPreview) {
      communityCreateCoverPreview.src = communityDefaultCover;
    }
    communityCreateForm.hidden = true;
    await loadCommunityData();
  } catch (error) {
    window.alert(error.message);
  } finally {
    submitButton.disabled = false;
  }
}

async function logoutCommunity() {
  await communityApi({ action: "logout" }).catch(() => {});
  communityUser = null;
  communityPlaylists = [];
  communityPlaylistPicker.hidden = true;
  updateCommunityAccountUi();
  await loadCommunityData();
}

async function submitCommunityPasswordChange(event) {
  event.preventDefault();
  if (!communityUser) return openAccountAuth("login");
  if (communityNewPassword.value !== communityConfirmPassword.value) {
    communityPasswordStatus.textContent = "Les deux nouveaux mots de passe ne correspondent pas.";
    return;
  }
  communityPasswordSubmit.disabled = true;
  communityPasswordStatus.textContent = "Modification en cours...";
  try {
    const data = await communityApi({
      action: "change-password",
      currentPassword: communityCurrentPassword.value,
      newPassword: communityNewPassword.value,
    });
    communityPasswordForm.reset();
    communityUser = data.user || communityUser;
    communityPasswordStatus.textContent = "Mot de passe modifié.";
  } catch (error) {
    communityPasswordStatus.textContent = error.message;
  } finally {
    communityPasswordSubmit.disabled = false;
  }
}

async function closeCommunityOtherSessions() {
  if (!communityUser) return openAccountAuth("login");
  try {
    await communityApi({ action: "close-other-sessions" });
    window.alert("Les autres sessions ont été fermées.");
  } catch (error) {
    window.alert(error.message);
  }
}

async function exportCommunityAccount() {
  if (!communityUser) return openAccountAuth("login");
  try {
    const data = await communityApi({ action: "export-account" });
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `immigre-production-${communityUser.username}-donnees.json`;
    link.click();
    URL.revokeObjectURL(url);
  } catch (error) {
    window.alert(error.message);
  }
}

async function deleteCommunityAccount() {
  if (!communityUser) return openAccountAuth("login");
  if (!window.confirm("Supprimer définitivement ton compte, tes posts et tes playlists ?")) return;
  const confirmation = window.prompt(`Tape ${communityUser.username} pour confirmer la suppression.`);
  if (confirmation !== communityUser.username) return;
  try {
    await communityApi({ action: "delete-account" });
    communityUser = null;
    communityPlaylists = [];
    updateCommunityAccountUi();
    await loadCommunityData();
    setPage("home");
  } catch (error) {
    window.alert(error.message);
  }
}

function queueCommunityPlaylist(playlist) {
  const playlistTracks = communityTrackTitles(playlist.trackIds);
  for (const track of playlistTracks) {
    if (!playbackQueue.includes(track.id) && track.id !== activeTrack?.id) {
      playbackQueue.push(track.id);
    }
  }
  savePlaybackQueue();
  if (globalMusicPlayer) {
    globalMusicPlayer.hidden = false;
  }
  renderPlaybackQueue();
  if (!activeTrack && playbackQueue.length) {
    playNextTrack();
  }
}

function openCommunityPlaylistPicker(track, anchor) {
  if (!communityUser) {
    openAccountAuth("login");
    return;
  }
  const ownPlaylists = communityPlaylists.filter((playlist) => playlist.ownerId === communityUser?.id);
  if (!ownPlaylists.length) {
    communityCreateForm.hidden = false;
    communityPlaylistName.focus();
    return;
  }

  communityPlaylistPickerTrackId = track.id;
  communityPlaylistPicker.innerHTML = `
    <strong>Ajouter à une playlist</strong>
    ${ownPlaylists.map((playlist) => `<button type="button" data-community-picker-playlist="${escapeHtml(playlist.id)}">${escapeHtml(playlist.name)}</button>`).join("")}
  `;
  const rect = anchor.getBoundingClientRect();
  communityPlaylistPicker.style.left = `${Math.min(window.innerWidth - 250, Math.max(12, rect.left - 150))}px`;
  communityPlaylistPicker.style.top = `${Math.min(window.innerHeight - 180, rect.bottom + 8)}px`;
  communityPlaylistPicker.hidden = false;
}

async function addTrackToCommunityPlaylist(playlistId) {
  const playlist = communityPlaylists.find((item) => item.id === playlistId);
  if (!playlist || !communityPlaylistPickerTrackId || playlist.trackIds.includes(communityPlaylistPickerTrackId)) {
    communityPlaylistPicker.hidden = true;
    return;
  }

  try {
    await communityApi({
      action: "update-playlist",
      playlistId,
      name: playlist.name,
      trackIds: [...playlist.trackIds, communityPlaylistPickerTrackId],
    });
    await loadCommunityData();
  } catch (error) {
    window.alert(error.message);
  } finally {
    communityPlaylistPicker.hidden = true;
  }
}

async function saveCommunityPlaylist(playlistId) {
  const playlist = communityPlaylists.find((item) => item.id === playlistId);
  if (!playlist || !communityPlaylistEditor) {
    return;
  }

  const name = communityPlaylistEditor.querySelector("[data-community-editor-name]")?.value.trim() || playlist.name;
  const coverInput = communityPlaylistEditor.querySelector("[data-community-editor-cover]");
  let coverUrl = playlist.coverUrl || "";
  if (communityPlaylistEditor.dataset.coverCleared === "true") {
    coverUrl = "";
  } else if (coverInput?.files?.[0]) {
    coverUrl = communityPlaylistEditor.dataset.pendingCover || await resizeCommunityCover(coverInput.files[0]);
  }
  await communityApi({
    action: "update-playlist",
    playlistId,
    name,
    coverUrl,
    trackIds: playlist.trackIds,
  });
  await loadCommunityData();
}

async function submitCommunityComment(form) {
  if (!communityUser) {
    setPage("account");
    return;
  }
  const button = form.querySelector("button[type='submit']");
  const body = form.elements.body.value.trim();
  button.disabled = true;
  try {
    await communityApi({ action: "add-comment", playlistId: form.dataset.communityCommentForm, body });
    form.elements.body.value = "";
    await loadCommunityData();
  } catch (error) {
    window.alert(error.message);
  } finally {
    button.disabled = false;
  }
}

async function deleteCommunityComment(commentId, playlistId) {
  try {
    await communityApi({ action: "delete-comment", commentId, playlistId });
    await loadCommunityData();
  } catch (error) {
    window.alert(error.message);
  }
}

async function toggleCommunityReaction(playlistId, type, button) {
  if (!communityUser) {
    openAccountAuth("login");
    return;
  }
  button.disabled = true;
  try {
    await communityApi({ action: type === "like" ? "toggle-like" : "toggle-favorite", playlistId });
    await loadCommunityData();
  } catch (error) {
    window.alert(error.message);
  } finally {
    button.disabled = false;
  }
}

async function shareCommunityPlaylist(playlistId) {
  const url = `${window.location.origin}/playlist/${encodeURIComponent(playlistId)}`;
  const status = document.querySelector("#communityShareStatus");
  try {
    await navigator.clipboard.writeText(url);
    if (status) {
      status.textContent = "Lien copié.";
    }
  } catch {
    window.prompt("Copie ce lien", url);
  }
}

async function saveCommunityProfile(event) {
  event.preventDefault();
  if (!communityUser) {
    return;
  }
  const submitButton = communityProfileForm.querySelector("button[type='submit']");
  submitButton.disabled = true;
  communityProfileError.textContent = "";
  try {
    const avatarUrl = communityProfileAvatar?.files?.[0]
      ? communityProfileAvatar.dataset.coverValue || await resizeCommunityCover(communityProfileAvatar.files[0])
      : communityUser.avatarUrl || "";
    const data = await communityApi({
      action: "update-profile",
      displayName: communityProfileDisplayName.value.trim(),
      bio: communityProfileBio.value.trim(),
      avatarUrl,
    });
    communityUser = data.user;
    renderCommunityProfileForm();
    communityProfileForm.hidden = true;
    document.querySelector("[data-community-edit-profile]")?.replaceChildren(document.createTextNode("Modifier le profil"));
    communityProfileAvatar.value = "";
    communityProfileAvatar.dataset.coverValue = "";
    await loadCommunityData();
  } catch (error) {
    communityProfileError.textContent = error.message;
  } finally {
    submitButton.disabled = false;
  }
}

async function deleteCommunityPlaylist(playlistId) {
  await communityApi({ action: "delete-playlist", playlistId });
  communityPlaylistEditorId = "";
  await loadCommunityData();
}

function playCatalogTrack(track, options = {}) {
  if (!track) {
    return;
  }

  const button = findTrackButton(track.id) || { dataset: { playTrack: track.id } };
  playTrackFromButton(button, options);
}

function playAdjacentTrack(direction, { restart = true, automatic = false } = {}) {
  if (!activeTrack || !tracks.length) {
    return;
  }

  if (globalPlayerShuffleEnabled) {
    // Précédent / Suivant parcourent d'abord l'historique aléatoire déjà écouté.
    const historyTrack = moveGlobalShuffleHistory(direction);
    if (historyTrack) {
      playCatalogTrack(historyTrack, { restart: true, automatic });
    } else if (direction > 0) {
      playRandomCatalogTrack({ automatic });
    } else {
      playCatalogTrack(activeTrack, { restart: true, automatic });
    }
    return;
  }

  const currentIndex = tracks.findIndex((track) => track.id === activeTrack.id);
  if (currentIndex < 0) {
    return;
  }

  const nextIndex = (currentIndex + direction + tracks.length) % tracks.length;
  playCatalogTrack(tracks[nextIndex], { restart, automatic });
}

function playRandomCatalogTrack(options = {}) {
  if (!tracks.length) {
    return;
  }

  const result = window.ImmigreShuffleCycle?.takeNext(globalPlayerShuffleCycle, tracks.map((track) => track.id), activeTrack?.id || "");
  globalPlayerShuffleCycle = result?.state || null;
  persistShuffleCycle(globalShuffleCycleStorageKey, globalPlayerShuffleCycle);
  const fallbackTracks = tracks.filter((track) => track.id !== activeTrack?.id);
  const nextTrack = tracks.find((track) => track.id === result?.id) || fallbackTracks[Math.floor(Math.random() * fallbackTracks.length)] || tracks[0];
  playCatalogTrack(nextTrack, { restart: true, ...options });
}

function readShuffleCycle(storageKey) {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) || "null");
    return value && typeof value === "object" ? value : null;
  } catch {
    return null;
  }
}

function persistShuffleCycle(storageKey, cycle) {
  try {
    if (cycle) localStorage.setItem(storageKey, JSON.stringify(cycle));
    else localStorage.removeItem(storageKey);
  } catch {}
}

function resetGlobalShuffleCycle() {
  globalPlayerShuffleCycle = window.ImmigreShuffleCycle?.create(tracks.map((track) => track.id), activeTrack?.id || "") || null;
  persistShuffleCycle(globalShuffleCycleStorageKey, globalPlayerShuffleCycle);
}

function recordGlobalShuffleHistory(track) {
  if (!track?.id || !window.ImmigreShuffleCycle) return;
  globalPlayerShuffleHistory = window.ImmigreShuffleCycle.pushHistory(globalPlayerShuffleHistory, track.id, globalShuffleHistoryMaxEntries);
  persistShuffleCycle(globalShuffleHistoryStorageKey, globalPlayerShuffleHistory);
}

function moveGlobalShuffleHistory(offset) {
  if (!window.ImmigreShuffleCycle || !globalPlayerShuffleHistory) return null;
  const history = window.ImmigreShuffleCycle.hydrateHistory(globalPlayerShuffleHistory, tracks.map((track) => track.id), globalShuffleHistoryMaxEntries);
  if (activeTrack?.id && history.ids[history.index] !== activeTrack.id) {
    // Le titre en cours n'est pas à sa place dans l'historique (catalogue rechargé) : on repart de lui.
    const currentIndex = history.ids.lastIndexOf(activeTrack.id);
    if (currentIndex < 0) return null;
    history.index = currentIndex;
  }
  const result = window.ImmigreShuffleCycle.moveHistory(history, offset);
  const track = result.moved ? tracks.find((item) => item.id === result.id) : null;
  if (!track) return null;
  globalPlayerShuffleHistory = result.state;
  persistShuffleCycle(globalShuffleHistoryStorageKey, globalPlayerShuffleHistory);
  return track;
}

function resetGlobalShuffleHistory() {
  globalPlayerShuffleHistory = window.ImmigreShuffleCycle?.pushHistory(null, activeTrack?.id || "", globalShuffleHistoryMaxEntries) || null;
  persistShuffleCycle(globalShuffleHistoryStorageKey, globalPlayerShuffleHistory);
}

function markGlobalShuffleTrack(track) {
  if (!track?.id || !window.ImmigreShuffleCycle) return;
  globalPlayerShuffleCycle = window.ImmigreShuffleCycle.markPlayed(globalPlayerShuffleCycle, tracks.map((item) => item.id), track.id);
  persistShuffleCycle(globalShuffleCycleStorageKey, globalPlayerShuffleCycle);
}

function takeRandomCardTrack() {
  if (!tracks.length || !window.ImmigreShuffleCycle) return tracks[0] || null;
  const result = window.ImmigreShuffleCycle.takeNext(randomCardShuffleCycle, tracks.map((track) => track.id), tracks[currentRandomIndex]?.id || "");
  randomCardShuffleCycle = result.state;
  persistShuffleCycle(randomCardCycleStorageKey, randomCardShuffleCycle);
  return tracks.find((track) => track.id === result.id) || tracks[0];
}

function stopAllMusic() {
  if (globalPlayerWidget && globalPlayerWidgetReady) {
    globalPlayerWidget.pause();
  }
  if (window.SC?.Widget) {
    document.querySelectorAll(".mini-player[src], .album-player[src], .soundcloud-panel iframe[src]").forEach((iframe) => {
      window.SC.Widget(iframe).pause();
    });
  }

  document.querySelectorAll(".art-button.is-playing").forEach((button) => {
    button.classList.remove("is-playing");
    button.querySelector(".play-badge")?.replaceChildren(document.createTextNode("Lire"));
  });
  activePlayer = null;
  activeButton = null;
  hideGlobalPlayer();
}

window.addEventListener("immigre:voice-play", () => { stopAllMusic(); stopRadio(); });

function stopRadio() {
  if (window.SC?.Widget && radioRandomPlayer?.getAttribute("src")) {
    window.SC.Widget(radioRandomPlayer).pause();
  }

  stopRadioEndWatcher();
  stopQueueSoundCloudEndWatcher();
  if (radioRandomPlayer?.getAttribute("src") && radioRandomPlayer.getAttribute("src") !== "about:blank") {
    radioRandomPlayer.src = "about:blank";
  }
  queueYouTubePlayer?.destroy?.();
  queueYouTubePlayer = null;
  radioIsPlaying = false;
  currentRadioTrack = null;
  radioPlaylist = [];
  radioPlaylistIndex = -1;
  radioHistory = [];
  updateRadioPlayButton();
  renderRadioNow();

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
    if (radioQueuePageActive() && document.visibilityState === "visible") {
      loadRadioQueue();
    }
  }, 8000);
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
    renderRadioContext();
    return;
  }

  radioNow.innerHTML = `
    <img src="${escapeHtml(currentRadioTrack.artwork)}" alt="" />
    <div>
      <span>${escapeHtml(currentRadioTrack.account)}</span>
      <strong>${escapeHtml(currentRadioTrack.title)}</strong>
    </div>
  `;
  renderRadioContext();
}

function renderRadioContext() {
  if (radioStatus) {
    radioStatus.textContent = !currentRadioTrack ? "Prête à jouer" : radioIsPlaying ? "En lecture" : "En pause";
  }
  if (radioTrackPosition) {
    radioTrackPosition.textContent = radioPlaylist.length && radioPlaylistIndex >= 0
      ? `${radioPlaylistIndex + 1} / ${radioPlaylist.length}`
      : "";
  }
  if (radioNextTrack) {
    const nextIndex = radioPlaylist.length ? (radioPlaylistIndex + 1) % radioPlaylist.length : -1;
    const nextTrack = nextIndex >= 0 ? getRadioTrackAt(nextIndex) : null;
    radioNextTrack.innerHTML = nextTrack
      ? `<span>À suivre</span><strong>${escapeHtml(nextTrack.title)}</strong><small>${escapeHtml(nextTrack.account)}</small>`
      : `<span>À suivre</span><strong>La radio choisira le prochain titre.</strong>`;
  }
  if (radioHistoryList) {
    radioHistoryList.innerHTML = radioHistory.length
      ? radioHistory.slice(0, 4).map((track) => `<li><img src="${escapeHtml(track.artwork)}" alt="" /><span>${escapeHtml(track.title)}</span></li>`).join("")
      : `<li class="radio-history-empty">Aucun passage récent.</li>`;
  }
}

function shuffleRadioPlaylist() {
  radioPlaylist = (window.ImmigreShuffleCycle?.shuffled(tracks.map((track) => track.id)) || [...tracks].sort(() => Math.random() - 0.5).map((track) => track.id));
  radioPlaylistIndex = -1;
}

function getRadioTrackAt(index) {
  return tracks.find((track) => track.id === radioPlaylist[index]);
}

function playRadioTrack(track) {
  if (currentRadioTrack && currentRadioTrack.id !== track.id) {
    radioHistory = [currentRadioTrack, ...radioHistory.filter((item) => item.id !== currentRadioTrack.id)].slice(0, 4);
  }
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
  renderRadioContext();
}

function toggleRadioPlayback() {
  if (!currentRadioTrack || !radioRandomPlayer?.getAttribute("src")) {
    startRadioShuffle();
    return;
  }

  withSoundCloudWidget(() => {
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
  if (!radioRandomPlayer?.getAttribute("src")) {
    return;
  }

  withSoundCloudWidget(() => {
    const widget = window.SC.Widget(radioRandomPlayer);
    const advanceRadio = () => {
      if (radioAdvanceLocked) {
        return;
      }

      radioAdvanceLocked = true;
      recordTrackListen(currentRadioTrack);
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
    const startPlaybackAndWatcher = () => {
      widget.setVolume(soundCloudVolume);
      window.setTimeout(() => {
        widget.setVolume(soundCloudVolume);
        widget.play();
        startRadioEndWatcher(widget, advanceRadio);
      }, 250);
    };

    widget.bind(window.SC.Widget.Events.READY, startPlaybackAndWatcher);
    window.setTimeout(startPlaybackAndWatcher, 450);
  });
}

function stopQueueSoundCloudEndWatcher() {
  if (queueSoundCloudEndTimer) {
    window.clearInterval(queueSoundCloudEndTimer);
    queueSoundCloudEndTimer = null;
  }
}

function startQueueSoundCloudEndWatcher(widget, advanceQueue) {
  stopQueueSoundCloudEndWatcher();
  queueSoundCloudEndTimer = window.setInterval(() => {
    widget.getDuration((duration) => {
      if (!duration) {
        return;
      }

      widget.getPosition((position) => {
        if (duration - position <= 900) {
          advanceQueue();
        }
      });
    });
  }, 1000);
}

function startQueueSoundCloudPlayback(widget, advanceQueue) {
  widget.setVolume(soundCloudVolume);
  widget.play();
  startQueueSoundCloudEndWatcher(widget, advanceQueue);
  window.setTimeout(() => {
    widget.setVolume(soundCloudVolume);
    widget.play();
    startQueueSoundCloudEndWatcher(widget, advanceQueue);
  }, 650);
  window.setTimeout(() => {
    widget.setVolume(soundCloudVolume);
    widget.play();
    startQueueSoundCloudEndWatcher(widget, advanceQueue);
  }, 1500);
}

function bindQueueSoundCloudAutoNext(soundCloudPlayer) {
  if (!soundCloudPlayer) {
    return;
  }

  withSoundCloudWidget(() => {
    const widget = window.SC.Widget(soundCloudPlayer);
    let queueAdvanceLocked = false;
    const advanceQueue = () => {
      if (queueAdvanceLocked) {
        return;
      }
      queueAdvanceLocked = true;
      stopQueueSoundCloudEndWatcher();
      skipRadioRequest();
    };

    widget.unbind(window.SC.Widget.Events.FINISH);
    widget.bind(window.SC.Widget.Events.FINISH, advanceQueue);
    widget.bind(window.SC.Widget.Events.READY, () => {
      startQueueSoundCloudPlayback(widget, advanceQueue);
    });
    window.setTimeout(() => startQueueSoundCloudPlayback(widget, advanceQueue), 450);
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
  bindQueueSoundCloudAutoNext(soundCloudPlayer);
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
    stopQueueSoundCloudEndWatcher();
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
  const title = escapeHtml(track.title);
  const account = escapeHtml(track.account);
  const tag = escapeHtml(track.tag);
  const artwork = escapeHtml(track.artwork);
  const queued = playbackQueue.includes(track.id);

  return `
    <article class="track-card ${mode === "small" ? "small-card" : ""}" data-tag="${tag}">
      <button class="art-button" type="button" data-play-track="${escapeHtml(track.id)}" aria-label="Lire ${title}">
        <img class="track-art" src="${artwork}" alt="Pochette ${title}" loading="lazy" decoding="async" />
        <span class="play-badge">Lire</span>
      </button>
      <div class="track-body">
        <div class="track-meta">
          <span>${tag}</span>
          <span>${track.plays.toLocaleString("fr-FR")} écoutes</span>
        </div>
        <h3>${title}</h3>
        <small>${account} / ${formatDate(track.date)}</small>
        <div class="track-card-actions">
          <button class="queue-add-button ${queued ? "is-added" : ""}" type="button" data-queue-add="${escapeHtml(track.id)}" aria-label="${queued ? "Déjà dans" : "Ajouter à"} la file d'écoute : ${title}" title="${queued ? "Déjà dans la file d'écoute" : "Ajouter à la file d'écoute"}">${queued ? "✓" : "+"}</button>
          <button class="playlist-add-button" type="button" data-community-playlist-add="${escapeHtml(track.id)}" aria-label="Ajouter ${title} à une playlist" title="Ajouter à une playlist">▣</button>
        </div>
      </div>
    </article>
  `;
}

function albumTemplate(album) {
  const albumTracks = Array.isArray(album.tracks) ? album.tracks : [];
  const firstTrack = albumTracks[0];
  const list = albumTracks.map((track, index) => `
    <li><button class="album-track-play" type="button" data-play-track="${escapeHtml(track.id)}" aria-label="Lire ${escapeHtml(track.title)}">
      <span class="album-track-index">${index + 1}</span><span class="album-track-title">${escapeHtml(track.title)}</span><span class="album-track-play-icon" aria-hidden="true">▶</span>
    </button></li>`).join("");

  return `
    <article class="album-card ${album.accent}">
      ${firstTrack ? `<button class="album-cover-link" type="button" data-play-track="${escapeHtml(firstTrack.id)}" aria-label="Lire ${escapeHtml(album.title)} avec le lecteur du site">
        <img src="${escapeHtml(album.artwork)}" alt="Pochette ${escapeHtml(album.title)}" loading="lazy" decoding="async" /><span>▶ Écouter l’album</span>
      </button>` : `<div class="album-cover-link"><img src="${escapeHtml(album.artwork)}" alt="Pochette ${escapeHtml(album.title)}" loading="lazy" decoding="async" /></div>`}
      <div class="album-body">
        <p class="eyebrow">${escapeHtml(album.year)}</p>
        <h3>${escapeHtml(album.title)}</h3>
        <p>${escapeHtml(album.description)}</p>
        <ol>${list}</ol>
        <p class="album-count">${albumTracks.length} titres</p>
      </div>
    </article>
  `;
}

function getTrackSourceUrl(track) {
  if (track?.srcUrl) {
    return track.srcUrl;
  }

  try {
    return new URL(track.src).searchParams.get("url") || "";
  } catch {
    return "";
  }
}

function globalPlayerIframeSource(track, autoPlay = true) {
  try {
    const source = new URL(track.src);
    source.searchParams.set("auto_play", String(autoPlay));
    source.searchParams.set("volume", String(soundCloudVolume));
    return source.toString();
  } catch {
    return autoPlay ? track.src.replace("auto_play=false", "auto_play=true") : track.src.replace("auto_play=true", "auto_play=false");
  }
}

function updateTrackButtonState(button, isPlaying) {
  // Tracks chained from the player may have no card on screen (another catalogue page, another tab):
  // they get a stand-in { dataset } object, which must not break the player state.
  if (!button?.classList) {
    return;
  }
  button.classList.toggle("is-playing", isPlaying);
  button.querySelector(".play-badge")?.replaceChildren(document.createTextNode(isPlaying ? "Pause" : "Lire"));
}

function resetTrackButtonStates(except = null) {
  document.querySelectorAll(".art-button.is-playing").forEach((button) => {
    if (button !== except) {
      updateTrackButtonState(button, false);
    }
  });
}

function queueGlobalTrackRequest(track, playButton) {
  clearGlobalPlayerLoadTimer();
  clearGlobalPlayerStartTimer();
  window.clearTimeout(globalPlayerAdvanceTimer);
  globalPlayerLoadToken += 1;
  const previousWidget = activeTrackWidget;
  unbindActiveTrackWidget();
  previousWidget?.pause?.();
  globalPlayerAdvanceRequestId = null;
  pendingGlobalTrackRequest = {
    track,
    playButton,
    requestId: ++globalPlayerRequestId,
    widgetResetAttempted: false,
  };
  globalPlayerActiveRequest = pendingGlobalTrackRequest;
  globalPlayerStartedRequestId = null;
  globalPlayerStartAttempts = 0;
  globalPlayerPlaybackIntent = true;
  return pendingGlobalTrackRequest;
}

function clearGlobalPlayerLoadTimer() {
  if (globalPlayerLoadTimer) {
    window.clearTimeout(globalPlayerLoadTimer);
    globalPlayerLoadTimer = null;
  }
}

function clearGlobalPlayerStartTimer() {
  if (globalPlayerStartTimer) {
    window.clearTimeout(globalPlayerStartTimer);
    globalPlayerStartTimer = null;
  }
}

function isCurrentGlobalPlayerRequest(widget, requestId) {
  return Boolean(
    widget
    && requestId === globalPlayerRequestId
    && globalPlayerActiveRequest?.requestId === requestId
    && activeTrackWidget === widget
  );
}

function confirmGlobalPlayerPlayback(widget, requestId) {
  if (!isCurrentGlobalPlayerRequest(widget, requestId) || !globalPlayerPlaybackIntent) return;
  clearGlobalPlayerStartTimer();
  if (globalPlayerStartedRequestId === requestId && globalPlayerIsPlaying) return;
  globalPlayerStartedRequestId = requestId;
  globalPlayerStartAttempts = 0;
  updateTrackButtonState(activeButton, true);
  setGlobalPlayerPlaying(true);
  if (activeTrack) void startVerifiedListenSession("site-global-player", activeTrack);
}

function requestGlobalPlayerPlayback(widget, request = globalPlayerActiveRequest) {
  if (!request || !isCurrentGlobalPlayerRequest(widget, request.requestId) || !globalPlayerPlaybackIntent) return;
  clearGlobalPlayerStartTimer();
  widget.play();
  globalPlayerStartTimer = window.setTimeout(() => {
    if (!isCurrentGlobalPlayerRequest(widget, request.requestId) || !globalPlayerPlaybackIntent || globalPlayerStartedRequestId === request.requestId) return;
    let checked = false;
    const finishCheck = (position = 0) => {
      if (checked) return;
      checked = true;
      if (!isCurrentGlobalPlayerRequest(widget, request.requestId) || !globalPlayerPlaybackIntent || globalPlayerStartedRequestId === request.requestId) return;
      if (Number(position || 0) > 0) {
        confirmGlobalPlayerPlayback(widget, request.requestId);
        return;
      }
      const audio = widget.nativeAudio ? document.querySelector("#globalPlayerAudio") : null;
      // A native stream that is still loading (slow network, throttled background tab) is not a failure:
      // wait for it instead of restarting it or switching player. Real errors arrive through onError.
      if (audio && !audio.error && audio.networkState !== HTMLMediaElement.NETWORK_NO_SOURCE && globalPlayerStartAttempts < 5) {
        globalPlayerStartAttempts += 1;
        reportGlobalPlayerStall("slow-start", widget, globalPlayerStartAttempts);
        requestGlobalPlayerPlayback(widget, request);
        return;
      }
      if (globalPlayerStartAttempts < 1) {
        globalPlayerStartAttempts += 1;
        widget.seekTo(0);
        requestGlobalPlayerPlayback(widget, request);
        return;
      }
      if (!request.widgetResetAttempted) {
        request.widgetResetAttempted = true;
        globalPlayerStartAttempts = 0;
        resetGlobalPlayerWidgetForFallback(request);
        return;
      }
      reportGlobalPlayerStall("gave-up", widget, globalPlayerStartAttempts);
      globalPlayerPlaybackIntent = false;
      updateTrackButtonState(activeButton, false);
      setGlobalPlayerPlaying(false);
    };
    const callbackTimer = window.setTimeout(() => finishCheck(0), 500);
    widget.getPosition((position) => {
      window.clearTimeout(callbackTimer);
      finishCheck(position);
    });
  }, 4000);
}

// Anonymous diagnostics (only with the visitor's consent, see app-runtime.js) to understand
// stalls that only happen on some machines.
function reportGlobalPlayerStall(reason, widget, attempt = 0) {
  const audio = widget?.nativeAudio ? document.querySelector("#globalPlayerAudio") : null;
  window.ImmigreRuntime?.diagnostic?.("player-stall", reason, {
    hidden: document.visibilityState === "hidden",
    native: Boolean(widget?.nativeAudio),
    attempt,
    readyState: audio?.readyState ?? -1,
    networkState: audio?.networkState ?? -1,
    format: String(activeTrack?.streamFormat || ""),
  });
}

// When the visitor comes back to the tab, finish what background throttling may have stopped:
// a track that ended without chaining, or a requested track that never started.
function resumeGlobalPlayerAfterBackground() {
  if (document.visibilityState !== "visible" || !activeTrack || !activeTrackWidget?.nativeAudio) return;
  const audio = document.querySelector("#globalPlayerAudio");
  if (!audio) return;
  const requestId = globalPlayerRequestId;
  if (audio.ended && globalPlayerAdvanceRequestId !== requestId && !globalPlayerRepeatEnabled) {
    reportGlobalPlayerStall("ended-without-chaining", activeTrackWidget);
    globalPlayerAdvanceRequestId = requestId;
    playNextTrack({ automatic: true });
    return;
  }
  if (globalPlayerPlaybackIntent && audio.paused && !audio.ended && globalPlayerActiveRequest?.requestId === requestId) {
    requestGlobalPlayerPlayback(activeTrackWidget, globalPlayerActiveRequest);
  }
}

document.addEventListener("visibilitychange", resumeGlobalPlayerAfterBackground);

function syncGlobalPlayerTiming(widget, requestId, attempt = 0) {
  if (requestId !== globalPlayerRequestId || !widget) {
    return;
  }

  widget.getDuration((duration) => {
    const durationSeconds = soundCloudTimeToSeconds(duration);
    if (durationSeconds > 0) {
      widget.getPosition((position) => {
        if (requestId === globalPlayerRequestId) {
          updateGlobalPlayerProgress(soundCloudTimeToSeconds(position), durationSeconds);
        }
      });
      return;
    }

    if (attempt < 12) {
      window.setTimeout(() => syncGlobalPlayerTiming(widget, requestId, attempt + 1), 250);
    }
  });
}

function resetGlobalPlayerWidgetForFallback(request) {
  if (request.requestId !== globalPlayerRequestId || !globalPlayerIframe) {
    return;
  }

  clearGlobalPlayerLoadTimer();
  clearGlobalPlayerStartTimer();
  clearGlobalPlayerVolumeTimers();
  const previousWidget = globalPlayerWidget;
  unbindActiveTrackWidget();
  previousWidget?.pause?.();
  previousWidget?.destroy?.();
  request.widgetResetAttempted = true;
  globalPlayerLoadToken += 1;
  globalPlayerWidget = null;
  globalPlayerWidgetReady = false;
  globalPlayerReadyHandler = null;
  globalPlayerFallbackPlayback = true;
  pendingGlobalTrackRequest = null;
  globalPlayerIframe.src = globalPlayerIframeSource(request.track);
  updateTrackButtonState(request.playButton, false);
  setGlobalPlayerPlaying(false);

  withSoundCloudWidget(() => {
    const widget = ensureGlobalPlayerWidget(request.track);
    if (widget && globalPlayerWidgetReady) {
      bindGlobalTrackWidget(widget, request.requestId);
      enforceGlobalPlayerVolume(widget, request.requestId);
      syncGlobalPlayerTiming(widget, request.requestId);
      requestGlobalPlayerPlayback(widget, request);
    }
  });
}

const socialAppAnnouncement = document.querySelector("#socialAppAnnouncement");
const SOCIAL_APP_ANNOUNCEMENT_KEY = "immigre-app-merged-announcement-v1";

function closeSocialAppAnnouncement() {
  if (!socialAppAnnouncement) {
    return;
  }
  socialAppAnnouncement.hidden = true;
  localStorage.setItem(SOCIAL_APP_ANNOUNCEMENT_KEY, "1");
}

function maybeOpenSocialAppAnnouncement() {
  if (document.documentElement.classList.contains("app-admin-mode")) return;
  if (!socialAppAnnouncement || localStorage.getItem(SOCIAL_APP_ANNOUNCEMENT_KEY) === "1") {
    return;
  }
  const tryOpenAnnouncement = () => {
    if (localStorage.getItem(SOCIAL_APP_ANNOUNCEMENT_KEY) === "1") {
      return;
    }
    if (!accountWelcomeModal?.hidden || !dailyVoteModal?.hidden) {
      window.setTimeout(tryOpenAnnouncement, 900);
      return;
    }
    socialAppAnnouncement.hidden = false;
  };
  window.setTimeout(tryOpenAnnouncement, 1800);
}

function loadGlobalTrackRequest(request) {
  if (!globalPlayerWidget || !globalPlayerWidgetReady || pendingGlobalTrackRequest?.requestId !== request.requestId) {
    return;
  }

  pendingGlobalTrackRequest = null;
  globalPlayerFallbackPlayback = false;
  const sourceUrl = getTrackSourceUrl(request.track);
  if (!sourceUrl) {
    setGlobalPlayerPlaying(false);
    return;
  }

  const widget = globalPlayerWidget;
  const loadToken = ++globalPlayerLoadToken;
  let loadCompleted = false;
  clearGlobalPlayerLoadTimer();
  clearGlobalPlayerVolumeTimers();
  bindGlobalTrackWidget(widget, request.requestId);
  enforceGlobalPlayerVolume(widget, request.requestId);
  widget.load(widget.nativeAudio ? request.track.streamUrl : sourceUrl, {
    auto_play: widget.nativeAudio || isIOSDevice,
    streamFormat: request.track.streamFormat,
    durationMs: request.track.durationMs,
    hide_related: true,
    show_comments: false,
    show_user: true,
    show_reposts: false,
    show_teaser: false,
    visual: false,
  }, () => {
    if (loadCompleted || loadToken !== globalPlayerLoadToken || request.requestId !== globalPlayerRequestId) {
      return;
    }

    loadCompleted = true;
    clearGlobalPlayerLoadTimer();
    enforceGlobalPlayerVolume(widget, request.requestId);
    syncGlobalPlayerTiming(widget, request.requestId);
    activePlayer = globalPlayerIframe;
    activeButton = request.playButton;
    resetTrackButtonStates(request.playButton);
    // auto_play is enabled on the iframe and load() is now followed by a
    // direct play call. Waiting for isPaused here breaks the first tap on iOS.
    widget.seekTo(0);
    requestGlobalPlayerPlayback(widget, request);
  });

  globalPlayerLoadTimer = window.setTimeout(() => {
    if (!loadCompleted && loadToken === globalPlayerLoadToken) {
      request.widgetResetAttempted = true;
      resetGlobalPlayerWidgetForFallback(request);
    }
  }, 12000);
}

function ensureGlobalPlayerWidget(track) {
  const direct = Boolean(track.streamUrl && window.ImmigreAudio && !globalPlayerActiveRequest?.widgetResetAttempted);
  if (globalPlayerWidget && Boolean(globalPlayerWidget.nativeAudio) !== direct) {
    unbindActiveTrackWidget();
    globalPlayerWidget.pause(); globalPlayerWidget.destroy?.();
    globalPlayerWidget = null; globalPlayerWidgetReady = false;
  }
  if (direct) {
    if (!globalPlayerWidget) {
      globalPlayerIframe.removeAttribute("src");
      const audio = document.querySelector("#globalPlayerAudio");
      globalPlayerWidget = window.ImmigreAudio.createWidget(audio, () => {
        if (globalPlayerWidget?.nativeAudio && globalPlayerActiveRequest) resetGlobalPlayerWidgetForFallback(globalPlayerActiveRequest);
      });
    }
    globalPlayerWidgetReady = true;
    return globalPlayerWidget;
  }
  if (!globalPlayerIframe || !window.SC?.Widget) {
    return null;
  }

  if (!globalPlayerIframe.getAttribute("src")) {
    globalPlayerIframe.src = globalPlayerIframeSource(track);
  }

  if (globalPlayerWidget) {
    return globalPlayerWidget;
  }

  globalPlayerWidget = window.SC.Widget(globalPlayerIframe);
  globalPlayerWidgetReady = false;
  const readyEvent = window.SC.Widget.Events?.READY;
  if (readyEvent) {
    const readyWidget = globalPlayerWidget;
    globalPlayerReadyHandler = () => {
      if (globalPlayerWidget !== readyWidget) return;
      globalPlayerWidgetReady = true;
      globalPlayerWidget.unbind?.(readyEvent, globalPlayerReadyHandler);
      if (pendingGlobalTrackRequest) {
        loadGlobalTrackRequest(pendingGlobalTrackRequest);
      } else {
        const request = globalPlayerActiveRequest;
        bindGlobalTrackWidget(globalPlayerWidget, request?.requestId || globalPlayerRequestId);
        enforceGlobalPlayerVolume(globalPlayerWidget);
        if (activeTrack) {
          syncGlobalPlayerTiming(globalPlayerWidget, globalPlayerRequestId);
          if (globalPlayerFallbackPlayback && request) {
            globalPlayerFallbackPlayback = false;
            requestGlobalPlayerPlayback(globalPlayerWidget, request);
          }
        }
      }
    };
    globalPlayerWidget.bind(readyEvent, globalPlayerReadyHandler);
  }
  return globalPlayerWidget;
}

function playTrackFromButton(playButton, { restart = false, automatic = false } = {}) {
  const track = tracks.find((item) => item.id === playButton?.dataset.playTrack);
  if (!track) {
    return;
  }

  // A touch can produce both pointerdown and click. While a new SoundCloud
  // request is still loading, the second event must not toggle it back off.
  if (!restart && pendingGlobalTrackRequest?.track.id === track.id && activePlayer === globalPlayerIframe) {
    return;
  }

  if (!restart && activeTrack?.id === track.id && activePlayer === globalPlayerIframe) {
    toggleActiveTrackPlayback();
    return;
  }

  showGlobalPlayer(track);
  const request = queueGlobalTrackRequest(track, playButton);
  activePlayer = globalPlayerIframe;
  activeButton = playButton;
  resetTrackButtonStates(playButton);
  setGlobalPlayerPlaying(false);

  if (track.streamUrl && window.ImmigreAudio) {
    ensureGlobalPlayerWidget(track);
    loadGlobalTrackRequest(request);
    return;
  }
  if (!globalPlayerWidgetReady && globalPlayerIframe) {
    // Keep autoplay on the first iframe navigation so the initial touch can
    // authorize playback on iOS and Android browsers.
    globalPlayerIframe.src = globalPlayerIframeSource(track, true);
  }

  withSoundCloudWidget(() => {
    const widget = ensureGlobalPlayerWidget(track);
    if (widget && globalPlayerWidgetReady) {
      if (automatic) window.setTimeout(() => loadGlobalTrackRequest(request), 80);
      else loadGlobalTrackRequest(request);
    }
  });
}

function toggleActiveTrackPlayback() {
  if (!activePlayer) {
    return;
  }

  const toggle = () => {
    const widget = globalPlayerWidget || window.SC.Widget(activePlayer);
    if (globalPlayerPlaybackIntent) {
      globalPlayerPlaybackIntent = false;
      globalPlayerUserPausedAt = Date.now();
      clearGlobalPlayerStartTimer();
      widget.pause();
      updateTrackButtonState(activeButton, false);
      setGlobalPlayerPlaying(false);
    } else {
      globalPlayerPlaybackIntent = true;
      if (!globalPlayerWidgetReady && activeTrack && globalPlayerIframe) {
        globalPlayerIframe.src = globalPlayerIframeSource(activeTrack, true);
      }
      requestGlobalPlayerPlayback(widget, globalPlayerActiveRequest);
    }
  };
  if (globalPlayerWidget?.nativeAudio) toggle();
  else withSoundCloudWidget(toggle);
}

function renderCatalog() {
  const sortedTracks = sortTracks(tracks, sortSelect.value);

  trackGrid.classList.remove("catalog-pop");
  window.requestAnimationFrame(() => trackGrid.classList.add("catalog-pop"));
  const visibleTracks = window.ImmigreMusicLibrary.select(trackGrid, sortedTracks, renderCatalog);
  trackGrid.innerHTML = visibleTracks.map((track) => trackTemplate(track)).join("");
}

function updateHeroStats(loading = false) {
  if (heroTrackCount) {
    heroTrackCount.textContent = loading ? "..." : tracks.length.toLocaleString("fr-FR");
  }
  if (heroAlbumCount) {
    heroAlbumCount.textContent = albums.length.toLocaleString("fr-FR");
  }
  if (heroClipCount) {
    heroClipCount.textContent = String(clipSlots.length || 6);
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

const BROWSER_TRACKS_CACHE_KEY = "immigre-tracks-browser-cache-v1";
const BROWSER_TRACKS_CACHE_MAX_AGE = 1000 * 60 * 60 * 24 * 30;
let lastDynamicTrackSyncAt = 0;

function hydrateTracksFromBrowserCache() {
  try {
    const cached = JSON.parse(localStorage.getItem(BROWSER_TRACKS_CACHE_KEY) || "null");
    if (!Array.isArray(cached?.tracks) || !cached.tracks.length) {
      return false;
    }
    const cachedAt = Date.parse(cached.updatedAt || "");
    if (cachedAt && Date.now() - cachedAt > BROWSER_TRACKS_CACHE_MAX_AGE) {
      return false;
    }
    tracks = cached.tracks.map(normalizeDynamicTrack);
    return true;
  } catch {
    return false;
  }
}

function persistTracksInBrowserCache(nextTracks, updatedAt) {
  try {
    localStorage.setItem(BROWSER_TRACKS_CACHE_KEY, JSON.stringify({
      updatedAt: updatedAt || new Date().toISOString(),
      tracks: nextTracks,
    }));
  } catch {
    // Le cache navigateur reste optionnel si le stockage est plein ou indisponible.
  }
}

function rerenderMusicSurface() {
  currentRandomIndex = Math.min(currentRandomIndex, Math.max(tracks.length - 1, 0));
  radioPlaylist = [];
  radioPlaylistIndex = -1;
  if (musicSurfaceRendered) {
    renderCatalog();
    renderNewTracks();
    renderRandomTrack();
  }
  renderPlaybackQueue();
  renderCommunityPlaylists();
  renderAccountRecentTracks();
  renderWrapped();
  if (document.body.dataset.page === "playlist") {
    renderPlaylistDetail();
  }
  updateHeroStats();
}

function ensureMusicSurfaceRendered() {
  if (musicSurfaceRendered) {
    return;
  }
  musicSurfaceRendered = true;
  renderCatalog();
  renderAlbums();
  renderNewTracks();
  renderRandomTrack();
}

async function loadDynamicTracks({ forceRefresh = false } = {}) {
  try {
    const endpoint = forceRefresh ? "/api/tracks?refresh=1" : "/api/tracks";
    const response = await fetch(endpoint, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      throw new Error("Tracks unavailable");
    }

    const data = await response.json();
    if (Array.isArray(data.tracks) && data.tracks.length) {
      tracks = data.tracks.map(normalizeDynamicTrack);
      persistTracksInBrowserCache(tracks, data.updatedAt);
      rerenderMusicSurface();
      renderWebDailyKafmusic();
      lastDynamicTrackSyncAt = Date.now();
    }
  } catch (error) {
    console.warn("Impossible de charger les titres dynamiques SoundCloud.", error);
  }
}

function renderAlbums() {
  if (!albumGrid) return;
  if (albumsReady) {
    albumGrid.innerHTML = albums.map((album) => albumTemplate(album)).join("");
    return;
  }
  albumGrid.innerHTML = `<p class="album-load-status" role="status">${albumsLoadError ? `${escapeHtml(albumsLoadError)} <button type="button" data-retry-albums>Réessayer</button>` : "Chargement de la liste complète des albums…"}</p>`;
  albumGrid.querySelector("[data-retry-albums]")?.addEventListener("click", () => { void loadDynamicAlbums(); });
}

async function loadDynamicAlbums() {
  if (albumsLoading || albumsReady) return;
  albumsLoading = true;
  albumsLoadError = "";
  renderAlbums();
  try {
    const response = await fetch("/api/albums", { cache: "no-store", headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("Albums unavailable");
    const data = await response.json();
    if (!Array.isArray(data.albums) || data.albums.length !== albums.length) throw new Error("Album list incomplete");
    const bySource = new Map(tracks.map((track) => [getTrackSourceUrl(track).toLowerCase(), track]));
    const bySoundCloudId = new Map(tracks.filter((track) => track.soundcloudId).map((track) => [String(track.soundcloudId), track]));
    for (const remoteAlbum of data.albums) {
      if (!Array.isArray(remoteAlbum.tracks) || !remoteAlbum.tracks.length) throw new Error("Album tracks unavailable");
      remoteAlbum.tracks = remoteAlbum.tracks.map((remoteTrack) => {
        const existing = bySoundCloudId.get(String(remoteTrack.soundcloudId || "")) || bySource.get(getTrackSourceUrl(remoteTrack).toLowerCase());
        if (existing) return existing;
        const track = normalizeDynamicTrack(remoteTrack);
        tracks.push(track);
        bySource.set(getTrackSourceUrl(track).toLowerCase(), track);
        if (track.soundcloudId) bySoundCloudId.set(String(track.soundcloudId), track);
        return track;
      });
    }
    for (const album of albums) {
      const remoteAlbum = data.albums.find((item) => item.id === album.id || item.title === album.title);
      if (!remoteAlbum) throw new Error("Album missing");
      album.tracks = remoteAlbum.tracks;
      album.artwork = remoteAlbum.artwork || album.artwork;
    }
    albumsReady = true;
    rerenderMusicSurface();
  } catch (error) {
    albumsLoadError = "La liste complète des albums est indisponible pour le moment.";
    console.warn("Impossible de charger les albums SoundCloud.", error);
  } finally {
    albumsLoading = false;
    renderAlbums();
  }
}

function renderNewTracks() {
  const activeUploads = tracks.filter((track) => track.activeUploadAccount);
  const newest = sortTracks(activeUploads, "newest").slice(0, 3);

  if (newest.length === 0) {
    newTracksGrid.innerHTML = `
      <article class="empty-state">
        <p class="eyebrow">Immigré Production 3</p>
        <h3>En attente des prochains uploads</h3>
        <p>Les nouveautés apparaîtront ici dès qu'on ajoute les titres du kompte actif.</p>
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

  const nextTrack = takeRandomCardTrack();
  currentRandomIndex = Math.max(0, tracks.findIndex((track) => track.id === nextTrack?.id));
  shuffleTotal += 1;
  shuffleCount.textContent = String(shuffleTotal).padStart(2, "0");

  renderRandomTrack();
  const randomPlayButton = randomTrack.querySelector("[data-play-track]");
  if (randomPlayButton) {
    playTrackFromButton(randomPlayButton);
  }

  window.setTimeout(() => {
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
            <button class="fake-buy" type="button" data-product-index="${index}">Kommander</button>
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

function renderAdminCommunityPlaylists() {
  if (!adminCommunityPlaylistList) {
    return;
  }
  adminCommunityPlaylistList.innerHTML = adminCommunityPlaylists.length
    ? adminCommunityPlaylists.map((playlist) => `
        <article class="admin-community-playlist">
          <img src="${escapeHtml(playlist.coverUrl || communityDefaultCover)}" alt="" />
          <div><strong>${escapeHtml(playlist.name)}</strong><span>Par ${escapeHtml(playlist.ownerDisplayName || playlist.owner)}</span></div>
          <button class="button ${playlist.featured ? "primary" : "secondary"}" type="button" data-admin-featured-playlist="${escapeHtml(playlist.id)}" data-featured="${playlist.featured ? "true" : "false"}">${playlist.featured ? "En avant" : "Mettre en avant"}</button>
        </article>
      `).join("")
    : `<p class="community-empty-state">Aucune playlist publique.</p>`;
}

async function loadAdminCommunityPlaylists() {
  try {
    const data = await communityApi({ action: "admin-list-playlists", adminUsername, adminPassword });
    adminCommunityPlaylists = Array.isArray(data.playlists) ? data.playlists : [];
    renderAdminCommunityPlaylists();
  } catch (error) {
    if (adminCommunityPlaylistList) {
      adminCommunityPlaylistList.innerHTML = `<p class="admin-error">${escapeHtml(error.message)}</p>`;
    }
  }
}

async function adminControlApi(action, payload = {}) {
  const response = await fetch("/api/admin-control", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ action, username: adminUsername, password: adminPassword, ...payload }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Action impossible.");
  return data;
}

function adminControlDate(value, withTime = true) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date inconnue";
  return date.toLocaleString("fr-FR", withTime
    ? { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }
    : { day: "2-digit", month: "short", year: "numeric" });
}

function adminOperationMeta(operation) {
  const now = Date.now();
  const starts = Date.parse(operation.startsAt);
  const ends = Date.parse(operation.endsAt);
  if (operation.status === "cancelled") return { label: "Annulée", className: "is-cancelled" };
  if (operation.status === "paused") return { label: "En pause", className: "is-paused" };
  if (Number.isFinite(ends) && ends <= now) return { label: "Terminée", className: "is-ended" };
  if (Number.isFinite(starts) && starts > now) return { label: "Programmée", className: "is-scheduled" };
  return { label: "Active", className: "is-active" };
}

function adminOperationDescription(operation) {
  const popup = operation.config?.announcement ? " · annonce in-app incluse" : "";
  if (operation.type === "kommu_season") return `Saison · objectif : ${Number(operation.config?.goal || 0)} membres · ${operation.config?.description || ""}${popup}`;
  if (operation.type === "kafmillion_bonus") return `+${Number(operation.config?.games || 0)} partie(s) récompensée(s)${popup}`;
  if (operation.type === "kafpoints_multiplier") return `Gains multipliés par ${Number(operation.config?.multiplier || 1).toLocaleString("fr-FR")}${popup}`;
  if (operation.type === "announcement") return operation.config?.message || "Notification générale";
  return operation.type;
}

function renderAdminOperations(operations = [], compact = false) {
  const visible = compact
    ? operations.filter((operation) => adminOperationMeta(operation).label === "Active").slice(0, 6)
    : operations;
  if (!visible.length) return `<p class="admin-control-empty">Aucune opération ${compact ? "active" : "enregistrée"}.</p>`;
  return visible.map((operation) => {
    const meta = adminOperationMeta(operation);
    const canPause = meta.label === "Active" || meta.label === "Programmée";
    const canActivate = operation.status === "paused";
    return `<article class="admin-control-operation ${meta.className}">
      <div><span class="admin-control-state">${escapeHtml(meta.label)}</span><strong>${escapeHtml(operation.title)}</strong><p>${escapeHtml(adminOperationDescription(operation))}</p><small>${escapeHtml(adminControlDate(operation.startsAt))} au ${escapeHtml(adminControlDate(operation.endsAt))}</small></div>
      ${compact || meta.label === "Terminée" || meta.label === "Annulée" ? "" : `<div class="admin-control-operation-actions">
        ${canPause ? `<button class="button secondary" type="button" data-admin-operation-status="paused" data-operation-id="${escapeHtml(operation.id)}">Pause</button>` : ""}
        ${canActivate ? `<button class="button secondary" type="button" data-admin-operation-status="active" data-operation-id="${escapeHtml(operation.id)}">Réactiver</button>` : ""}
        <button class="button secondary danger" type="button" data-admin-operation-status="cancelled" data-operation-id="${escapeHtml(operation.id)}">Annuler</button>
      </div>`}
    </article>`;
  }).join("");
}

function renderAdminMembers(members = []) {
  if (!adminControlMembers) return;
  const selected = new Set((adminKafmillionPersonalBonusMembers?.value || "").split(/[,;\n]/).map((value) => value.trim().toLocaleLowerCase("fr-FR")).filter(Boolean));
  adminControlMembers.innerHTML = members.length ? members.map((member) => `
    <article class="admin-control-member ${selected.has(member.username.toLocaleLowerCase("fr-FR")) ? "is-selected" : ""}">
      <span class="admin-control-member-avatar">${member.avatarUrl ? `<img src="${escapeHtml(member.avatarUrl)}" alt="" />` : escapeHtml(member.username.slice(0, 1).toUpperCase())}</span>
      <span><strong>${escapeHtml(member.displayName)}</strong><small>@${escapeHtml(member.username)} · ${member.lastSeenAt ? `vu ${escapeHtml(adminControlDate(member.lastSeenAt))}` : "activité indisponible"}</small>${Number(member.qvgdkBonusGames || 0) ? `<small class="admin-member-qvgdk-bonus">+${Number(member.qvgdkBonusGames)} partie(s) QVGDK disponible(s)</small>` : ""}</span>
      <em>${Number(member.balance || 0).toLocaleString("fr-FR")} KP</em>
      <span class="admin-control-member-actions"><button type="button" data-admin-fill-kp="${escapeHtml(member.username)}">Ajuster KP</button><button type="button" data-admin-toggle-qvgdk="${escapeHtml(member.username)}" aria-pressed="${selected.has(member.username.toLocaleLowerCase("fr-FR"))}">${selected.has(member.username.toLocaleLowerCase("fr-FR")) ? "Sélectionné" : "Sélectionner"}</button></span>
    </article>`).join("") : `<p class="admin-control-empty">Aucun membre trouvé. Efface la recherche ou actualise la liste.</p>`;
}

function renderAdminPersonalQvgdkGrants(grants = []) {
  if (!adminKafmillionActiveGrants) return;
  adminKafmillionActiveGrants.innerHTML = grants.length ? grants.map((grant) => `<article>
    <div><strong>${escapeHtml(grant.displayName || grant.username)}</strong><small>@${escapeHtml(grant.username)} · ${escapeHtml(grant.reason || "Attribution admin")}</small></div>
    <span><b>${Number(grant.gamesRemaining || 0)}</b> restante(s)<small>jusqu’au ${escapeHtml(adminControlDate(grant.endsAt))}</small></span>
  </article>`).join("") : `<p class="admin-control-empty">Aucune partie personnelle active.</p>`;
}

function renderAdminAudit(audits = []) {
  if (!adminControlAudit) return;
  const labels = {
    "operation-created": "Opération créée",
    "operation-active": "Opération réactivée",
    "operation-paused": "Opération mise en pause",
    "operation-cancelled": "Opération annulée",
    "game-control-updated": "Règle de jeu modifiée",
    "daily-missions-updated": "Missions programmées",
    "kafpoints-adjusted": "Solde KP ajusté",
    "kafmillion-personal-bonus-granted": "Parties QVGDK attribuées",
    "notification-broadcast": "Notification envoyée",
    "announcement-created": "Annonce in-app créée",
  };
  adminControlAudit.innerHTML = audits.length ? audits.slice(0, 12).map((entry) => {
    const detail = entry.details || {};
    const summary = entry.action === "kafpoints-adjusted"
      ? `${detail.username || "Membre"} · ${Number(detail.points || 0) > 0 ? "+" : ""}${Number(detail.points || 0)} KP`
      : entry.action === "kafmillion-personal-bonus-granted"
        ? `${(detail.usernames || []).join(", ")} · ${Number(detail.games || 0)} partie(s) chacun(e)`
      : entry.action === "notification-broadcast"
        ? `${Number(detail.delivered || 0)} appareil(s) livré(s)`
        : entry.action === "announcement-created"
          ? detail.title || "Annonce programmée"
        : detail.title || entry.targetId || entry.targetType;
    return `<article><i></i><div><strong>${escapeHtml(labels[entry.action] || entry.action)}</strong><span>${escapeHtml(summary)}</span><small>${escapeHtml(entry.actor)} · ${escapeHtml(adminControlDate(entry.createdAt))}</small></div></article>`;
  }).join("") : `<p class="admin-control-empty">Le journal est encore vide.</p>`;
}

function updateAdminMissionPreview() {
  if (!adminMissionPreview || !adminControlData) return;
  const catalog = adminControlData.missionCatalog || [];
  const selected = [...adminMissionSelectors.querySelectorAll("select")].map((select) => catalog.find((mission) => mission.id === select.value)).filter(Boolean);
  adminMissionPreview.innerHTML = selected.length ? selected.map((mission, index) => `<article><span>${index + 1}</span><div><strong>${escapeHtml(mission.label)}</strong><small>${escapeHtml(mission.hint)} · objectif ${Number(mission.goal || 1)}</small></div><em>${escapeHtml(mission.rewardLabel || `+${Number(mission.points || 0)} KP`)}</em></article>`).join("") : `<p class="admin-control-empty">Sélectionne les missions à afficher.</p>`;
}

function renderAdminMissionControl(data) {
  if (!adminMissionSelectors || !adminMissionDay) return;
  const catalog = data.missionCatalog || [];
  const configured = data.missionControl?.missionIds?.length === 5 ? data.missionControl.missionIds : data.suggestedMissions || [];
  adminMissionDay.value = data.missionControl?.day || adminLocalDateTime(new Date()).slice(0, 10);
  adminMissionSelectors.innerHTML = Array.from({ length: 5 }, (_, index) => `<label>Mission ${index + 1}<select data-admin-mission-select>${catalog.map((mission) => `<option value="${escapeHtml(mission.id)}" ${configured[index] === mission.id ? "selected" : ""}>${escapeHtml(mission.label)}</option>`).join("")}</select></label>`).join("");
  updateAdminMissionPreview();
}

function adminHealthState(value) {
  return ["ok", "warning", "error"].includes(value) ? value : "warning";
}

function adminHealthMetric(key, value) {
  const labels = {
    latency: "Latence",
    region: "Branche",
    tracks: "Titres",
    directStreams: "Flux directs",
    updatedAt: "Actualisé",
    primary: "Principal",
    fallback: "Secours Klip",
    dedicated: "Compte dédié",
    configured: "Configuré",
    webPush: "Web Push",
    firebase: "Android",
    registeredDevices: "Appareils",
    incidents24h: "Incidents 24 h",
    installed: "Journal D1",
  };
  if (value === "" || value === null || value === undefined) return "";
  const formatted = typeof value === "boolean" ? (value ? "oui" : "non")
    : key === "updatedAt" ? adminControlDate(value)
      : String(value);
  return `<span>${escapeHtml(labels[key] || key)} : ${escapeHtml(formatted)}</span>`;
}

function renderAdminHealth(health) {
  if (!health) return;
  adminHealthData = health;
  adminHealthLoadedAt = Date.now();
  const overallState = adminHealthState(health.overall?.status);
  if (adminHealthSummary) {
    adminHealthSummary.dataset.state = overallState;
    adminHealthSummary.querySelector("h3").textContent = health.overall?.label || "État inconnu";
    adminHealthSummary.querySelector("small").textContent = health.overall?.summary || "Aucun résumé disponible";
  }
  if (adminControlHealth) {
    adminControlHealth.textContent = health.overall?.label || "État inconnu";
    adminControlHealth.parentElement.dataset.state = overallState;
  }
  if (adminHealthServices) {
    adminHealthServices.innerHTML = (health.services || []).map((service) => {
      const state = adminHealthState(service.status);
      const metrics = Object.entries(service.metrics || {}).map(([key, value]) => adminHealthMetric(key, value)).filter(Boolean).join("");
      return `<article class="admin-health-service" data-state="${state}"><header><h4>${escapeHtml(service.label || service.id)}</h4><span class="admin-health-state">${escapeHtml(service.statusLabel || state)}</span></header><p>${escapeHtml(service.summary || "")}</p>${metrics ? `<div class="admin-health-metrics">${metrics}</div>` : ""}</article>`;
    }).join("") || `<p class="admin-control-empty">Aucun service à contrôler.</p>`;
  }
  if (adminHealthAlerts) {
    const alerts = Array.isArray(health.alerts) ? health.alerts : [];
    adminHealthAlerts.innerHTML = alerts.length ? alerts.map((alert) => `<article data-state="${adminHealthState(alert.severity)}"><i aria-hidden="true"></i><div><strong>${escapeHtml(alert.title || "Alerte")}</strong><small>${escapeHtml(alert.detail || "Vérification recommandée.")}</small></div></article>`).join("")
      : `<div class="admin-health-all-good"><span aria-hidden="true">✓</span><div><strong>Aucune alerte active</strong><small>Tous les contrôles ont répondu normalement.</small></div></div>`;
  }
  if (adminHealthDiagnostics) {
    const diagnostics = health.diagnostics || {};
    const groups = Array.isArray(diagnostics.groups) ? diagnostics.groups : [];
    const maximum = Math.max(1, ...groups.map((group) => Number(group.count || 0)));
    adminHealthDiagnostics.innerHTML = diagnostics.installed === false
      ? `<p class="admin-control-empty">Le journal n’est pas encore installé dans D1. Exécute <strong>community-client-events.sql</strong>.</p>`
      : `<div class="admin-health-diagnostic-summary"><strong>${Number(diagnostics.total24h || 0).toLocaleString("fr-FR")}</strong><span>événement(s) sur 24 h</span></div>${groups.length ? groups.map((group) => `<div class="admin-health-diagnostic-row"><span title="${escapeHtml(group.type)}">${escapeHtml(group.type)}</span><i style="--health-ratio:${Math.round(Math.min(1, Number(group.count || 0) / maximum) * 100)}%"></i><strong>${Number(group.count || 0).toLocaleString("fr-FR")}</strong></div>`).join("") : `<p class="admin-control-empty">Aucun incident reçu.</p>`}`;
  }
  if (adminHealthUpdated) adminHealthUpdated.textContent = `Dernier contrôle : ${adminControlDate(health.generatedAt)}`;
}

async function loadAdminHealth() {
  if (adminHealthSummary) adminHealthSummary.dataset.state = "loading";
  if (adminControlHealth) adminControlHealth.textContent = "Contrôle des systèmes...";
  if (adminHealthRefresh) adminHealthRefresh.disabled = true;
  try {
    const data = await adminControlApi("health");
    renderAdminHealth(data.health);
    return data.health;
  } catch (error) {
    if (adminControlHealth) {
      adminControlHealth.textContent = "Centre de santé indisponible";
      adminControlHealth.parentElement.dataset.state = "error";
    }
    if (adminHealthSummary) {
      adminHealthSummary.dataset.state = "error";
      adminHealthSummary.querySelector("h3").textContent = "Contrôle impossible";
      adminHealthSummary.querySelector("small").textContent = error.message;
    }
    throw error;
  } finally {
    if (adminHealthRefresh) adminHealthRefresh.disabled = false;
  }
}

function renderAdminControl(data) {
  adminControlData = data;
  const stats = data.stats || {};
  const kpis = [
    ["Membres", stats.users, `${stats.activeUsers || 0} actifs sur 24 h`],
    ["Kafpoints aujourd’hui", stats.kafpointsToday, "gains distribués"],
    ["Écoutes aujourd’hui", stats.listensToday, "écoutes vérifiées"],
    ["Parties Kafmillion", stats.gamesToday, "parties aujourd’hui"],
    ["Tweets aujourd’hui", stats.postsToday, "publications"],
    ["Appareils notifiables", stats.pushDevices, "Web Push + Android"],
  ];
  if (adminControlKpis) adminControlKpis.innerHTML = kpis.map(([label, value, note]) => `<article><span>${escapeHtml(label)}</span><strong>${Number(value || 0).toLocaleString("fr-FR")}</strong><small>${escapeHtml(note)}</small></article>`).join("");
  if (adminControlActiveOperations) adminControlActiveOperations.innerHTML = renderAdminOperations(data.operations || [], true);
  if (adminControlOperations) adminControlOperations.innerHTML = renderAdminOperations(data.operations || []);
  if (adminAnnouncementList) {
    const announcements = (data.operations || []).filter((operation) => operation.type === "announcement");
    adminAnnouncementList.innerHTML = renderAdminOperations(announcements);
  }
  renderAdminAudit(data.audits || []);
  renderAdminMembers(data.members || []);
  renderAdminPersonalQvgdkGrants(data.personalQvgdkGrants || []);
  renderAdminMissionControl(data);
  if (adminKafmillionDailyLimit) adminKafmillionDailyLimit.value = String(data.settings?.kafmillionDailyLimit || 3);
  if (adminNotificationDelivery) {
    const channels = [data.delivery?.webPush ? "Web Push prêt" : "Web Push indisponible", data.delivery?.firebase ? "Android prêt" : "Android indisponible"];
    adminNotificationDelivery.textContent = `${channels.join(" · ")} · ${Number(stats.pushDevices || 0)} appareil(s) enregistré(s)`;
  }
}

async function loadAdminControl(search = "") {
  if (adminControlHealth && !adminHealthData) adminControlHealth.textContent = "Synchronisation...";
  try {
    const data = await adminControlApi("dashboard", { search });
    renderAdminControl(data);
    return data;
  } catch (error) {
    if (adminControlHealth && !adminHealthData) adminControlHealth.textContent = "Contrôle indisponible";
    if (adminControlKpis) adminControlKpis.innerHTML = `<p class="admin-error">${escapeHtml(error.message)}</p>`;
    throw error;
  }
}

function selectAdminControlTab(name) {
  adminControlTabs.forEach((button) => button.classList.toggle("is-active", button.dataset.adminControlTab === name));
  adminControlPanels.forEach((panel) => { panel.hidden = panel.dataset.adminControlPanel !== name; });
  if (name === "health" && (!adminHealthData || Date.now() - adminHealthLoadedAt > 30000)) loadAdminHealth().catch(() => {});
}

function adminLocalDateTime(date) {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function setAdminOperationDefaults() {
  const start = new Date();
  start.setMinutes(Math.ceil(start.getMinutes() / 15) * 15, 0, 0);
  const end = new Date(start.getTime() + 24 * 3600000);
  if (adminOperationStart) adminOperationStart.value = adminLocalDateTime(start);
  if (adminOperationEnd) adminOperationEnd.value = adminLocalDateTime(end);
}

function setAdminKafmillionPersonalBonusDefaults() {
  if (!adminKafmillionPersonalBonusExpires || adminKafmillionPersonalBonusExpires.value) return;
  const expiry = new Date();
  expiry.setDate(expiry.getDate() + 7);
  adminKafmillionPersonalBonusExpires.value = adminLocalDateTime(expiry).slice(0, 10);
}

function setAdminAnnouncementDefaults() {
  const start = new Date();
  start.setMinutes(Math.ceil(start.getMinutes() / 15) * 15, 0, 0);
  const end = new Date(start.getTime() + 7 * 86400000);
  if (adminNotificationStart) adminNotificationStart.value = adminLocalDateTime(start);
  if (adminNotificationEnd) adminNotificationEnd.value = adminLocalDateTime(end);
}

function adminNotificationChannels() {
  const channel = adminNotificationChannel?.value || "in_app";
  return {
    inApp: channel !== "push",
    sendPush: channel === "both" || channel === "push",
  };
}

function syncAdminNotificationChannel() {
  const { inApp, sendPush } = adminNotificationChannels();
  adminNotificationInAppFields.forEach((field) => { field.hidden = !inApp; });
  if (adminNotificationStart) adminNotificationStart.required = inApp;
  if (adminNotificationEnd) adminNotificationEnd.required = inApp;
  const guestOption = adminNotificationAudience?.querySelector('option[value="guests"]');
  if (guestOption) guestOption.disabled = sendPush;
  if (sendPush && adminNotificationAudience?.value === "guests") adminNotificationAudience.value = "members";
  const submit = adminNotificationForm?.querySelector("[type='submit']");
  if (submit) submit.textContent = sendPush ? (inApp ? "Programmer et envoyer" : "Envoyer le push") : "Programmer l’annonce";
  if (adminNotificationChannelHint) {
    adminNotificationChannelHint.textContent = sendPush
      ? inApp
        ? "L’annonce sera programmée dans l’app et le push partira immédiatement."
        : "Le push partira immédiatement, sans annonce ni pop-up dans l’application."
      : "L’annonce apparaîtra dans l’application, sans notification sur l’écran du téléphone.";
  }
}

function adminAnnouncementPreview(payload) {
  if (!window.ImmigreRuntime?.previewAnnouncement) {
    if (adminNotificationStatus) adminNotificationStatus.textContent = "L’aperçu n’est pas encore disponible. Recharge la page.";
    return;
  }
  window.ImmigreRuntime.previewAnnouncement(payload);
}

function standaloneAnnouncementPayload() {
  return {
    title: adminNotificationTitle?.value.trim() || "Immigré App",
    message: adminNotificationMessage?.value.trim() || "Ton message apparaîtra ici.",
    imageUrl: adminNotificationImage?.value.trim() || "",
    ctaLabel: adminNotificationCta?.value.trim() || "Découvrir",
    url: adminNotificationUrl?.value || "/social-app/",
    audience: adminNotificationAudience?.value || "all",
    display: adminNotificationDisplay?.value || "modal",
    priority: adminNotificationPriority?.value || "normal",
    frequency: adminNotificationFrequency?.value || "once",
  };
}

function operationAnnouncementPayload() {
  return {
    title: adminOperationTitle?.value.trim() || "Nouvelle opération",
    message: adminOperationPopupMessage?.value.trim() || "Découvre cette nouvelle opération de la Kommu.",
    imageUrl: adminOperationPopupImage?.value.trim() || "",
    ctaLabel: adminOperationPopupCta?.value.trim() || "J’en profite",
    url: adminOperationPopupUrl?.value || "/social-app/",
    audience: "all",
    display: adminOperationPopupDisplay?.value || "modal",
    priority: "important",
    frequency: adminOperationPopupFrequency?.value || "once",
  };
}

function unlockAdmin() {
  adminLogin.hidden = true;
  adminPanel.hidden = false;
  renderAdminProducts();
  loadScoreboard();
  loadAdminCommunityPlaylists();
  setAdminOperationDefaults();
  setAdminAnnouncementDefaults();
  syncAdminNotificationChannel();
  loadAdminControl().catch(() => {});
  loadAdminHealth().catch(() => {});
}

window.ImmigreAdminUnlock = () => {
  adminUsername = "Luigi";
  adminPassword = "";
  unlockAdmin();
  window.dispatchEvent(new CustomEvent("immigre:admin-authenticated", {
    detail: { username: adminUsername, password: adminPassword },
  }));
};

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

async function resetCommunityPassword() {
  const response = await communityApi({
    action: "reset-password",
    adminUsername,
    adminPassword,
    username: adminCommunityUsername.value.trim(),
    password: adminCommunityPassword.value,
  });
  adminCommunityPassword.value = "";
  adminCommunityPasswordResult.textContent = "Mot de passe réinitialisé.";
  return response;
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
    const response = await fetch("/api/scoreboard", {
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
    body: JSON.stringify({ pseudo, score }),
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
  if (gameFullscreen) {
    gameFullscreen.hidden = false;
  }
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
  if (!gameOverlay || document.body.dataset.page !== "game" || gameActive || gameStarting || gameEnded) {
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

nightModeToggle?.addEventListener("click", () => {
  setNightMode(document.documentElement.dataset.night !== "true");
});

nightStageClose?.addEventListener("click", () => {
  setNightMode(false);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && document.documentElement.dataset.night === "true") {
    setNightMode(false);
  }
});

catalogTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    setCatalogTab(tab.dataset.catalogTab);
  });
});

sortSelect.addEventListener("change", renderCatalog);
randomButton.addEventListener("click", pickRandomTrack);
shuffleCover.addEventListener("click", pickRandomTrack);

globalPlayerToggle?.addEventListener("click", () => {
  toggleActiveTrackPlayback();
});
globalPlayerClose?.addEventListener("click", () => {
  globalMusicPlayer?.classList.add("is-collapsed");
});
globalPlayerReopen?.addEventListener("click", () => {
  globalMusicPlayer?.classList.remove("is-collapsed");
});
globalPlayerQueueToggle?.addEventListener("click", () => {
  if (!globalPlayerQueue) {
    return;
  }

  const isOpening = globalPlayerQueue.hidden;
  globalPlayerQueue.hidden = !isOpening;
  globalPlayerQueueToggle.setAttribute("aria-expanded", String(isOpening));
});
globalPlayerQueueClear?.addEventListener("click", () => {
  playbackQueue = [];
  savePlaybackQueue();
  renderPlaybackQueue();
});
if (globalPlayerShuffle) {
  globalPlayerShuffle.classList.toggle("is-active", globalPlayerShuffleEnabled);
  globalPlayerShuffle.setAttribute("aria-pressed", String(globalPlayerShuffleEnabled));
  globalPlayerShuffle.setAttribute("aria-label", `Lecture aléatoire ${globalPlayerShuffleEnabled ? "activée" : "désactivée"}`);
  globalPlayerShuffle.title = globalPlayerShuffleEnabled ? "Lecture aléatoire activée" : "Lecture aléatoire";
}
globalPlayerShuffle?.addEventListener("click", () => {
  const wasEnabled = globalPlayerShuffleEnabled;
  globalPlayerShuffleEnabled = !globalPlayerShuffleEnabled;
  globalPlayerShuffle.classList.toggle("is-active", globalPlayerShuffleEnabled);
  globalPlayerShuffle.setAttribute("aria-pressed", String(globalPlayerShuffleEnabled));
  globalPlayerShuffle.setAttribute("aria-label", `Lecture aléatoire ${globalPlayerShuffleEnabled ? "activée" : "désactivée"}`);
  globalPlayerShuffle.title = globalPlayerShuffleEnabled ? "Lecture aléatoire activée" : "Lecture aléatoire";
  localStorage.setItem("immigre-site-shuffle-enabled", String(globalPlayerShuffleEnabled));
  if (!wasEnabled && globalPlayerShuffleEnabled) {
    resetGlobalShuffleCycle();
    resetGlobalShuffleHistory();
    playRandomCatalogTrack();
  } else if (!globalPlayerShuffleEnabled) {
    globalPlayerShuffleCycle = null;
    persistShuffleCycle(globalShuffleCycleStorageKey, null);
    globalPlayerShuffleHistory = null;
    persistShuffleCycle(globalShuffleHistoryStorageKey, null);
  }
});
globalPlayerPrevious?.addEventListener("click", () => playAdjacentTrack(-1));
globalPlayerNext?.addEventListener("click", playNextTrack);
globalPlayerRepeat?.addEventListener("click", () => {
  globalPlayerRepeatEnabled = !globalPlayerRepeatEnabled;
  globalPlayerRepeat.classList.toggle("is-active", globalPlayerRepeatEnabled);
  globalPlayerRepeat.setAttribute("aria-label", `Répétition ${globalPlayerRepeatEnabled ? "activée" : "désactivée"}`);
  globalPlayerRepeat.title = globalPlayerRepeatEnabled ? "Répétition activée" : "Répétition";
});
globalPlayerProgress?.addEventListener("input", () => {
  if (activeTrackWidget && globalPlayerDurationSeconds > 0) {
    activeTrackWidget.seekTo((Number(globalPlayerProgress.value) / 100) * globalPlayerDurationSeconds * 1000);
  }
});
globalPlayerVolume?.addEventListener("input", () => updateSoundCloudVolumeFromInput(globalPlayerVolume));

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

communityLoginButton?.addEventListener("click", () => openAccountAuth("login"));
communityRegisterButton?.addEventListener("click", () => openAccountAuth("register"));
window.ImmigreSocialComfort.init({ owner: () => communityUser?.id });
window.ImmigreVoice?.mount({
  panel: document.querySelector("#socialVoiceComposer"), open: document.querySelector("#socialVoiceOpen"), primary: true,
  owner: () => communityUser?.id, canAttach: () => !!communityUser && !socialMediaAsset,
  limitMessage: "Retire le média déjà joint avant d’ajouter un vocal.",
  upload: file => uploadSocialCommentMedia(file, { voice: true }),
  add: asset => {
    if (socialMediaAsset) throw new Error("Retire le média déjà joint avant d’ajouter un vocal.");
    socialMediaAsset = { secureUrl: asset.url, mediaType: "voice", resourceType: "video", publicId: asset.publicId };
    renderSocialMediaPreview();
  },
  toast: message => { if (socialComposerStatus) socialComposerStatus.textContent = message; },
});
window.ImmigreVoice?.comments({
  selector: ".social-comment-form", owner: () => communityUser?.id,
  media: form => socialCommentMediaByForm.get(form),
  upload: file => uploadSocialCommentMedia(file, { voice: true }),
  add: (form, asset) => {
    if (socialCommentMediaByForm.has(form)) throw new Error("Retire le média déjà joint avant d’ajouter un vocal.");
    socialCommentMediaByForm.set(form, asset);
    const preview = form.querySelector(".social-comment-media-preview");
    preview.hidden = false;
    preview.innerHTML = `${window.ImmigreVoice.render(asset.url, "", true)}<button type="button" data-remove-social-comment-media aria-label="Retirer le vocal">×</button>`;
  },
  toast: message => { if (socialComposerStatus) socialComposerStatus.textContent = message; },
});
socialComposer?.addEventListener("submit", submitSocialPost);
socialPostBody?.addEventListener("input", () => {
  const youtube = extractSocialYoutubePreview(socialPostBody.value);
  if (youtube.url) {
    socialYoutubePreviewUrl = youtube.url;
    socialPostBody.value = youtube.text;
    renderSocialMediaPreview();
  }
  if (socialComposerCount) {
    socialComposerCount.textContent = `${socialPostBody.value.length} / 700`;
  }
  renderSocialEmoteInputPreview(socialPostBody);
  scheduleSocialMentionSuggestions();
});
socialEmoteSearch?.addEventListener("input", () => {
  socialEmoteSearchTerm = socialEmoteSearch.value;
  renderSocialEmotePicker();
});
function handleSocialMediaOpen(event) {
  const mediaButton = event.target.closest?.("[data-social-media-open]");
  if (!mediaButton) return;
  event.preventDefault();
  event.stopPropagation();
  openSocialMediaLightbox(mediaButton.dataset.socialMediaOpen || "");
}
socialFeed?.addEventListener("click", handleSocialMediaOpen, true);
socialMediaPreview?.addEventListener("click", handleSocialMediaOpen, true);
document.addEventListener("input", (event) => {
  if (event.target.matches?.(".social-comment-form input[name='body']")) renderSocialEmoteInputPreview(event.target);
});

document.querySelectorAll("[data-private-game]").forEach((button) => {
  button.addEventListener("click", () => {
    if (button.disabled || button.dataset.privateGameReady !== "true") return;
    if (button.dataset.nativeGame) {
      openNativeWebGame(button.dataset.nativeGame);
      return;
    }
    const href = button.dataset.gameHref;
    if (href) window.location.href = href;
  });
});

document.querySelectorAll("[data-web-game-close]").forEach((button) => button.addEventListener("click", closeNativeWebGames));
document.querySelector("#webDailyKafmusicStart")?.addEventListener("click", () => {
  const track = dailyKafmusicTrack;
  if (!track || !webDailyKafmusicAudio) return;
  if (dailyKafmusicStarted && !webDailyKafmusicAudio.paused) {
    webDailyKafmusicAudio.pause();
    dailyKafmusicStarted = false;
    const status = document.querySelector("#webDailyKafmusicStatus");
    if (status) status.textContent = "Lecture en pause. Reprends quand tu veux pour terminer le titre.";
    renderWebDailyKafmusic();
    return;
  }
  if (webDailyKafmusicAudio.src !== new URL(track.streamUrl, location.href).href) {
    webDailyKafmusicAudio.src = new URL(track.streamUrl, location.href).href;
  }
  if (webDailyKafmusicAudio.ended) webDailyKafmusicAudio.currentTime = 0;
  dailyKafmusicStarted = true;
  webDailyKafmusicAudio.play().then(() => {
    const status = document.querySelector("#webDailyKafmusicStatus");
    if (status) status.textContent = "Lecture en cours. Ne passe pas le titre pour valider la mission.";
    renderWebDailyKafmusic();
  }).catch(() => {
    const status = document.querySelector("#webDailyKafmusicStatus");
    if (status) status.textContent = "La lecture a été bloquée par le navigateur. Appuie à nouveau sur le bouton.";
  });
});
webDailyKafmusicAudio?.addEventListener("timeupdate", () => {
  const progress = document.querySelector("#webDailyKafmusicProgress");
  const ratio = webDailyKafmusicAudio.duration > 0 ? webDailyKafmusicAudio.currentTime / webDailyKafmusicAudio.duration : 0;
  if (progress) progress.style.width = `${Math.min(100, Math.max(0, ratio * 100))}%`;
  if (!webDailyKafmusicAudio.paused && dailyKafmusicTrack) {
    void syncVerifiedListenSession("web-daily-kafmusic", dailyKafmusicTrack, webDailyKafmusicAudio.currentTime, webDailyKafmusicAudio.duration, { source: "web-daily-kafmusic", onEligible: claimWebDailyKafmusic });
  }
});
webDailyKafmusicAudio?.addEventListener("playing", () => { if (dailyKafmusicTrack) void startVerifiedListenSession("web-daily-kafmusic", dailyKafmusicTrack, "web-daily-kafmusic"); });
webDailyKafmusicAudio?.addEventListener("ended", () => {
  dailyKafmusicStarted = false;
  const status = document.querySelector("#webDailyKafmusicStatus");
  if (dailyKafmusicClaimed) return;
  if (status) status.textContent = "Lecture terminée, validation des 20 Kafpoints...";
  void syncVerifiedListenSession("web-daily-kafmusic", dailyKafmusicTrack, webDailyKafmusicAudio.currentTime, webDailyKafmusicAudio.duration, { force: true, source: "web-daily-kafmusic", onEligible: claimWebDailyKafmusic });
});
document.querySelector("#webBlindtestStart")?.addEventListener("click", startWebBlindtest);
document.querySelector("#webBlindtestOptions")?.addEventListener("click", (event) => {
  const answer = event.target.closest("[data-web-blind-answer]");
  if (answer) answerWebBlindtest(answer.dataset.webBlindAnswer);
});
document.querySelector("#webBlindtestSound")?.addEventListener("click", (event) => {
  webBlindtestState.sound = !webBlindtestState.sound;
  event.currentTarget.setAttribute("aria-pressed", String(webBlindtestState.sound));
  event.currentTarget.textContent = webBlindtestState.sound ? "♪" : "×";
  if (webBlindtestAudio) webBlindtestAudio.muted = !webBlindtestState.sound;
});

socialThemeToggle?.addEventListener("click", () => themeToggle.click());
socialPostBody?.addEventListener("keydown", handleSocialMentionKeydown);
socialPostBody?.addEventListener("blur", () => window.setTimeout(closeSocialMentionMenu, 160));
socialMediaUpload?.addEventListener("click", openSocialMediaUpload);
socialMediaRemove?.addEventListener("click", () => {
  socialMediaAsset = null;
  socialYoutubePreviewUrl = "";
  renderSocialMediaPreview();
  if (socialComposerStatus) {
    socialComposerStatus.textContent = "Média retiré.";
  }
});
socialShareCurrent?.addEventListener("click", shareCurrentTrackToSocial);
socialPollToggle?.addEventListener("click", toggleSocialPollEditor);
socialPollAddOption?.addEventListener("click", addSocialPollOption);
socialSearchInput?.addEventListener("input", () => {
  socialSearchTerm = socialSearchInput.value;
  renderSocialFeed();
});
socialTrendingList?.addEventListener("click", (event) => {
  const trend = event.target.closest("[data-social-trend]");
  if (!trend || !socialSearchInput) return;
  socialSearchTerm = trend.dataset.socialTrend || "";
  socialSearchInput.value = socialSearchTerm;
  renderSocialFeed();
  document.querySelector(".social-feed-heading")?.scrollIntoView({ behavior: "smooth", block: "start" });
});
socialFavoritesToggle?.addEventListener("click", () => {
  socialFavoritesOnly = !socialFavoritesOnly;
  socialFavoritesToggle.setAttribute("aria-pressed", String(socialFavoritesOnly));
  socialFavoritesToggle.classList.toggle("is-active", socialFavoritesOnly);
  renderSocialFeed();
});
socialGuestLogin?.addEventListener("click", () => openAccountAuth("login"));
socialRefresh?.addEventListener("click", async () => {
  socialRefresh.classList.add("is-refreshing");
  try {
    await loadSocialFeed();
  } finally {
    socialRefresh.classList.remove("is-refreshing");
  }
});
webKommuRefresh?.addEventListener("click", async () => {
  webKommuRefresh.classList.add("is-refreshing");
  try { await loadSocialPresence(); }
  finally { webKommuRefresh.classList.remove("is-refreshing"); }
});
webKommuCompose?.addEventListener("click", () => {
  socialComposerCard?.scrollIntoView({ behavior: "smooth", block: "center" });
  if (communityUser) window.setTimeout(() => socialPostBody?.focus(), 260);
  else openAccountAuth("login");
});
const openWebKommuItem = async (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  const page = button.dataset.page;
  if (page && page !== "social") { setPage(page); return; }
  const postId = button.dataset.webKommuPost;
  setSocialSurface("social", { scroll: false });
  if (!postId) return;
  socialSearchTerm = "";
  if (socialSearchInput) socialSearchInput.value = "";
  renderSocialFeed();
  let post = document.querySelector(`[data-social-post="${CSS.escape(postId)}"]`);
  if (!post) {
    await loadSocialFeed();
    post = document.querySelector(`[data-social-post="${CSS.escape(postId)}"]`);
  }
  if (post) {
    post.scrollIntoView({ behavior: "smooth", block: "center" });
    post.classList.add("social-interaction-pulse");
    window.setTimeout(() => post.classList.remove("social-interaction-pulse"), 900);
  } else {
    document.querySelector(".social-feed-heading")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
};
webKommuActivity?.addEventListener("click", openWebKommuItem);
webKommuPopular?.addEventListener("click", openWebKommuItem);
socialSurfaceTabs.forEach((button) => {
  button.addEventListener("click", () => setSocialSurface(button.dataset.socialSurface));
});
socialNotificationsButton?.addEventListener("click", toggleSocialNotifications);
socialSidebarNotifications?.addEventListener("click", toggleSocialNotifications);
socialNotificationsRead?.addEventListener("click", () => markSocialNotificationsRead());
socialNotificationsClose?.addEventListener("click", closeSocialNotifications);
socialSidebarCompose?.addEventListener("click", () => {
  setSocialSurface("social", { scroll: false });
  socialComposerCard?.scrollIntoView({ behavior: "smooth", block: "center" });
  if (communityUser) {
    window.setTimeout(() => socialPostBody?.focus(), 260);
  } else {
    openAccountAuth("login");
  }
});
socialNotificationToastClose?.addEventListener("click", hideSocialNotificationToast);
socialNotificationToastOpen?.addEventListener("click", () => {
  const postId = socialNotificationToast?.dataset.postId || "";
  hideSocialNotificationToast();
  setPage("social");
  setSocialSurface("social", { scroll: false });
  if (socialNotificationsPanel) {
    socialNotificationsPanel.hidden = false;
    socialNotificationsPanel.classList.add("is-open");
    socialNotificationsButton?.setAttribute("aria-expanded", "true");
  }
  if (postId) {
    window.setTimeout(() => {
      const post = [...document.querySelectorAll("[data-social-post]")].find((item) => item.dataset.socialPost === postId);
      post?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 260);
  }
});
// Background refreshes cost one Cloudflare Functions call each: notifications every 45 s on Social,
// every 3 min elsewhere; presence every minute and the feed every 2 min, on Social only.
let lastSocialNotificationsPollAt = 0;
window.setInterval(() => {
  if (!communityUser || document.visibilityState !== "visible") return;
  const interval = document.body.dataset.page === "social" ? 45_000 : 180_000;
  if (Date.now() - lastSocialNotificationsPollAt < interval - 1000) return;
  lastSocialNotificationsPollAt = Date.now();
  void loadSocialNotifications({ notify: true });
}, 15_000);
window.setInterval(() => {
  if (document.body.dataset.page === "social" && document.visibilityState === "visible") {
    void loadSocialPresence();
  }
}, 60_000);
window.setInterval(() => {
  if (document.body.dataset.page === "social" && document.visibilityState === "visible" && socialPosts.length) void loadSocialFeed({ silent: true });
}, 120_000);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && communityUser) {
    void loadSocialNotifications({ notify: true });
  }
  if (document.visibilityState === "visible" && Date.now() - lastDynamicTrackSyncAt > 300_000) {
    void loadDynamicTracks();
  }
});
socialMediaFile?.addEventListener("change", () => uploadSocialMediaFile(socialMediaFile.files?.[0]));
document.addEventListener("change", async (event) => {
  const input = event.target.closest("[data-social-comment-media]");
  if (!input) return;
  const form = input.closest(".social-comment-form");
  const preview = form?.querySelector(".social-comment-media-preview");
  try {
    if (preview) { preview.hidden = false; preview.textContent = "Envoi..."; }
    const media = await uploadSocialCommentMedia(input.files?.[0]);
    socialCommentMediaByForm.set(form, media);
    if (preview) preview.innerHTML = `${media.type === "video" ? "▶" : "🖼️"} Média prêt <button type="button" data-remove-social-comment-media aria-label="Retirer">×</button>`;
  } catch (error) {
    if (preview) { preview.hidden = true; preview.textContent = ""; }
    window.alert(error.message);
  }
  input.value = "";
});
socialUploadDropzone?.addEventListener("dragenter", (event) => {
  event.preventDefault();
  socialUploadDropzone.classList.add("is-dragging");
});
socialUploadDropzone?.addEventListener("dragover", (event) => {
  event.preventDefault();
  event.dataTransfer.dropEffect = "copy";
  socialUploadDropzone.classList.add("is-dragging");
});
socialUploadDropzone?.addEventListener("dragleave", (event) => {
  if (!socialUploadDropzone.contains(event.relatedTarget)) {
    socialUploadDropzone.classList.remove("is-dragging");
  }
});
socialUploadDropzone?.addEventListener("drop", (event) => {
  event.preventDefault();
  socialUploadDropzone.classList.remove("is-dragging");
  uploadSocialMediaFile(event.dataTransfer.files?.[0]);
});
document.querySelectorAll("[data-social-upload-close]").forEach((button) => {
  button.addEventListener("click", closeSocialMediaUpload);
});
communityAuthClose?.addEventListener("click", closeCommunityAuth);
communityAuthSwitch?.addEventListener("click", () => showCommunityAuth(communityAuthMode === "register" ? "login" : "register"));
communityAuthForm?.addEventListener("submit", submitCommunityAuth);
accountPageLogin?.addEventListener("click", () => showAccountPageAuth("login"));
accountPageRegister?.addEventListener("click", () => showAccountPageAuth("register"));
accountPageAuthClose?.addEventListener("click", closeAccountPageAuth);
accountPageAuthForm?.addEventListener("submit", submitAccountPageAuth);
welcomeLoginButton?.addEventListener("click", () => openAccountAuth("login"));
welcomeRegisterButton?.addEventListener("click", () => openAccountAuth("register"));
activityConsentAccept?.addEventListener("click", () => submitActivityConsent(true));
activityConsentDecline?.addEventListener("click", () => submitActivityConsent(false));
document.querySelectorAll("[data-account-modal-close]").forEach((button) => button.addEventListener("click", closeAccountWelcomeModal));
document.querySelectorAll("[data-social-app-close]").forEach((button) => button.addEventListener("click", closeSocialAppAnnouncement));
document.querySelector("[data-social-app-open]")?.addEventListener("click", () => {
  localStorage.setItem(SOCIAL_APP_ANNOUNCEMENT_KEY, "1");
});
document.querySelectorAll("[data-daily-vote-choice]").forEach((button) => {
  button.addEventListener("click", () => submitDailyVote(button.dataset.dailyVoteChoice));
});
dailyVoteClose?.addEventListener("click", closeDailyVoteModal);
communityCreatePlaylist?.addEventListener("click", () => {
  if (!communityUser) {
    openAccountAuth("login");
    return;
  }
  communityCreateForm.hidden = !communityCreateForm.hidden;
  if (!communityCreateForm.hidden) {
    communityPlaylistName.focus();
  }
});
communityCreateForm?.addEventListener("submit", createCommunityPlaylist);
communityLogout?.addEventListener("click", logoutCommunity);
communityPasswordForm?.addEventListener("submit", submitCommunityPasswordChange);
communityCloseSessions?.addEventListener("click", closeCommunityOtherSessions);
communityActivityToggle?.addEventListener("click", () => {
  if (!communityUser) return openAccountAuth("login");
  submitActivityConsent(!Boolean(communityUser.activityConsent));
});
communityExportAccount?.addEventListener("click", exportCommunityAccount);
communityDeleteAccount?.addEventListener("click", deleteCommunityAccount);

adminCommunityResetPassword?.addEventListener("click", async () => {
  adminCommunityResetPassword.disabled = true;
  adminCommunityPasswordResult.textContent = "";
  try {
    await resetCommunityPassword();
  } catch (error) {
    adminCommunityPasswordResult.textContent = error.message;
  } finally {
    adminCommunityResetPassword.disabled = false;
  }
});

adminCommunityPlaylistRefresh?.addEventListener("click", loadAdminCommunityPlaylists);

adminPanel?.addEventListener("click", async (event) => {
  const tab = event.target.closest("[data-admin-control-tab], [data-admin-control-go]");
  if (tab) {
    selectAdminControlTab(tab.dataset.adminControlTab || tab.dataset.adminControlGo);
    return;
  }
  const kpMember = event.target.closest("[data-admin-fill-kp]");
  if (kpMember) {
    selectAdminControlTab("members");
    const username = kpMember.dataset.adminFillKp || "";
    adminKafpointsMember.value = username;
    adminKafpointsAmount.focus();
    return;
  }
  const qvgdkMember = event.target.closest("[data-admin-toggle-qvgdk]");
  if (qvgdkMember && adminKafmillionPersonalBonusMembers) {
    const username = qvgdkMember.dataset.adminToggleQvgdk || "";
    const selected = adminKafmillionPersonalBonusMembers.value.split(/[,;\n]/).map((value) => value.trim()).filter(Boolean);
    const index = selected.findIndex((value) => value.toLocaleLowerCase("fr-FR") === username.toLocaleLowerCase("fr-FR"));
    if (index >= 0) selected.splice(index, 1); else selected.push(username);
    adminKafmillionPersonalBonusMembers.value = selected.join(", ");
    renderAdminMembers(adminControlData?.members || []);
    return;
  }
  const operationButton = event.target.closest("[data-admin-operation-status]");
  if (!operationButton) return;
  const status = operationButton.dataset.adminOperationStatus;
  if (status === "cancelled" && !window.confirm("Annuler cette opération ? Elle cessera immédiatement d’avoir un effet.")) return;
  operationButton.disabled = true;
  try {
    const result = await adminControlApi("set-operation-status", { operationId: operationButton.dataset.operationId, status });
    renderAdminControl(result.dashboard);
  } catch (error) {
    if (adminOperationStatus) adminOperationStatus.textContent = error.message;
  } finally {
    operationButton.disabled = false;
  }
});

adminControlRefresh?.addEventListener("click", () => { loadAdminControl().catch(() => {}); loadAdminHealth().catch(() => {}); });
adminHealthRefresh?.addEventListener("click", () => loadAdminHealth().catch(() => {}));

adminOperationPopupEnabled?.addEventListener("change", () => {
  const enabled = adminOperationPopupEnabled.checked;
  adminOperationPopupFields.hidden = !enabled;
  adminOperationPopupMessage.required = enabled;
  if (enabled) adminOperationPopupMessage.focus();
});

adminOperationPopupPreview?.addEventListener("click", () => adminAnnouncementPreview(operationAnnouncementPayload()));
adminNotificationPreview?.addEventListener("click", () => adminAnnouncementPreview(standaloneAnnouncementPayload()));
adminNotificationChannel?.addEventListener("change", syncAdminNotificationChannel);

adminOperationType?.addEventListener("change", () => {
  const multiplier = adminOperationType.value === "kafpoints_multiplier";
  const season = adminOperationType.value === "kommu_season";
  document.getElementById("adminSeasonFields").hidden = !season;
  document.getElementById("adminSeasonDescription").required = season;
  adminOperationValueLabel.textContent = season ? "Objectif : membres participants" : multiplier ? "Multiplicateur" : "Parties supplémentaires";
  adminOperationValue.min = season ? "2" : multiplier ? "1.1" : "1";
  adminOperationValue.max = season ? "10000" : multiplier ? "5" : "20";
  adminOperationValue.step = multiplier ? "0.1" : "1";
  adminOperationValue.value = season ? "25" : multiplier ? "2" : "3";
});

adminOperationForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submit = adminOperationForm.querySelector("[type='submit']");
  submit.disabled = true;
  adminOperationStatus.textContent = "Création en cours...";
  try {
    const result = await adminControlApi("create-operation", {
      type: adminOperationType.value,
      description: document.getElementById("adminSeasonDescription").value,
      destination: document.getElementById("adminSeasonDestination").value,
      title: adminOperationTitle.value,
      value: Number(adminOperationValue.value),
      startsAt: new Date(adminOperationStart.value).toISOString(),
      endsAt: new Date(adminOperationEnd.value).toISOString(),
      popupEnabled: Boolean(adminOperationPopupEnabled?.checked),
      popupMessage: adminOperationPopupMessage?.value || "",
      popupImageUrl: adminOperationPopupImage?.value || "",
      popupCtaLabel: adminOperationPopupCta?.value || "J’en profite",
      popupUrl: adminOperationPopupUrl?.value || "/social-app/",
      popupAudience: "all",
      popupDisplay: adminOperationPopupDisplay?.value || "modal",
      popupPriority: "important",
      popupFrequency: adminOperationPopupFrequency?.value || "once",
    });
    renderAdminControl(result.dashboard);
    adminOperationTitle.value = "";
    if (adminOperationPopupEnabled) adminOperationPopupEnabled.checked = false;
    if (adminOperationPopupFields) adminOperationPopupFields.hidden = true;
    if (adminOperationPopupMessage) { adminOperationPopupMessage.value = ""; adminOperationPopupMessage.required = false; }
    if (adminOperationPopupImage) adminOperationPopupImage.value = "";
    setAdminOperationDefaults();
    adminOperationStatus.textContent = "Opération programmée et journalisée.";
  } catch (error) {
    adminOperationStatus.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});

adminGameControlForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submit = adminGameControlForm.querySelector("[type='submit']");
  submit.disabled = true;
  adminGameControlStatus.textContent = "Enregistrement...";
  try {
    const result = await adminControlApi("set-game-control", { kafmillionDailyLimit: Number(adminKafmillionDailyLimit.value) });
    renderAdminControl(result.dashboard);
    adminGameControlStatus.textContent = "Règle appliquée immédiatement.";
  } catch (error) {
    adminGameControlStatus.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});

adminMissionSelectors?.addEventListener("change", updateAdminMissionPreview);

adminMissionForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submit = adminMissionForm.querySelector("[type='submit']");
  const missionIds = [...adminMissionSelectors.querySelectorAll("select")].map((select) => select.value);
  if (new Set(missionIds).size !== 5) {
    adminMissionStatus.textContent = "Chaque mission doit être différente.";
    return;
  }
  submit.disabled = true;
  adminMissionStatus.textContent = "Programmation en cours...";
  try {
    const result = await adminControlApi("set-daily-missions", { day: adminMissionDay.value, missionIds });
    renderAdminControl(result.dashboard);
    adminMissionStatus.textContent = "Les 5 missions sont programmées pour cette date.";
  } catch (error) {
    adminMissionStatus.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});

adminMemberSearchForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  loadAdminControl(adminMemberSearch.value.trim()).catch(() => {});
});

adminKafpointsAdjustForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submit = adminKafpointsAdjustForm.querySelector("[type='submit']");
  submit.disabled = true;
  adminKafpointsAdjustStatus.textContent = "Ajustement en cours...";
  try {
    const points = Number(adminKafpointsAmount.value);
    const result = await adminControlApi("adjust-kafpoints", { member: adminKafpointsMember.value, points, reason: adminKafpointsReason.value });
    renderAdminControl(result.dashboard);
    adminKafpointsAdjustStatus.textContent = `${points > 0 ? "+" : ""}${points} KP appliqués et inscrits dans l’audit.`;
    adminKafpointsAmount.value = "";
    adminKafpointsReason.value = "";
  } catch (error) {
    adminKafpointsAdjustStatus.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});

setAdminKafmillionPersonalBonusDefaults();

adminKafmillionPersonalBonusForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submit = adminKafmillionPersonalBonusForm.querySelector("[type='submit']");
  submit.disabled = true;
  adminKafmillionPersonalBonusStatus.textContent = "Attribution en cours...";
  try {
    const result = await adminControlApi("grant-kafmillion-personal-bonus", {
      members: adminKafmillionPersonalBonusMembers.value,
      games: Number(adminKafmillionPersonalBonusGames.value),
      endsAt: new Date(`${adminKafmillionPersonalBonusExpires.value}T23:59:59`).toISOString(),
      reason: adminKafmillionPersonalBonusReason.value,
    });
    const count = Number(result.recipients?.length || 0);
    adminKafmillionPersonalBonusMembers.value = "";
    adminKafmillionPersonalBonusGames.value = "1";
    adminKafmillionPersonalBonusReason.value = "";
    adminKafmillionPersonalBonusExpires.value = "";
    setAdminKafmillionPersonalBonusDefaults();
    renderAdminControl(result.dashboard);
    adminKafmillionPersonalBonusStatus.textContent = `${Number(result.games || 0)} partie(s) attribuée(s) à ${count} membre(s), jusqu’au ${adminControlDate(result.endsAt)}. L’attribution apparaît ci-dessous.`;
  } catch (error) {
    adminKafmillionPersonalBonusStatus.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});

adminNotificationForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const { inApp, sendPush } = adminNotificationChannels();
  const confirmation = inApp
    ? "Programmer l’annonce et envoyer aussi le push maintenant ?"
    : "Envoyer cette notification push maintenant, sans créer d’annonce dans l’application ?";
  if (sendPush && !window.confirm(confirmation)) return;
  const submit = adminNotificationForm.querySelector("[type='submit']");
  submit.disabled = true;
  adminNotificationStatus.textContent = sendPush ? (inApp ? "Programmation et diffusion en cours..." : "Envoi du push en cours...") : "Programmation en cours...";
  try {
    const now = new Date();
    const result = await adminControlApi("create-announcement", {
      ...standaloneAnnouncementPayload(),
      inApp,
      sendPush,
      startsAt: inApp ? new Date(adminNotificationStart.value).toISOString() : now.toISOString(),
      endsAt: inApp ? new Date(adminNotificationEnd.value).toISOString() : new Date(now.getTime() + 86400000).toISOString(),
    });
    renderAdminControl(result.dashboard);
    adminNotificationStatus.textContent = sendPush
      ? `${inApp ? "Annonce programmée · " : "Push envoyé · "}${Number(result.delivered || 0)} appareil(s) notifié(s) sur ${Number(result.recipients || 0)} membre(s).`
      : "Annonce in-app programmée sur le site, Android et iOS.";
    adminNotificationTitle.value = "";
    adminNotificationMessage.value = "";
    if (adminNotificationImage) adminNotificationImage.value = "";
    if (adminNotificationChannel) adminNotificationChannel.value = "in_app";
    setAdminAnnouncementDefaults();
    syncAdminNotificationChannel();
  } catch (error) {
    adminNotificationStatus.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});

adminEnter.addEventListener("click", async () => {
  adminEnter.disabled = true;
  adminEnter.textContent = "Konnection...";
  adminUsername = adminUser.value.trim();
  adminPassword = adminPass.value;

  try {
    if (document.documentElement.classList.contains("app-admin-mode")) {
      const enrollment = await fetch("/api/admin-session", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ username: adminUsername, password: adminPassword }),
      });
      if (!enrollment.ok) {
        const data = await enrollment.json().catch(() => ({}));
        adminError.textContent = data.error || "Association du compte Luigi impossible.";
        return;
      }
      adminPass.value = "";
      adminError.textContent = "";
      document.querySelector("#adminAppGate").hidden = true;
      window.ImmigreAdminUnlock();
      return;
    }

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
      adminPass.value = "";
      adminError.textContent = "";
      unlockAdmin();
      window.dispatchEvent(new CustomEvent("immigre:admin-authenticated", {
        detail: { username: adminUsername, password: adminPassword },
      }));
      return;
    }

    adminError.textContent = "Identifiant ou mot de passe incorrect.";
  } catch {
    adminError.textContent = "Konnection admin impossible pour le moment.";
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
    adminError.textContent = "Sauvegarde impossible. Vérifie le mot de passe ou la konfiguration Cloudflare.";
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
    adminError.textContent = "Reset impossible. Vérifie le mot de passe ou la konfiguration Cloudflare.";
  } finally {
    adminReset.disabled = false;
  }
});

adminScoreRefresh.addEventListener("click", () => {
  loadScoreboard();
});

scoreboardRefresh?.addEventListener("click", () => {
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

adminKafblindtestReset?.addEventListener("click", async () => {
  if (!window.confirm("Remettre à zéro uniquement le classement du Kafblindtest ?")) return;
  adminKafblindtestReset.disabled = true;
  if (adminKafblindtestStatus) adminKafblindtestStatus.textContent = "Reset en cours...";
  try {
    await communityApi({ action: "admin-reset-blindtest", adminUsername, adminPassword });
    if (adminKafblindtestStatus) adminKafblindtestStatus.textContent = "Classement Kafblindtest remis à zéro.";
  } catch (error) {
    if (adminKafblindtestStatus) adminKafblindtestStatus.textContent = error.message || "Reset impossible.";
  } finally {
    adminKafblindtestReset.disabled = false;
  }
});

adminKafmillionReset?.addEventListener("click", async () => {
  if (!window.confirm("Supprimer toutes les parties, le classement et les Kafpoints gagnés avec Qui veut gagner des Kafpoints ? Cette action est définitive.")) return;
  adminKafmillionReset.disabled = true;
  if (adminKafmillionStatus) adminKafmillionStatus.textContent = "Reset en cours...";
  try {
    const response = await communityApi({ action: "admin-reset-kafmillion", adminUsername, adminPassword });
    const reset = response.reset || {};
    if (adminKafmillionStatus) adminKafmillionStatus.textContent = `${reset.runs || 0} partie(s), ${reset.rewards || 0} récompense(s) et les limites de récompense ont été supprimées.`;
  } catch (error) {
    if (adminKafmillionStatus) adminKafmillionStatus.textContent = error.message || "Reset impossible.";
  } finally {
    adminKafmillionReset.disabled = false;
  }
});

// Start track navigation on the first touch. Mobile browsers treat the
// pointer event as the user's media gesture; waiting for the later click
// event can make SoundCloud require a second tap.
document.addEventListener("pointerdown", (event) => {
  if (event.pointerType !== "touch" && event.pointerType !== "pen") {
    return;
  }

  const playButton = event.target.closest("[data-play-track]");
  if (!playButton) {
    return;
  }

  playButton.dataset.pointerHandledAt = String(Date.now());
  playTrackFromButton(playButton);
}, { capture: true, passive: true });

document.addEventListener("click", (event) => {
  const socialEmoteClose = event.target.closest("[data-social-emote-close]");
  if (socialEmoteClose) {
    closeSocialEmotePicker({ restoreFocus: !socialEmoteClose.classList.contains("social-emote-picker-backdrop") });
    return;
  }

  const socialEmoteOpen = event.target.closest("[data-social-emote-open]");
  if (socialEmoteOpen) {
    const form = socialEmoteOpen.closest("form");
    openSocialEmotePicker(form?.querySelector("textarea, input[name='body']") || socialPostBody);
    return;
  }

  const socialEmoteCategoryButton = event.target.closest("[data-social-emote-category]");
  if (socialEmoteCategoryButton) {
    socialEmoteCategory = socialEmoteCategoryButton.dataset.socialEmoteCategory || "kafka";
    socialEmoteSearchTerm = "";
    if (socialEmoteSearch) socialEmoteSearch.value = "";
    renderSocialEmotePicker();
    return;
  }

  const socialEmoteButton = event.target.closest("[data-social-emote-code]");
  if (socialEmoteButton) {
    insertSocialEmote(socialEmoteButton.dataset.socialEmoteCode || "");
    closeSocialEmotePicker();
    return;
  }

  const socialMediaClose = event.target.closest("[data-social-media-close]");
  if (socialMediaClose) {
    closeSocialMediaLightbox();
    return;
  }

  const socialMediaOpen = event.target.closest("[data-social-media-open]");
  if (socialMediaOpen) {
    openSocialMediaLightbox(socialMediaOpen.dataset.socialMediaOpen || "");
    return;
  }

  const removeSocialCommentMedia = event.target.closest("[data-remove-social-comment-media]");
  if (removeSocialCommentMedia) {
    const form = removeSocialCommentMedia.closest(".social-comment-form");
    socialCommentMediaByForm.delete(form);
    const preview = form?.querySelector(".social-comment-media-preview");
    if (preview) { preview.hidden = true; preview.innerHTML = ""; }
    return;
  }

  const socialMentionButton = event.target.closest("[data-social-mention-select]");
  if (socialMentionButton) {
    selectSocialMention(socialMentionButton.dataset.socialMentionSelect || "");
    return;
  }

  const socialMentionProfileButton = event.target.closest("[data-social-mention-profile]");
  if (socialMentionProfileButton) {
    openSocialMentionProfile(socialMentionProfileButton.dataset.socialMentionProfile || "");
    return;
  }

  const socialNotification = event.target.closest("[data-social-notification]");
  if (socialNotification) {
    const notificationId = socialNotification.dataset.socialNotification;
    const postId = socialNotification.dataset.socialNotificationPost;
    void markSocialNotificationsRead(notificationId);
    if (postId) {
      const post = [...document.querySelectorAll("[data-social-post]")].find((item) => item.dataset.socialPost === postId);
      post?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    return;
  }

  const socialLikeButton = event.target.closest("[data-social-like]");
  if (socialLikeButton) {
    toggleSocialPostAction("toggle-post-like", socialLikeButton.dataset.socialLike);
    return;
  }

  const socialPollVotersButton = event.target.closest("[data-social-poll-voters]");
  if (socialPollVotersButton) {
    const poll = socialPollVotersButton.closest(".social-poll");
    const panel = poll?.querySelector("[data-social-poll-voters-panel]");
    if (panel) {
      panel.hidden = !panel.hidden;
      socialPollVotersButton.textContent = panel.hidden ? "Voir qui a voté" : "Masquer les votants";
    }
    return;
  }

  const socialRepostButton = event.target.closest("[data-social-repost]");
  if (socialRepostButton) {
    toggleSocialPostAction("toggle-post-repost", socialRepostButton.dataset.socialRepost);
    return;
  }

  const socialReactionButton = event.target.closest("[data-social-reaction]");
  if (socialReactionButton) {
    toggleSocialPostAction("toggle-post-reaction", socialReactionButton.dataset.socialReaction, {
      reaction: socialReactionButton.dataset.socialReactionType,
    });
    return;
  }

  const socialBookmarkButton = event.target.closest("[data-social-bookmark]");
  if (socialBookmarkButton) {
    toggleSocialPostAction("toggle-post-bookmark", socialBookmarkButton.dataset.socialBookmark);
    return;
  }

  const socialPinButton = event.target.closest("[data-social-pin]");
  if (socialPinButton) {
    toggleSocialPostAction("toggle-pin-post", socialPinButton.dataset.socialPin);
    return;
  }

  const socialPollButton = event.target.closest("[data-social-poll-vote]");
  if (socialPollButton) {
    toggleSocialPostAction("vote-poll", socialPollButton.dataset.socialPollVote, {
      optionIndex: Number(socialPollButton.dataset.socialPollOption),
    });
    return;
  }

  const socialReplyButton = event.target.closest("[data-social-reply-comment]");
  if (socialReplyButton) {
    if (!communityUser) {
      openAccountAuth("login");
      return;
    }
    const replyForm = document.getElementById(socialReplyButton.dataset.socialReplyForm);
    replyForm?.classList.toggle("is-hidden");
    if (!replyForm?.classList.contains("is-hidden")) {
      replyForm.querySelector("input")?.focus();
    }
    return;
  }

  const socialDeleteButton = event.target.closest("[data-social-delete]");
  if (socialDeleteButton) {
    if (!communityUser) {
      openAccountAuth("login");
      return;
    }
    if (!window.confirm("Supprimer ce post ?")) {
      return;
    }
    socialDeleteButton.disabled = true;
    communityApi({ action: "delete-post", postId: socialDeleteButton.dataset.socialDelete })
      .then((data) => {
        socialPosts = Array.isArray(data.posts) ? data.posts : socialPosts;
        renderSocialFeed();
      })
      .catch((error) => window.alert(error.message));
    return;
  }

  const socialCommentsButton = event.target.closest("[data-social-comments-toggle]");
  if (socialCommentsButton) {
    const details = socialCommentsButton.closest(".social-post")?.querySelector(".social-comments");
    if (details) {
      details.open = true;
      details.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    return;
  }

  const socialCommentReactionButton = event.target.closest("[data-social-comment-reaction]");
  if (socialCommentReactionButton) {
    toggleSocialPostAction("toggle-comment-reaction", socialCommentReactionButton.dataset.socialCommentReaction, {
      commentId: socialCommentReactionButton.dataset.socialCommentReaction,
      reaction: socialCommentReactionButton.dataset.socialCommentReactionType,
    });
    return;
  }

  if (event.target.closest("[data-social-login-action]")) {
    openAccountAuth("login");
    return;
  }

  const featuredButton = event.target.closest("[data-admin-featured-playlist]");
  if (featuredButton) {
    featuredButton.disabled = true;
    communityApi({
      action: "admin-set-featured",
      adminUsername,
      adminPassword,
      playlistId: featuredButton.dataset.adminFeaturedPlaylist,
      featured: featuredButton.dataset.featured !== "true",
    }).then((data) => {
      adminCommunityPlaylists = Array.isArray(data.playlists) ? data.playlists : [];
      renderAdminCommunityPlaylists();
    }).catch((error) => {
      window.alert(error.message);
      featuredButton.disabled = false;
    });
    return;
  }

  if (event.target.closest("[data-community-back-music]")) {
    setPage("music");
    return;
  }

  if (event.target.closest("[data-wrapped-back]")) {
    setPage("account");
    return;
  }

  if (event.target.closest("[data-wrapped-share]")) {
    shareWrapped();
    return;
  }

  if (event.target.closest("[data-community-view-own-profile]")) {
    if (communityUser) {
      navigateToCommunityProfile(communityUser.id);
    } else {
      openAccountAuth("login");
    }
    return;
  }

  const editProfileButton = event.target.closest("[data-community-edit-profile]");
  if (editProfileButton) {
    if (communityProfileForm) {
      communityProfileForm.hidden = !communityProfileForm.hidden;
      editProfileButton.textContent = communityProfileForm.hidden ? "Modifier le profil" : "Fermer l’édition";
      if (!communityProfileForm.hidden) {
        communityProfileDisplayName?.focus();
      }
    }
    return;
  }

  const shareProfileButton = event.target.closest("[data-community-share-profile]");
  if (shareProfileButton) {
    shareCommunityProfile(shareProfileButton.dataset.communityShareProfile);
    return;
  }

  const openPlaylistButton = event.target.closest("[data-community-playlist-open]");
  if (openPlaylistButton) {
    navigateToCommunityPlaylist(openPlaylistButton.dataset.communityPlaylistOpen);
    return;
  }

  const profileButton = event.target.closest("[data-community-profile-id]");
  if (profileButton) {
    navigateToCommunityProfile(profileButton.dataset.communityProfileId, profileButton.dataset.communityProfileUsername);
    return;
  }

  const likeButton = event.target.closest("[data-community-playlist-like]");
  if (likeButton) {
    toggleCommunityReaction(likeButton.dataset.communityPlaylistLike, "like", likeButton);
    return;
  }

  const favoriteButton = event.target.closest("[data-community-playlist-favorite]");
  if (favoriteButton) {
    toggleCommunityReaction(favoriteButton.dataset.communityPlaylistFavorite, "favorite", favoriteButton);
    return;
  }

  const shareButton = event.target.closest("[data-community-share]");
  if (shareButton) {
    shareCommunityPlaylist(shareButton.dataset.communityShare);
    return;
  }

  const commentLoginButton = event.target.closest("[data-community-comment-login]");
  if (commentLoginButton) {
    setPage("account");
    window.setTimeout(() => {
      if (!communityUser) {
        showAccountPageAuth("login");
      }
    }, 80);
    return;
  }

  const commentDeleteButton = event.target.closest("[data-community-comment-delete]");
  if (commentDeleteButton) {
    commentDeleteButton.disabled = true;
    deleteCommunityComment(commentDeleteButton.dataset.communityCommentDelete, commentDeleteButton.dataset.communityCommentPlaylist);
    return;
  }

  const coverClearButton = event.target.closest("[data-community-editor-cover-clear]");
  if (coverClearButton) {
    const editor = coverClearButton.closest(".community-playlist-editor");
    const preview = editor?.querySelector("[data-community-editor-cover-preview]");
    const coverInput = editor?.querySelector("[data-community-editor-cover]");
    if (editor && preview) {
      editor.dataset.coverCleared = "true";
      editor.dataset.pendingCover = "";
      preview.src = communityDefaultCover;
      if (coverInput) {
        coverInput.value = "";
      }
    }
    return;
  }

  const playlistAddButton = event.target.closest("[data-community-playlist-add]");
  if (playlistAddButton) {
    const track = tracks.find((item) => item.id === playlistAddButton.dataset.communityPlaylistAdd);
    if (track) {
      openCommunityPlaylistPicker(track, playlistAddButton);
    }
    return;
  }

  const pickerPlaylistButton = event.target.closest("[data-community-picker-playlist]");
  if (pickerPlaylistButton) {
    addTrackToCommunityPlaylist(pickerPlaylistButton.dataset.communityPickerPlaylist);
    return;
  }

  const publicPlaylistPlayButton = event.target.closest("[data-community-playlist-play]");
  if (publicPlaylistPlayButton) {
    const playlist = communityPlaylists.find((item) => item.id === publicPlaylistPlayButton.dataset.communityPlaylistPlay);
    if (playlist) {
      queueCommunityPlaylist(playlist);
    }
    return;
  }

  const publicPlaylistEditButton = event.target.closest("[data-community-playlist-edit]");
  if (publicPlaylistEditButton) {
    communityPlaylistEditorId = publicPlaylistEditButton.dataset.communityPlaylistEdit;
    renderCommunityEditor();
    communityPlaylistEditor.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  if (event.target.closest("[data-community-editor-close]")) {
    communityPlaylistEditorId = "";
    renderCommunityEditor();
    return;
  }

  const editorRemoveButton = event.target.closest("[data-community-editor-remove]");
  if (editorRemoveButton) {
    const playlist = communityPlaylists.find((item) => item.id === communityPlaylistEditorId);
    if (playlist) {
      playlist.trackIds = playlist.trackIds.filter((id) => id !== editorRemoveButton.dataset.communityEditorRemove);
      renderCommunityEditor();
    }
    return;
  }

  const editorSaveButton = event.target.closest("[data-community-editor-save]");
  if (editorSaveButton) {
    editorSaveButton.disabled = true;
    saveCommunityPlaylist(editorSaveButton.dataset.communityEditorSave)
      .catch((error) => {
        const errorElement = document.querySelector("#communityEditorError");
        if (errorElement) {
          errorElement.textContent = error.message;
        }
      })
      .finally(() => {
        editorSaveButton.disabled = false;
      });
    return;
  }

  const editorDeleteButton = event.target.closest("[data-community-editor-delete]");
  if (editorDeleteButton) {
    if (window.confirm("Supprimer définitivement cette playlist ?")) {
      editorDeleteButton.disabled = true;
      deleteCommunityPlaylist(editorDeleteButton.dataset.communityEditorDelete).catch((error) => {
        const errorElement = document.querySelector("#communityEditorError");
        if (errorElement) {
          errorElement.textContent = error.message;
        }
      });
    }
    return;
  }

  if (communityPlaylistPicker && !event.target.closest("#communityPlaylistPicker")) {
    communityPlaylistPicker.hidden = true;
  }

  const queueAddButton = event.target.closest("[data-queue-add]");
  if (queueAddButton) {
    const track = tracks.find((item) => item.id === queueAddButton.dataset.queueAdd);
    addTrackToPlaybackQueue(track);
    return;
  }

  const queuePlayButton = event.target.closest("[data-queue-play-index]");
  if (queuePlayButton) {
    playQueuedTrack(Number(queuePlayButton.dataset.queuePlayIndex));
    return;
  }

  const queueUpButton = event.target.closest("[data-queue-up]");
  if (queueUpButton) {
    movePlaybackQueueItem(Number(queueUpButton.dataset.queueUp), -1);
    return;
  }

  const queueDownButton = event.target.closest("[data-queue-down]");
  if (queueDownButton) {
    movePlaybackQueueItem(Number(queueDownButton.dataset.queueDown), 1);
    return;
  }

  const queueRemoveButton = event.target.closest("[data-queue-remove]");
  if (queueRemoveButton) {
    removePlaybackQueueItem(Number(queueRemoveButton.dataset.queueRemove));
    return;
  }

  const playButton = event.target.closest("[data-play-track]");

  if (playButton) {
    const pointerHandledAt = Number(playButton.dataset.pointerHandledAt || 0);
    if (pointerHandledAt && Date.now() - pointerHandledAt < 1200) {
      delete playButton.dataset.pointerHandledAt;
      return;
    }
    playTrackFromButton(playButton);
  }

  const toggleButton = event.target.closest("[data-clip-toggle]");
  if (toggleButton) {
    void toggleClipPlayback(toggleButton.closest(".clip-slot"), toggleButton);
  }

  const soundButton = event.target.closest("[data-clip-sound]");
  if (soundButton) {
    void toggleClipSound(soundButton.closest(".clip-slot"));
  }

  if (event.target.closest("#clipPrevious")) {
    navigateClip(-1);
    return;
  }

  if (event.target.closest("#clipNext")) {
    navigateClip(1);
    return;
  }

  if (event.target.closest("#gameStart")) {
    startGame();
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

document.addEventListener("keydown", (event) => {
  const clipDirection = event.key === "ArrowUp" || event.key === "PageUp"
    ? -1
    : event.key === "ArrowDown" || event.key === "PageDown"
      ? 1
      : 0;
  const editing = event.target.closest?.("input, textarea, select, button, [contenteditable='true']");
  if (clipDirection && document.body.dataset.page === "clips" && !editing && !event.altKey && !event.ctrlKey && !event.metaKey) {
    event.preventDefault();
    navigateClip(clipDirection);
    return;
  }
  if (event.key === "Escape" && socialEmotePicker && !socialEmotePicker.hidden) {
    closeSocialEmotePicker();
    return;
  }
  if (event.key === "Escape" && socialMediaLightbox && !socialMediaLightbox.hidden) {
    closeSocialMediaLightbox();
    return;
  }
  if ((event.key === "Enter" || event.key === " ") && event.target.matches?.("[data-social-media-open]")) {
    event.preventDefault();
    openSocialMediaLightbox(event.target.dataset.socialMediaOpen || "");
  }
});

document.addEventListener("pointerover", (event) => {
  const mention = event.target.closest?.("[data-social-mention-profile]");
  if (mention && !mention.contains(event.relatedTarget)) {
    void showSocialMentionProfile(mention);
  }
});

document.addEventListener("pointerout", (event) => {
  const mention = event.target.closest?.("[data-social-mention-profile]");
  if (mention && !mention.contains(event.relatedTarget)) {
    scheduleSocialMentionProfileHide();
  }
});

document.addEventListener("focusin", (event) => {
  const mention = event.target.closest?.("[data-social-mention-profile]");
  if (mention) {
    void showSocialMentionProfile(mention);
  }
});

document.addEventListener("focusout", (event) => {
  const mention = event.target.closest?.("[data-social-mention-profile]");
  if (mention && !mention.contains(event.relatedTarget)) {
    scheduleSocialMentionProfileHide();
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
    clipSlots.forEach(applyClipSlotVolume);
    syncAllClipSoundControls();
  }

  const soundCloudInput = event.target.closest("[data-soundcloud-volume]");
  if (soundCloudInput) {
    updateSoundCloudVolumeFromInput(soundCloudInput);
  }
});

document.addEventListener("change", async (event) => {
  const profileAvatarInput = event.target.closest("[data-community-profile-avatar]");
  if (profileAvatarInput) {
    const file = profileAvatarInput.files?.[0];
    if (!file) {
      return;
    }
    try {
      profileAvatarInput.dataset.coverValue = await resizeCommunityCover(file);
      communityProfilePreview.src = profileAvatarInput.dataset.coverValue;
    } catch (error) {
      profileAvatarInput.value = "";
      profileAvatarInput.dataset.coverValue = "";
      communityProfileError.textContent = error.message;
    }
    return;
  }

  const createCoverInput = event.target.closest("[data-community-create-cover]");
  if (createCoverInput) {
    const file = createCoverInput.files?.[0];
    if (!file) {
      return;
    }
    try {
      createCoverInput.dataset.coverValue = await resizeCommunityCover(file);
      if (communityCreateCoverPreview) {
        communityCreateCoverPreview.src = createCoverInput.dataset.coverValue;
      }
    } catch (error) {
      createCoverInput.value = "";
      createCoverInput.dataset.coverValue = "";
      window.alert(error.message);
    }
    return;
  }

  const coverInput = event.target.closest("[data-community-editor-cover]");
  if (!coverInput) {
    return;
  }
  const editor = coverInput.closest(".community-playlist-editor");
  const preview = editor?.querySelector("[data-community-editor-cover-preview]");
  const file = coverInput.files?.[0];
  if (!editor || !preview || !file) {
    return;
  }
  try {
    const coverUrl = await resizeCommunityCover(file);
    preview.src = coverUrl;
    editor.dataset.coverCleared = "false";
    editor.dataset.pendingCover = coverUrl;
  } catch (error) {
    coverInput.value = "";
    const errorElement = editor.querySelector("#communityEditorError");
    if (errorElement) {
      errorElement.textContent = error.message;
    }
  }
});

document.addEventListener("submit", async (event) => {
  const socialCommentForm = event.target.closest("[data-social-comment-form]");
  if (socialCommentForm) {
    event.preventDefault();
    await submitSocialComment(socialCommentForm);
    return;
  }

  if (event.target.matches("#communityProfileForm")) {
    await saveCommunityProfile(event);
    return;
  }

  const commentForm = event.target.closest("[data-community-comment-form]");
  if (commentForm) {
    event.preventDefault();
    await submitCommunityComment(commentForm);
    return;
  }

  if (!event.target.matches("#scoreSubmitForm")) {
    return;
  }

  event.preventDefault();
  const pseudoInput = event.target.querySelector("#scorePseudo");
  const submitButton = event.target.querySelector("button[type='submit']");
  const pseudo = pseudoInput.value.trim();

  submitButton.disabled = true;
  submitButton.textContent = "Envoi...";

  try {
    const result = await submitScore(pseudo, lastGameScore);
    localStorage.setItem("immigre-score-pseudo", pseudo);
    renderGameOver();
    const note = gameOverlay.querySelector(".score-submit-note");
    if (note) {
      note.textContent = result.accepted
        ? "Score enregistré."
        : `Score non enregistré : ton meilleur score avec ce pseudo est ${result.previous.score}.`;
    }
  } catch {
    submitButton.disabled = false;
    submitButton.textContent = "Envoyer le score";
    const note = gameOverlay.querySelector(".score-submit-note");
    if (note) {
      note.textContent = "Impossible d'envoyer le score pour le moment.";
    }
  }
});

emptyCart.addEventListener("click", () => {
  cart = [];
  updateCart();
  document.querySelectorAll(".fake-buy").forEach((button) => {
    button.textContent = "Kommander";
  });
});

function showClipTitle(slot) {
  window.clearTimeout(clipTitleTimer);
  slot.classList.add("show-copy");
  clipTitleTimer = window.setTimeout(() => {
    slot.classList.remove("show-copy");
  }, 1400);
}

function updateClipDeckNavigation(slot) {
  const index = clipSlotList.indexOf(slot);
  if (index < 0) return;
  const title = slot.dataset.clipTitle || `Klip ${index + 1}`;
  if (clipDeckPosition) clipDeckPosition.textContent = `${index + 1} / ${clipSlotList.length}`;
  if (clipDeckTitle) clipDeckTitle.textContent = title;
  if (clipPrevious) {
    clipPrevious.disabled = index === 0;
    clipPrevious.setAttribute("aria-label", index === 0 ? "Premier Klip" : `Klip précédent : ${clipSlotList[index - 1].dataset.clipTitle || index}`);
  }
  if (clipNext) {
    clipNext.disabled = index === clipSlotList.length - 1;
    clipNext.setAttribute("aria-label", index === clipSlotList.length - 1 ? "Dernier Klip" : `Klip suivant : ${clipSlotList[index + 1].dataset.clipTitle || index + 2}`);
  }
}

function navigateClip(direction) {
  if (document.body.dataset.page !== "clips") return;
  const currentIndex = Math.max(0, clipSlotList.indexOf(activeClipSlot));
  const nextIndex = Math.min(clipSlotList.length - 1, Math.max(0, currentIndex + direction));
  const nextSlot = clipSlotList[nextIndex];
  if (!nextSlot || nextSlot === activeClipSlot) return;
  nextSlot.scrollIntoView({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    block: "start",
  });
  activateClip(nextSlot);
}

function stopAllClips() {
  clipSlots.forEach((slot) => {
    const video = slot.querySelector("video.clip-player");
    slot.classList.remove("active", "show-copy");
    if (video) {
      unloadClipVideo(video);
    }
    releaseClipYouTubePlayer(slot);
  });
  activeClipSlot = null;
}

function activateClip(slot) {
  if (!slot || activeClipSlot === slot) {
    return;
  }

  const activeIndex = clipSlotList.indexOf(slot);
  clipSlots.forEach((item, itemIndex) => {
    const video = item.querySelector("video.clip-player");
    const youtube = clipYouTubePlayer(item);
    const toggle = item.querySelector("[data-clip-toggle]");
    const volume = item.querySelector("[data-clip-volume]");
    const active = item === slot;

    if (active) {
      item.classList.add("active");
      if (video) {
        loadClipVideo(video);
        applyClipVolume(video);
        video.play().catch(() => {
          video.muted = true;
          video.play().catch(() => {});
          const sound = item.querySelector("[data-clip-sound]");
          if (sound) sound.textContent = "Son";
        });
      } else if (item.dataset.clipYoutubeId) {
        void ensureClipYouTubePlayer(item).then((player) => playYouTubeClip(item, player));
      }
      if (toggle) toggle.textContent = "Pause";
      if (volume) volume.value = Math.round(clipVolume * 100);
      updateClipSoundControl(item);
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
      window.clearTimeout(clipYouTubePlayers.get(item)?.autoplayTimer);
      youtube?.stopVideo?.();
      if (itemIndex !== activeIndex) {
        releaseClipYouTubePlayer(item);
      }
      if (toggle) toggle.textContent = "Play";
    }
  });

  activeClipSlot = slot;
  updateClipDeckNavigation(slot);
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
    () => {
      if (clipObserverFrame || !document.querySelector("#clipsPage.active")) {
        return;
      }
      clipObserverFrame = window.requestAnimationFrame(() => {
        clipObserverFrame = null;
        updateActiveClips();
      });
    },
    {
      threshold: [0.55, 0.7],
    }
  );

  clipSlots.forEach((slot) => clipObserver.observe(slot));
}

setupClipObserver();
window.addEventListener("popstate", () => {
  syncPageFromLocation();
});

function handleGameOrientationChange() {
  window.setTimeout(() => {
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
setNightMode(localStorage.getItem("immigre-night-mode") === "true");
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    const hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadController || sessionStorage.getItem("immigre-site-worker-v20-reloaded") === "1") return;
      sessionStorage.setItem("immigre-site-worker-v20-reloaded", "1");
      window.location.reload();
    }, { once: true });
    navigator.serviceWorker.register("/site-sw.js?v=23", { scope: "/" }).catch(() => {});
  }, { once: true });
}
loadPlaybackQueue();
loadListeningHistory();
hydrateTracksFromBrowserCache();
renderWebDailyKafmusic();
window.setInterval(() => {
  if (dailyKafmusicDay !== webGameDay()) {
    renderWebDailyKafmusic();
    void loadWebDailyKafmusicStatus();
  }
}, 60000);
renderPlaybackQueue();
updateHeroStats(true);
loadDynamicTracks().catch(() => {
  updateHeroStats();
});
void loadDynamicAlbums();
updatePaymentMethod();
updatePaymentChecks();
loadProducts();
loadScoreboard();
loadCommunityData();
setupHomeInstallChoices();
maybeOpenSocialAppAnnouncement();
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

function syncPageFromLocation() {
  if (window.location.pathname.replace(/\/$/, "") === "/social-app/admin") {
    setPage("admin");
    return;
  }
  const parts = window.location.pathname.split("/").filter(Boolean).map((part) => decodeURIComponent(part));
  if (parts[0] === "playlist" && parts[1]) {
    activePlaylistId = parts[1];
    activeProfileId = "";
    activeProfileUsername = "";
    setPage("playlist");
    return;
  }
  if (parts[0] === "profile" && parts[1]) {
    activeProfileId = parts[1];
    activeProfileUsername = "";
    activePlaylistId = "";
    setPage("profile");
    return;
  }
  activePlaylistId = "";
  activeProfileId = "";
  activeProfileUsername = "";
  setPage(parts[0] || "home");
}

function showKafpointsBetaAnnouncement() {
  if (document.documentElement.classList.contains("app-admin-mode")) return;
  const key = "immigre-release-2.0-v2-seen";
  if (localStorage.getItem(key) === "1" || document.querySelector(".release-128-modal")) return;
  const blockingModal = document.querySelector("#accountWelcomeModal:not([hidden]), #socialAppAnnouncement:not([hidden]), #activityConsentModal:not([hidden]), #dailyVoteModal:not([hidden])");
  if (blockingModal) {
    window.setTimeout(showKafpointsBetaAnnouncement, 900);
    return;
  }
  const modal = document.createElement("section");
  modal.className = "release-128-modal";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.innerHTML = `<div class="release-128-card"><img class="release-v2-celebration" src="/assets/announcements/immigre-app-v2-celebration.png" alt="Célébration de la V2 d’Immigré App" /><small>IMMIGRÉ APP · VERSION 2.0 · LA V2 OFFICIELLE</small><h2>Il s’en est passé des choses depuis la V1.2.8… 👀</h2><p>L’accueil, la musique, le Social, les jeux, les profils et toute l’expérience de la Kommu ont bien évolué.</p><a class="button primary" href="/social-app/?patch-notes=v2" data-release-v2-patch>Voir le patch complet depuis la V1.2.8</a><button class="release-128-later" type="button" data-release-close>Plus tard</button></div>`;
  document.body.appendChild(modal);
  const close = () => { localStorage.setItem(key, "1"); modal.classList.add("is-closing"); setTimeout(() => modal.remove(), 260); };
  modal.querySelector("[data-release-close]").addEventListener("click", close);
  modal.querySelector("[data-release-v2-patch]").addEventListener("click", close);
}

void loadSocialEmoteCatalogs();
syncPageFromLocation();
setupMediaSession();
window.addEventListener("keydown", handleMediaKeydown);
window.setTimeout(showKafpointsBetaAnnouncement, 1700);


