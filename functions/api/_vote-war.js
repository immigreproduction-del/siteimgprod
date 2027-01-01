// La guerre des teams (keur keur contre ouin ouin) : le bilan d'une année de votes du jour, pour le film de fin d'année.
//
// `released: false` : seul Luigi voit le film, et les scores continuent comme avant.
// `released: true`  : tout le monde voit le film, et le classement des teams repart de zéro au 1er janvier suivant.
// Aucun vote n'est jamais effacé : le nouveau classement compte simplement à partir de la nouvelle année.
export const VOTE_WAR = { year: 2026, released: false };

const PREVIEW_USERS = new Set(["luigi"]);

export function canSeeVoteWar(user, war = VOTE_WAR) {
  return Boolean(user) && (war.released || PREVIEW_USERS.has(String(user.username || "").trim().toLowerCase()));
}

// Premier jour compté dans le classement affiché ("" = depuis toujours).
export function voteSeasonStart(war = VOTE_WAR) {
  return war.released ? `${war.year + 1}-01-01` : "";
}

const campOf = (keur, ouin) => (keur > ouin ? "keur" : ouin > keur ? "ouin" : "tie");
const dayNumber = (day) => Math.round(Date.parse(`${day}T12:00:00Z`) / 86_400_000);

// rows : { vote_day, choice, user_id, name, avatar }, dans l'ordre des jours.
export function summarizeVoteWar(rows, viewerId = "", year = VOTE_WAR.year) {
  const days = new Map();
  const people = new Map();
  for (const row of rows) {
    if (row.choice !== "keur" && row.choice !== "ouin") continue;
    if (!days.has(row.vote_day)) days.set(row.vote_day, { keur: 0, ouin: 0 });
    days.get(row.vote_day)[row.choice] += 1;
    if (!row.name) continue;
    if (!people.has(row.user_id)) people.set(row.user_id, { id: row.user_id, name: row.name, avatar: row.avatar || "", keur: 0, ouin: 0, streak: 0, switches: 0, run: 0, lastDay: 0, lastChoice: "" });
    const person = people.get(row.user_id);
    const number = dayNumber(row.vote_day);
    person[row.choice] += 1;
    person.run = number - person.lastDay === 1 ? person.run + 1 : 1;
    person.streak = Math.max(person.streak, person.run);
    if (person.lastChoice && person.lastChoice !== row.choice) person.switches += 1;
    person.lastDay = number;
    person.lastChoice = row.choice;
  }

  const votes = { keur: 0, ouin: 0 };
  const wins = { keur: 0, ouin: 0, ties: 0 };
  let oneVote = 0;
  const timeline = [...days].sort(([a], [b]) => (a < b ? -1 : 1)).map(([day, count]) => {
    const camp = campOf(count.keur, count.ouin);
    votes.keur += count.keur;
    votes.ouin += count.ouin;
    wins[camp === "tie" ? "ties" : camp] += 1;
    if (Math.abs(count.keur - count.ouin) === 1) oneVote += 1;
    return [day, count.keur, count.ouin];
  });

  // À égalité de votes, les membres partagent le même rang.
  const ranking = [...people.values()].map((person) => ({ ...person, votes: person.keur + person.ouin }))
    .sort((a, b) => b.votes - a.votes || b.streak - a.streak || a.name.localeCompare(b.name, "fr"));
  ranking.forEach((person, index) => { person.rank = index && ranking[index - 1].votes === person.votes ? ranking[index - 1].rank : index + 1; });
  const best = (key, minimum, among = ranking) => {
    const top = [...among].sort((a, b) => b[key] - a[key] || b.votes - a.votes)[0];
    return top && top[key] >= minimum ? { ...face(top), value: top[key] } : null;
  };
  // Le champion d'un camp est de préférence un vrai supporter, sauf s'il a voté deux fois moins pour lui que le premier.
  const champion = (camp, rival) => {
    const top = best(camp, 1);
    const fan = best(camp, 1, ranking.filter((person) => person[camp] > person[rival]));
    return fan && fan.value * 2 >= top.value ? fan : top;
  };
  const face = ({ name, avatar }) => ({ name, avatar });
  const record = timeline.reduce((top, entry) => (!top || entry[1] + entry[2] > top[1] + top[2] ? entry : top), null);
  const me = ranking.find((person) => person.id === viewerId);

  return {
    year,
    days: timeline,
    votes,
    wins,
    // Le titre se joue aux jours gagnés ; les votes ne départagent qu'une égalité parfaite.
    winner: campOf(wins.keur, wins.ouin) === "tie" ? campOf(votes.keur, votes.ouin) : campOf(wins.keur, wins.ouin),
    voters: ranking.length,
    oneVote,
    top: ranking.slice(0, 10).map((person) => ({ ...face(person), rank: person.rank, votes: person.votes, keur: person.keur, ouin: person.ouin })),
    champions: { keur: champion("keur", "ouin"), ouin: champion("ouin", "keur") },
    streak: best("streak", 3),
    switcher: best("switches", 3),
    record: record ? { day: record[0], keur: record[1], ouin: record[2] } : null,
    me: me ? { votes: me.votes, keur: me.keur, ouin: me.ouin, rank: me.rank, streak: me.streak } : { votes: 0, keur: 0, ouin: 0, rank: 0, streak: 0 },
  };
}

// avatarColumns / avatarFrom : ceux de community.js, pour ne jamais envoyer une image entière dans la réponse.
export async function voteWar(db, viewerId, { avatarColumns, avatarFrom, year = VOTE_WAR.year }) {
  const result = await db.prepare(`
    SELECT v.vote_day, v.choice, v.user_id, u.username, u.display_name, ${avatarColumns("u")}
    FROM community_daily_votes v
    LEFT JOIN community_users u ON u.id = v.user_id
    WHERE v.vote_day >= ? AND v.vote_day < ?
    ORDER BY v.vote_day ASC
  `).bind(`${year}-01-01`, `${year + 1}-01-01`).all();
  const rows = (result.results || []).map((row) => ({
    vote_day: row.vote_day,
    choice: row.choice,
    user_id: row.user_id,
    name: row.display_name || row.username || "",
    avatar: avatarFrom(row, row.user_id),
  }));
  return summarizeVoteWar(rows, viewerId, year);
}
