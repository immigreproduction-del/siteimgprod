// Local only. Start with IMMIGRE_PREVIEW_V4=1 node scripts/dev-server.mjs.
import { previewApi as basePreview } from "./experience-preview-data.mjs";

const art = [
  "/assets/logos/immigre-production-logo-poster.png",
  "/assets/app-preview/home-evening.webp",
  "/assets/kronikesanciennes/kronikes-1.png",
  "/assets/app-preview/home-night.webp",
  "/assets/app-preview/home-afternoon.webp",
];
const post = (id, body, extra) => ({
  id: "local-" + id, authorId: "local-studio", author: "studio", displayName: "Studio démo",
  createdAt: new Date(Date.now() - 60000 * id).toISOString(), comments: [], body, ...extra,
});
const posts = [
  post(1, "Vous ouvrez la soirée avec quel titre ?", { sharedTrackId: "prod-2-le-prelude-delzen-10", bookmarked: true, reactionKeurCount: 6 }),
  post(2, "Les Kronikes en version physique.", { mediaUrl: art[2], mediaType: "image" }),
  post(3, "", { poll: { question: "Le prochain live de la kommu ?", options: [{label:"Blind test"}, {label:"Écoute d’album"}], voters:[] } }),
  post(4, "Un peu de Summer Mix pour finir.", { sharedTrackId:"prod-2-epic-aeem-2026-remix-1", reactionKeurCount:4 }),
];

export async function previewApi(url, method, body) {
  const view = url.searchParams.get("view");
  if (method === "GET" && url.pathname === "/api/community") {
    if (view === "social-feed") return {data:{posts}};
    if (view === "profile" || view === "playlists") {
      const session = await basePreview(new URL("/api/community?view=session", url), method, body);
      const profile = url.searchParams.get("userId") === "local-studio" || url.searchParams.get("username") === "studio"
        ? {id:"local-studio", username:"studio", displayName:"Studio démo", bio:"Les sons du studio, des Kronikes aux remixes.",
          bannerUrl:art[1], profileTrackId:posts[0].sharedTrackId}
        : session.data.user;
      const playlists = [
        {id:"demo-side-a", name:"La face A", coverUrl:art[2], trackIds:["prod-2-le-prelude-delzen-10","prod-2-la-commu-de-kafka-11"]},
        {id:"demo-side-b", name:"Après minuit", coverUrl:art[3], trackIds:["prod-2-epic-aeem-2026-remix-1","prod-2-sup_nono-outrun-2026-remix-2"]},
      ].map(item => ({...item, ownerId:profile.id, owner:profile.username, ownerDisplayName:profile.displayName, likeCount:4, favoriteCount:1, comments:[]}));
      return {data:{user:session.data.user, profile, playlists}};
    }
    if (view === "daily-votes") return {data:{counts:{keur:12,ouin:7}}};
    if (view === "notifications") return {data:{notifications:[]}};
  }
  const response = await basePreview(url, method, body);
  if (url.pathname === "/api/tracks" && response.data?.tracks) {
    response.data.tracks = response.data.tracks.map((track, i) => ({
      ...track, artwork: art[i % art.length], activeUploadAccount: i < 3,
      accountNumber: track.accountNumber || 3, tag: "Démo",
      streamUrl: "/assets/games/kafmillion-media/question-1000-kp.mp3",
    }));
  }
  return response;
}
