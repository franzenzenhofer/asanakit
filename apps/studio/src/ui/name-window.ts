/** What the browser calls this page: in its tab, its history and its bookmarks. */
export const nameWindow = (title: string): void => {
  document.title = `${title} - asanakit Studio`;
};
