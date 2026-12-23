/** The phone's own locked storage (Keychain on iPhone, Keystore on Android). For sign-in tokens and nothing else. */
import * as SecureStore from "expo-secure-store";

const options = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

export const vault = {
  read: (key: string) => SecureStore.getItemAsync(key, options),
  write: (key: string, value: string) => SecureStore.setItemAsync(key, value, options),
  clear: (key: string) => SecureStore.deleteItemAsync(key, options),
};
