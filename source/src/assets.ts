/** Normal builds use the local web server. The standalone copy carries each
 * resource once, behind the same URL lookup. Large embedded images stay in
 * their inert script element until first use, then share one short blob URL. */
export const solo =
  typeof document !== "undefined" &&
  document.documentElement.hasAttribute("data-solo");
const urls = new Map<string, string>();

export function asset(name: string) {
  if (!solo) return name;
  const known = urls.get(name);
  if (known) return known;
  const source = document.getElementById("embedded" + name);
  if (!source || !source.dataset.mime) throw Error("单机版缺少文件 " + name);
  const data = atob(source.textContent ?? "");
  const bytes = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i++) bytes[i] = data.charCodeAt(i);
  const url = URL.createObjectURL(
    new Blob([bytes], { type: source.dataset.mime }),
  );
  urls.set(name, url);
  source.remove();
  return url;
}

export function useArtwork() {
  document.documentElement.style.setProperty(
    "--chapter-art",
    "url(" + asset("/art/chapters.webp") + ")",
  );
}
