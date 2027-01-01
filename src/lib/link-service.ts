// お仕事のサンプルのURLから、リンクの横に付けるサービス名を判定する。
// 玉置はURLを貼るだけにして、サービス名の入力・書き間違いをなくすため。
const SERVICES: { label: string; hosts: string[] }[] = [
  { label: "SoundCloud", hosts: ["soundcloud.com", "on.soundcloud.com"] },
  { label: "Instagram", hosts: ["instagram.com"] },
  { label: "YouTube", hosts: ["youtube.com", "youtu.be"] },
  { label: "TikTok", hosts: ["tiktok.com"] },
  { label: "X", hosts: ["x.com", "twitter.com"] },
  { label: "Spotify", hosts: ["spotify.com"] },
  { label: "Apple Music", hosts: ["music.apple.com"] },
];

export function linkServiceLabel(url: string): string {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return "外部サイト";
  }
  const found = SERVICES.find((s) => s.hosts.some((h) => host === h || host.endsWith(`.${h}`)));
  return found?.label ?? "外部サイト";
}
