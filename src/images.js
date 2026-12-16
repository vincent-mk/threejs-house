// Vite serves public/ during development and embeds it for production.
export function imageUrl(path) {
  return window.houseImages?.[path] ?? './' + path
}
