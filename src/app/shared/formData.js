export function readFormData(event) {
  return Object.fromEntries(new FormData(event.currentTarget));
}
