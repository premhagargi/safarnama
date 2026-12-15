/**
 * Trip photos start hidden and fade in once the browser has the whole picture decoded,
 * so a photo never paints in strips or pops in at once.
 *
 * This runs in <head> before the body is parsed, so it also catches photos that finish
 * loading before React hydrates. `load` does not bubble, so it listens in the capture phase.
 * A photo that fails still gets the attribute, so its frame never stays blank because of us.
 */
export const PHOTO_ATTR = "data-loaded";

export const PHOTO_FADE_SCRIPT = `(function(){function done(i){i.setAttribute("${PHOTO_ATTR}","")}function on(e){var i=e.target;if(!i||i.tagName!=="IMG"||!i.classList.contains("oxd-photo")||i.hasAttribute("${PHOTO_ATTR}"))return;if(e.type==="load"&&i.decode){i.decode().then(function(){done(i)},function(){done(i)})}else done(i)}document.addEventListener("load",on,true);document.addEventListener("error",on,true)})();`;
