/** Only for the browser tests: gone when the tab closes. */
export const vault = {
  read: async (key: string) => sessionStorage.getItem(key),
  write: async (key: string, value: string) => sessionStorage.setItem(key, value),
  clear: async (key: string) => sessionStorage.removeItem(key),
};
