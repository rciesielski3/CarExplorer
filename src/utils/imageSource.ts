// Wikimedia rejects requests with React Native's default Android user agent
// (okhttp), so every request to its hosts must carry a descriptive one.
export const WIKIMEDIA_USER_AGENT =
  "CarExplorer (https://github.com/rciesielski3/CarExplorer)";

const isWikimediaHost = (hostname: string) =>
  /(^|\.)(wikimedia|wikipedia|wikidata)\.org$/i.test(hostname);

export type ImageSource = { uri: string; headers?: Record<string, string> };

export const getImageSource = (uri: string): ImageSource => {
  const match = /^https?:\/\/([^/:?#]+)/i.exec(uri);
  if (match && isWikimediaHost(match[1])) {
    return { uri, headers: { "User-Agent": WIKIMEDIA_USER_AGENT } };
  }
  return { uri };
};
