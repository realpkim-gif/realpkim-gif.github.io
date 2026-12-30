/* "Copy email", and "Email me", which copies the address too: with no email app set up, a
   mail link does nothing. The address itself is plain HTML and works without this. */
(() => {
  "use strict";

  const button = document.getElementById("copy-email");
  const status = document.getElementById("copy-status");
  const address = document.getElementById("email-address");
  const email = address.textContent.trim();

  const selectAddress = () => {
    const range = document.createRange();
    range.selectNodeContents(address);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  };

  // Older browsers and blocked clipboards: copy the selected address instead.
  const copySelection = () => {
    selectAddress();
    try {
      return document.execCommand("copy");
    } catch {
      return false;
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      return true;
    } catch {
      return copySelection();
    }
  };

  button.addEventListener("click", async () => {
    status.textContent = "";
    const copied = await copy();
    status.textContent = copied
      ? "Email address copied."
      : "Copying is blocked here. The address is selected: press Ctrl+C or ⌘C.";
  });
  button.hidden = false;

  document.getElementById("email-me").addEventListener("click", async () => {
    if (await copy()) status.textContent = "Opening your email app. The address is copied too, in case nothing opens.";
  });
})();
