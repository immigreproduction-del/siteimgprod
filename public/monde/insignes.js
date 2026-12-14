// Insignes du bureau. Les aplats, reflets et traits restent nets à tous les zooms.
(() => {
  "use strict";
  if (!document.documentElement.classList.contains("kafapp")) return;
  const ink = "#2a1438", gold = "#ffc945", milk = "#fff1bd", berry = "#ff577e", sky = "#65deef";
  const path = (d, fill="none", stroke=ink, w=2) => '<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
  const spot = (x,y,r,fill,stroke=ink,w=2) => '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
  const line = (d, color=ink, w=2) => path(d,"none",color,w);
  const gleam = d => line(d,"#fff9e0",1.9);
  const star = (x,y,r,fill=gold) => '<g transform="translate('+x+' '+y+') scale('+r/10+')">'+path("M0 -10 3 -4 10 -3 5 2 6 9 0 6 -6 9 -5 2 -10 -3 -3 -4Z",fill)+'</g>';
  const friend = (x,y,fill) => '<g transform="translate('+x+' '+y+')">'+path("M-9 5Q-11-8 0-9Q10-8 9 5Q7 12 0 11Q-8 11-9 5Z",fill)+line("M-4 -1v2m7-2v2m-5 3q2 2 4 0")+gleam("M-6-4l2-1")+'</g>';
  const icons = {
    plan:path("M3 9 12 4 22 8 32 4 34 27 23 32 13 28 3 33Z",milk)+path("M13 6 22 9 23 30 13 27Z","#ebb976","none")+path("M5 23 10 17 14 20 21 15 25 19 32 15 32 26 23 30 13 26 5 30Z","#83dc90","none")+line("M12 5l1 22m9-18 1 21",ink,1.3)+line("M7 25l2-2m4 0 2 1m3-1 1-2","#ae3959")+path("M24 21Q10 7 24 3Q38 7 24 21Z",berry)+spot(24,10,2.7,milk,ink,1.5),
    friends:friend(23,14,sky)+friend(12,21,"#ff98ba")+star(29,26,6),
    bag:line("M12 9Q13 0 21 4L24 9",ink,4)+path("M6 17Q5 7 16 7H22Q31 7 31 16V28Q31 33 25 33H10Q4 32 5 27Z","#cc653a")+path("M5 16Q4 7 15 7H22Q30 7 31 16L20 21H14Z",gold)+path("M10 24H26V30H10Z","#ffac55")+path("M15 16H21V23H15Z",milk)+gleam("M10 12l4-2"),
    book:path("M6 6 26 3 31 6V31L10 34Q4 34 4 29V10Z","#6c3e97")+path("M7 6 28 3V26L8 29Q4 29 4 32V10Q4 7 7 6Z","#e75362")+path("M8 29 28 26 31 30 10 33Q4 34 5 31Z",milk)+line("M10 7v20","#ffaf63",2.5)+star(19,16,7)+path("M19 28 24 27 24 35 21 33 19 35Z",sky,ink,1.2),
    camera:path("M3 13Q3 9 7 9H11L14 5H23L26 9H30Q34 9 34 13V27Q34 31 30 31H6Q3 31 3 27Z","#b89cfa")+path("M4 13H33V19H4Z",milk,"none")+spot(18,20,9,gold)+spot(18,20,6,"#493782")+spot(16,18,2,sky,"none")+spot(29,13,2,berry,ink,1.4),
    look:path("M4 9 12 4Q18 13 24 4L33 10 30 19 26 17 28 31Q18 35 8 31L10 17 5 19 2 11Z","#63d9ca")+path("M11 5Q18 16 25 5L22 4Q18 10 14 4Z",milk,ink,1.5)+line("M10 28q8 2 16 0","#258f97",2.7)+star(18,20,6,milk)+gleam("M6 12l3-2"),
    missions:path("M5 8Q5 4 9 4H31Q26 7 28 14V27Q28 32 23 32H3Q9 30 7 20Z",milk)+path("M9 4Q4 4 4 10H11Q10 4 15 4Z","#efa554")+path("M4 32Q8 31 7 26H23Q21 31 25 32Z","#f0ab54")+line("M13 12h10M13 16h6M13 20h4","#985535",1.7)+spot(26,23,7,berry)+path("M23 23l2 2 4-5","none",milk,2.2),
    sun:line("M18 2v3m0 26v3M2 18h3m26 0h3M7 7l2 2m18 18 2 2M7 29l2-2M27 9l2-2",gold,3.8)+spot(18,18,10,gold)+gleam("M12 15q1-3 5-4")+line("M14 18v1m8-1v1m-6 3q2 2 4 0",ink,1.7),
    moon:path("M21 3C10 2 3 11 4 21C6 34 25 39 33 21C20 26 13 12 21 3Z",milk)+star(27,10,6)+spot(11,23,2,"#f2b549","none"),
    winter:path("M6 21 14 13H9L18 2 27 13H22L31 21H25L34 30H2L11 21Z","#32c6a9")+line("M7 25q9 3 20-7M12 14l10 3",milk)+spot(12,21,2.4,berry)+spot(22,25,2.4,gold)+star(18,6,6),
    chat:path("M3 15Q4 5 18 5T33 17Q33 28 20 28H16L8 34 9 26Q3 24 3 15Z",sky)+line("M10 14h15M10 19h8",ink,2.5)+gleam("M8 11l4-2"),
    sound:path("M4 13h7l9-8v26l-9-8H4Z","#b994fa")+line("M24 12q5 6 0 12m4-16q9 10 0 20",milk,3)+gleam("M8 16h3"),
    music:path("M13 24V9L30 4V24H26V13L17 16V26Z",gold)+spot(11,26,6,berry)+spot(25,24,5.5,sky)+gleam("M8 25l2-1m13-1 2-1"),
    settings:path("M14 3H22L23 8 27 10 31 9 34 15 30 19 30 22 32 26 26 31 22 28 19 29 16 34 9 31 9 26 6 23 2 22 3 14 8 13 10 10 9 6Z","#b4a3fd")+spot(18,18,7,milk)+spot(18,18,4,"#604295","none")+gleam("M8 17l3-4"),
    more:spot(7,18,3.5,milk)+spot(18,18,3.5,milk)+spot(29,18,3.5,milk),
    trophy:path("M10 8H2Q2 21 15 20H21Q34 21 34 8H26V12H30Q29 16 24 16H12Q7 16 6 12H10Z",gold)+path("M9 5H27L26 14Q25 21 20 22V26H25V30H11V26H16V22Q10 20 10 14Z",gold)+star(18,13,5,milk)+path("M9 28H27V33H9Z","#ed8653"),
    wheel:spot(18,18,13,"#af89fa")+spot(18,18,7,gold)+spot(18,5,4,berry)+spot(30,18,4,sky)+spot(18,31,4,"#8cf594")+spot(5,18,4,milk),
    food:path("M4 16Q4 5 18 5T32 16Z",gold)+path("M3 17H33V22H3Z","#7cce60")+path("M4 23H32Q32 31 26 31H10Q4 31 4 23Z","#ffa441")+gleam("M12 10l1-1m7 4 1-1"),
    water:path("M18 3Q32 18 30 23Q28 34 17 33Q5 32 6 21Q6 16 18 3Z",sky)+gleam("M11 21q0-3 4-7"),
  };
  window.KafInsigne = name => '<svg class="km-ink" viewBox="0 0 36 36" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[name]+'</svg>';
})();
